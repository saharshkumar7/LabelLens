<div align="center">

<img src="assets/logo.svg" width="96" alt="LabelLens logo">

# LabelLens

**Read the tiny print. Out loud. In Hindi or English.**

A smart medicine-strip & food-packet scanner for families. Point a camera at the label and LabelLens reads it, warns about **expiry dates, hidden sugar, palm oil & harmful additives**, and speaks the result aloud.

[![Release](https://img.shields.io/badge/release-v1.0.0-d65bb8)](https://github.com/saharshkumar7/labellens/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-1d1b1c)](LICENSE)
[![Deploy](https://github.com/saharshkumar7/labellens/actions/workflows/pages.yml/badge.svg)](https://github.com/saharshkumar7/labellens/actions/workflows/pages.yml)
![No build step](https://img.shields.io/badge/build-none%20needed-e08ca0)
![PWA](https://img.shields.io/badge/PWA-installable-1d1b1c)
![SDG 3 · 10 · 12](https://img.shields.io/badge/SDG-3%20%C2%B7%2010%20%C2%B7%2012-4c9f38)

**[▶ Live demo](https://saharshkumar7.github.io/LabelLens/)** · **[⬇ Download v1.0.0](https://github.com/saharshkumar7/labellens/releases/latest)** · **[🐞 Report a wrong reading](https://github.com/saharshkumar7/labellens/issues/new/choose)**

<img src="docs/screenshots/hero.png" alt="LabelLens home screen" width="900">

</div>

---

## Why

Medicine strips and food packets print the most important information (expiry date, warnings, ingredients) in letters **smaller than 2 mm**.

- 👵 Elderly people can't read expiry dates and mix up which tablet is for what.
- 🍪 Families buy "healthy" snacks without noticing palm oil, high sugar and chemical additives hidden on the back.

LabelLens turns that tiny print into **giant, colour-coded answers** and reads them aloud.

## Screenshots

| Expired medicine | Food score & claim check |
|---|---|
| <img src="docs/screenshots/medicine-expired.png" width="440" alt="Expired medicine result"> | <img src="docs/screenshots/food-score.png" width="440" alt="Food score result"> |

| On a phone (English + Hindi) | Hindi + dark mode |
|---|---|
| <img src="docs/screenshots/mobile.png" width="440" alt="Mobile view"> | <img src="docs/screenshots/hindi-dark.png" width="440" alt="Hindi dark mode"> |

## Features

| | Feature | What it does |
|---|---|---|
| 📅 | **Expiry check** | Reads 10+ date formats (`EXP 09/2026`, `Exp. DEC.2026`, `15-03-26`, *"Best before 6 months from Mfg"*) and shows **EXPIRED / Expiring soon / Safe** with the number of days left |
| 💊 | **Medicine recogniser** | 45+ common Indian medicines found by generic or brand name, even when the text was read with small mistakes. Shows what each is for and a safety tip, in simple English & Hindi |
| ⚠️ | **Strip warnings** | Schedule H / H1, drowsiness, alcohol, pregnancy, storage temperature, physician samples |
| 🍪 | **Food score 0–100 (A–E)** | Flags 45+ ingredients by name **and INS number**: palm oil, trans fat, hidden sugars, maida, MSG, artificial colours, preservatives, sweeteners |
| 🥄 | **Sugar in teaspoons** | *"This bottle has 18 teaspoons of sugar"*, shown as sugar cubes |
| 🕵️ | **Claim checker** | Flags misleading front-of-pack claims: "Multigrain", "Natural", "No added sugar", "Baked not fried" |
| 📊 | **Nutrition traffic lights** | Low / Medium / High for sugar, fat, saturated fat and salt. Fixes OCR-dropped decimals by checking that the calories add up |
| 🔊 | **Voice** | Speaks every result in English or Hindi, with an optional slow, clear voice |
| 🔍 | **Magnifier** | Live 6× zoom with high-contrast, inverted and yellow-on-black modes |
| 👵 | **Family Cabinet** | Save medicines per family member and get expiry alerts |
| 🤖 | **Auto-scan** | Hands-free: hold the label up and it beeps when it has read it |
| 📦 | **Barcode lookup** | EAN barcode → product data from [Open Food Facts](https://world.openfoodfacts.org) |
| 📤 | **Send to family** | Share any result on WhatsApp |
| 📱 | **Installable app** | Works as an installable app (PWA), with dark mode, adjustable text size and offline use after the first visit |

## Quick start

No build step and no install. It's a plain static website.

```bash
git clone https://github.com/saharshkumar7/labellens.git
cd labellens

npm start            # Node (zero dependencies)  ->  http://localhost:8080
# or
start.bat            # Windows
sh start.sh          # macOS / Linux
```

Any static server works too, e.g. `python -m http.server 8080`.

> The camera needs **https** or **localhost**. On the first visit the app downloads the OCR engine (about 10 MB) from a CDN. After that it is cached.

### Try it without a camera

Click any **demo label** on the Scan Desk, or open these links:

| URL | Shows |
|---|---|
| `?demo=medExp` | Expired paracetamol strip |
| `?demo=medSoon` | Metformin expiring next month |
| `?demo=medOk` | Valid allergy tablets |
| `?demo=biscuit` | "Multigrain" biscuits → 16/100 |
| `?demo=drink` | Orange cold drink → 18 tsp sugar |
| `?demo=makhana` | Roasted makhana → 100/100 |

Add `&lang=hi` for Hindi and `&theme=dark` for dark mode.

## Deploy

**GitHub Pages (included):** every push to `main` runs `.github/workflows/pages.yml`, which sets up **Node 26** (`actions/setup-node@v7`), runs `npm run check` and `npm run build`, and publishes `dist/`.
One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

**Netlify:** drag the folder onto <https://app.netlify.com/drop>.

| Command | What it does |
|---|---|
| `npm start` | Local server at `http://localhost:8080` |
| `npm run check` | Verifies referenced files exist (page, service-worker cache list) and every JS file parses |
| `npm run build` | Runs the checks, then writes the deployable site to `dist/` |

Requires Node.js 22 or newer (Node 26 LTS recommended, see `.nvmrc`).

## How it works

```
Camera / photo
  → image clean-up      grayscale · upscaling · auto-contrast · sharpening · Otsu black-and-white
  → OCR                 Tesseract.js, up to 2 passes, combined for best recall
  → analysis engine     js/analyzer.js
       ├─ date finder      EXP/MFG keyword matching, column layouts, OCR typo repair (2O25 → 2025)
       ├─ medicine matcher exact + fuzzy (Levenshtein) brand/generic matching
       ├─ ingredient scan  names + INS / E-numbers, hidden-sugar detection
       ├─ nutrition reader decimal recovery using the calorie cross-check (4p + 4c + 9f ≈ kcal)
       └─ scoring          0–100 score, A–E grade, claim checker
  → results             big-text cards · Web Speech API (en-IN / hi-IN)
```

Everything runs **in the browser**. Photos are never uploaded. Only a barcode number is sent to Open Food Facts, and only if barcode lookup is used.

## Project structure

```
index.html               app shell
css/style.css            theme (all colours are CSS variables at the top)
js/analyzer.js           analysis engine: dates, medicines, food scoring
js/data-medicines.js     medicine knowledge base
js/data-ingredients.js   ingredient + front-of-pack claim knowledge base
js/ocr.js                image pre-processing, Tesseract.js, barcode reading
js/i18n.js               English / Hindi text + voice
js/samples.js            demo labels drawn on a canvas (fictional brands)
js/app.js                camera, UI, Family Cabinet, magnifier
sw.js                    offline cache
manifest.webmanifest     installable-app manifest
scripts/build.mjs        validate + build ./dist (zero-dependency)
scripts/serve.mjs        local dev server (zero-dependency)
```

## Tech

HTML · CSS · vanilla JavaScript · [Tesseract.js](https://github.com/naptha/tesseract.js) · Web Speech API · BarcodeDetector / [ZXing](https://github.com/zxing-js/library) · [Open Food Facts](https://world.openfoodfacts.org) · Service Worker

## Contributing

Wrong reading? Missing medicine? Open an issue using the templates, or see [CONTRIBUTING.md](CONTRIBUTING.md). The easiest way to help is to add entries to `js/data-medicines.js` and `js/data-ingredients.js`.

## Sustainable Development Goals

**SDG 3** Good Health & Well-being · **SDG 10** Reduced Inequalities · **SDG 12** Responsible Consumption & Production

## License & disclaimer

[MIT](LICENSE). LabelLens gives **general information only** and is **not medical advice**. Always follow a doctor's or pharmacist's advice. Demo brands (LENSPYRA, LENSMET, LENSCET, Lensy Bites, FizzLens) are fictional.

<div align="center">

Made by [**@saharshkumar7**](https://github.com/saharshkumar7)

</div>
