# Contributing to LabelLens

Thanks for helping make tiny print readable for everyone! 💗

## Run it locally
No build step. Run `start.bat` (Windows) or `sh start.sh` (macOS/Linux) and open http://localhost:8080.

## Easiest ways to help

### 1. Add a medicine: `js/data-medicines.js`
```js
{ id:'example', name:'Example', hiName:'उदाहरण', icon:'💊', cat:'pain',
  keys:['example','brandone','brandtwo'],         // generic + brand names, lowercase
  en:'What it is for, in simple words.',  hi:'हिंदी में सरल शब्दों में।',
  cen:'One short safety tip.',            chi:'एक छोटी सावधानी।' }
```

### 2. Add a food ingredient: `js/data-ingredients.js`
```js
{ id:'example', name:'Example (123)', hi:'उदाहरण', level:'amber', pts:-4, tag:'additive', ins:['123'],
  re:'EXAMPLE\\s*NAME', en:'Why it matters.', hiWhy:'यह क्यों ज़रूरी है।' }
```
`level`: `red` (avoid), `amber` (limit) or `green` (fine/good). `re` is matched against UPPERCASE label text.

### 3. Report wrong readings
Use the **Bug / wrong reading** issue template and paste the text from the **"Text I read"** box. Real OCR output is the best test data.

## Testing a change
Open each demo (`?demo=medExp`, `medSoon`, `medOk`, `biscuit`, `drink`, `makhana`) and check that the result still makes sense. Add `&instant` to skip OCR and test only the analysis engine.

## Guidelines
- Keep medical text **simple, general and safe**. Never give dosing beyond what's printed on packs. Cite a source in the PR.
- No frameworks or build tools. Plain HTML/CSS/JS keeps it easy for students to read and run.
- Keep everything working offline after the first load.
