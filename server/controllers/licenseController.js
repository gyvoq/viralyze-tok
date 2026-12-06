'use strict';
const licenseStore = require('../models/licenseStore');
const { safeEqual } = require('../utils/crypto');
const { isExpired, fmtDate } = require('../utils/dateHelper');
const audit = require('../utils/audit');
const logStore = require('../models/logStore');

function deviceOf(record, token) {
  const m = (record.devices || []).find((x) => x.sessionToken === token);
  return String((m ? m.deviceId : record.deviceId) || '').slice(0, 6);
}

async function activateLicense(req, res) {
  const { key, deviceId, deviceSecret } = req.sanitized;
  const ctx = { ip: req.ip, key, deviceId, userAgent: req.headers['user-agent'] };

  try {
    const result = await licenseStore.activate(key, deviceId, deviceSecret);
    audit.log('activate_ok', { ...ctx, reason: result.alreadyActivated ? 'reauth' : 'first_activation' });
    await logStore.logEvent(key, 'login', req, { d: deviceId.slice(0, 6), how: result.alreadyActivated ? 'reautenticação' : 'primeira ativação' });

    const body = {
      success: true,
      token: result.token,
      expiresAt: result.expiresAt,
      alreadyActivated: result.alreadyActivated,
      message: result.alreadyActivated
        ? `Bem-vindo de volta! Válida até ${fmtDate(result.expiresAt)}.`
        : `Licença ativada! Válida até ${fmtDate(result.expiresAt)}.`,
    };
    // Só presente quando o servidor acabou de emitir um segredo (1ª ativação/migração).
    if (result.deviceSecret) body.deviceSecret = result.deviceSecret;
    return res.status(200).json(body);
  } catch (err) {
    if (!(err instanceof licenseStore.LicenseError)) {
      console.error('[Activate] erro inesperado:', err.message);
      return res.status(500).json({ error: 'Erro interno. Tente novamente em instantes.' });
    }

    audit.log('activate_fail', { ...ctx, reason: err.code });

    if (err.code === 'DEVICE_MISMATCH') await logStore.logEvent(key, 'limit', req, { d: deviceId.slice(0, 6) });
    else if (err.code === 'REVOKED') await logStore.logEvent(key, 'denied', req, { why: 'chave revogada' });
    else if (err.code === 'EXPIRED') await logStore.logEvent(key, 'denied', req, { why: 'chave expirada' });

    if (err.code === 'DEVICE_MISMATCH') {
      return res.status(403).json({ error: 'Esta chave já está em uso em outro dispositivo.' });
    }
    if (err.code === 'REVOKED') {
      return res.status(403).json({ error: 'Chave revogada.' });
    }
    return res.status(401).json({ error: 'Código inválido ou expirado. Verifique e tente novamente.' });
  }
}

async function verifySession(req, res) {
  try {
    const { token } = req.sanitized;
    const record = await licenseStore.findByToken(token);
    if (!record || !safeEqual(record.sessionToken || '', token)) return res.status(401).json({ valid: false });
    if (record.revokedAt) {
      await licenseStore.revokeToken(token);
      return res.status(403).json({ valid: false, reason: 'revoked' });
    }
    if (isExpired(record.expiresAt)) {
      await licenseStore.revokeToken(token);
      return res.status(403).json({ valid: false, reason: 'expired' });
    }
    await logStore.logAccess(record.key, deviceOf(record, token), req);
    return res.status(200).json({ valid: true, expiresAt: record.expiresAt });
  } catch (err) {
    console.error('[Verify] erro inesperado:', err.message);
    return res.status(500).json({ valid: false, error: 'Erro interno.' });
  }
}

async function logout(req, res) {
  try {
    const raw = req.body?.token;
    if (raw && typeof raw === 'string') {
      const token = raw.replace(/[^a-f0-9]/g, '').slice(0, 128);
      const record = await licenseStore.findByToken(token);
      if (record) await logStore.logEvent(record.key, 'logout', req, { d: deviceOf(record, token) });
      await licenseStore.revokeToken(token);
    }
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('[Logout] erro inesperado:', err.message);
    return res.status(500).json({ error: 'Erro interno.' });
  }
}

module.exports = { activateLicense, verifySession, logout };
