# Changelog

All notable changes to LabelLens are documented here. This project follows [Semantic Versioning](https://semver.org/).

## [1.0.0] — 2026-11-19

First public release.

### Added
- **Scanner:** camera capture with flip, torch and continuous focus; photo upload; typed-text input; hands-free **Auto-scan**.
- **Image pipeline:** grayscale, upscaling, auto-contrast, sharpening and Otsu black-and-white, with a two-pass OCR (Tesseract.js) whose results are combined.
- **Expiry engine:** 10+ date formats, EXP/MFG keyword pairing (including column layouts), OCR typo repair, relative dates ("best before 6 months from Mfg"), and *Expired / Expiring soon / Safe* status.
- **Medicine knowledge base:** 45+ common Indian medicines with brand names, purpose and a safety tip in English & Hindi; fuzzy name matching; detection of printed warnings (Schedule H/H1, drowsiness, alcohol, pregnancy, storage).
- **Food analysis:** 45+ ingredients matched by name and INS/E-number, hidden-sugar detection, nutrition table reading with calorie-based decimal recovery, traffic-light levels, a 0–100 score with an A–E grade, sugar in teaspoons, and a front-of-pack claim checker.
- **Barcode lookup** via BarcodeDetector / ZXing + Open Food Facts.
- **Voice output** in English and Hindi with a slow-voice option; full Hindi interface.
- **Magnifier** with 6× zoom and high-contrast, invert and yellow-on-black filters, plus freeze frame.
- **Family Medicine Cabinet** with per-person labels, expiry alerts, a badge and read-all.
- Recent scan history, WhatsApp sharing, adjustable text size, dark mode.
- "Retro Sky" visual theme: cloud-sky hero, retro window cards, mono captions.
- Installable PWA with an offline cache.
- Six built-in demo labels plus `?demo=` URL options; offline fallback for the demos.
- GitHub Pages deploy workflow, issue templates, start scripts for Windows / macOS / Linux.

[1.0.0]: ../../releases/tag/v1.0.0
