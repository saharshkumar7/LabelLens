## 🔎 LabelLens v1.0.0: Read the tiny print. Out loud.

The first public release of **LabelLens**, a smart medicine-strip & food-packet scanner for families. Point a camera at any label: LabelLens reads the tiny print, shows what matters in **giant, colour-coded text**, and **speaks it in English or Hindi**.

### ✨ Highlights
- 📅 **Expiry check:** 10+ date formats → *Expired / Expiring soon / Safe*, with the number of days left
- 💊 **45+ medicines recognised** by generic or brand name, with what each is for and a safety tip (English + Hindi)
- 🍪 **Food score 0–100 (A–E)**: flags palm oil, trans fat, hidden sugars, maida, MSG, artificial colours and preservatives by name **and INS number**
- 🥄 **Sugar in teaspoons:** *"This bottle has 18 teaspoons of sugar"*
- 🕵️ **Claim checker:** catches misleading "Multigrain", "Natural" and "No added sugar" labels
- 🔊 **Hindi & English voice**, 🔍 **Magnifier** with high-contrast modes, 👵 **Family Medicine Cabinet** with expiry alerts
- 📦 Barcode lookup (Open Food Facts) · 🤖 hands-free Auto-scan · 📱 installable app that works offline

### ⬇️ Download & run
1. Download **`labellens-v1.0.0.zip`** below and unzip it.
2. Windows: double-click **`start.bat`** · macOS/Linux: `sh start.sh`
3. Open **http://localhost:8080**

Or open `index.html` directly to try the demo labels and photo upload. No camera? Click any **demo label**.

### 🔒 Privacy
All image processing happens in your browser. Photos are never uploaded.

### ⚠️ Notes
- The first launch needs internet to download the OCR engine (about 10 MB). It is cached afterwards.
- The camera needs `https://` or `localhost`.
- General information only, **not medical advice**. Demo brands are fictional.

**Full changelog:** see [CHANGELOG.md](../CHANGELOG.md)
