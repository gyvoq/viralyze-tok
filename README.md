
# Viralyze (Nex AI) — Frontend

A viral marketing studio for TikTok Shop: discover trending products and videos, create AI influencers, and generate image and video prompts ready to use with tools like Midjourney, Runway, and Kling.

## Features

- **Inventory**: Discover viral products by niche, save favorites, and import products using store links.
- **Viral Videos**: Explore trending TikTok videos for inspiration and reference.
- **Free Studio**: Chat interface for generating image and video prompts and extracting motion from reference videos.
- **Viralize A.I**: Choose an avatar and receive a ready-to-use video prompt.
- **Influencers**: Use pre-built avatars or create custom influencers step by step.
- **Image Library, prompt history, and data backup.**
- **Portuguese and English**: The language is automatically detected based on browser settings.

## Tech Stack

Pure HTML, CSS, and JavaScript, with no build process required. Hosted on Vercel (security headers configured in `vercel.json`).

User data (favorites, projects, and prompts) is stored locally in the browser.

## Project Structure

    index.html       App (license key access)
    landing/         Landing page, terms of service, and privacy policy
    admin/           Administrative dashboard
    404.html         Error page
    js/              App logic, session management, Free Studio, and translations (i18n)
    css/             Stylesheets
    assets/          Images and media files

## Backend

The frontend communicates with a private backend built with Node.js, Express, and MongoDB. The backend validates licenses and handles protected API requests.

This repository does not contain any API keys or sensitive credentials.

## Running Locally

No dependencies or build process are required. Serve the root directory using any static file server:

    npx serve .

Open `http://localhost:3000`.

To test the complete application, you need access to a running backend and a valid license.

## Translation (PT → EN)

`js/i18n.js` detects the browser's primary language. If English is detected, it loads the `js/i18n.en.js` dictionary and translates the website, including dynamically generated content inserted by JavaScript.

| Action | How |
|---|---|
| Force a language | Add `?lang=en` or `?lang=pt` to the URL (saved in the browser) |
| Return to automatic detection | Run `I18N.setLang(null)` in the console |
| Translate a string in JavaScript | `I18N.t("texto em pt")` |
| Exclude an element from translation | Add the `data-no-i18n` attribute |
| Add or update a translation | Edit `js/i18n.en.js` using `"texto em pt": "english text"` |

### Limitations

- The `/admin` section is not translated.
- Prices are still displayed in Brazilian reais (R$).
- Messages returned by the backend remain in their original language.
- Translations of legal documents should be reviewed by a qualified lawyer.
