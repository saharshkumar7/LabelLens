/* LabelLens — app controller (camera, UI, results, cabinet, magnifier) */
(function () {
  const LL = window.LL;
  const t = (k, v) => LL.t(k, v);
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('labellens.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('labellens.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };

  const S = Object.assign({ lang: 'en', scale: 1, theme: null, hindiOcr: false, slow: false, autoSpeak: true }, store.get('settings', {}));
  // URL options (not saved): ?lang=hi  ?theme=dark  ?demo=medExp|medSoon|medOk|biscuit|drink|makhana  &instant
  const QP = new URLSearchParams(location.search);
  if (QP.get('lang') === 'hi' || QP.get('lang') === 'en') S.lang = QP.get('lang');
  if (QP.get('theme') === 'dark' || QP.get('theme') === 'light') S.theme = QP.get('theme');
  const st = { mode: 'auto', stream: null, facing: 'environment', busy: false, auto: false, last: null, lastImg: null, torch: false, magFrozen: false, magFilter: 'none' };
  const video = $('#video'), still = $('#still'), viewport = $('#viewport');
  const saveSettings = () => store.set('settings', S);
  const isHi = () => LL.lang === 'hi';

  /* =================== settings / i18n =================== */
  function applySettings() {
    LL.lang = S.lang;
    LL.voice.slow = S.slow;
    document.documentElement.lang = S.lang === 'hi' ? 'hi' : 'en';
    const dark = S.theme ? S.theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    $('#themeBtn').textContent = dark ? '☀️' : '🌙';
    document.documentElement.style.setProperty('--scale', S.scale);
    $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    $$('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    $('#newsDate').textContent = new Date().toLocaleDateString(S.lang === 'hi' ? 'hi-IN' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    $('#langBtn').textContent = t('langBtn');
    $('#autoLbl').textContent = st.auto ? t('autoOn') : t('autoOff');
    $('#hindiOcr').checked = S.hindiOcr; $('#slowVoice').checked = S.slow; $('#autoSpeak').checked = S.autoSpeak;
    if (st.last) renderResult(st.last);
    renderCabinet(); renderRecent();
  }

  $('#langBtn').onclick = () => { S.lang = S.lang === 'en' ? 'hi' : 'en'; saveSettings(); LL.stopSpeak(); applySettings(); };
  $('#fontUp').onclick = () => { S.scale = Math.min(1.5, +(S.scale + 0.1).toFixed(2)); saveSettings(); applySettings(); };
  $('#fontDown').onclick = () => { S.scale = Math.max(0.85, +(S.scale - 0.1).toFixed(2)); saveSettings(); applySettings(); };
  $('#themeBtn').onclick = () => { S.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; saveSettings(); applySettings(); };
  $('#hindiOcr').onchange = async e => { S.hindiOcr = e.target.checked; saveSettings(); try { await LL.ocr.setLangs(S.hindiOcr ? 'eng+hin' : 'eng'); toast('✓'); } catch (err) { toast(t('ocrFail')); } };
  $('#slowVoice').onchange = e => { S.slow = e.target.checked; saveSettings(); LL.voice.slow = S.slow; };
  $('#autoSpeak').onchange = e => { S.autoSpeak = e.target.checked; saveSettings(); };

  function toast(msg, ms = 2600) {
    const el = $('#toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), ms);
  }

  /* =================== tabs =================== */
  function showTab(name) {
    $$('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
    if (name === 'magnify' && st.stream) attachMag();
    if (name === 'cabinet') renderCabinet();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  $$('[data-tab]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); showTab(b.dataset.tab); }));

  $$('.mode').forEach(b => b.onclick = () => {
    st.mode = b.dataset.mode;
    $$('.mode').forEach(x => x.classList.toggle('active', x === b));
    if (st.last && st.last.text && !st.last.product) showResult(LL.analyze(st.last.text, st.mode), st.lastImg, { silent: true });
  });

  /* =================== OCR engine status =================== */
  const chip = $('#engineChip');
  const phase = { base: 0, span: 0 };
  function setChip(s) { chip.className = 'engine ' + s; }
  LL.ocr.onProgress = m => {
    if (!m || !m.status) return;
    if (/recogniz/i.test(m.status)) { if (phase.span) setBar(phase.base + m.progress * phase.span); }
    else if (st.busy) { setLabel(t('loadingEngine')); setBar(m.progress || 0); }
  };
  function warmUp() {
    if (!window.Tesseract) { setChip('error'); return; }
    LL.ocr.langs = S.hindiOcr ? 'eng+hin' : 'eng';
    setChip('loading');
    LL.ocr.init().then(() => setChip('ready')).catch(() => setChip('error'));
  }

  /* =================== progress overlay =================== */
  function showProgress(on) { $('#vpProgress').classList.toggle('hidden', !on); if (on) setBar(0); }
  function setLabel(s) { $('#progLabel').textContent = s; }
  function setBar(p) { $('#progBar').style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%'; }

  /* =================== camera =================== */
  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('📷 ✖ — ' + t('upload')); return false; }
    stopCamera(true);
    try {
      st.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: st.facing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    } catch (e) {
      toast('📷 ' + (e && e.name === 'NotAllowedError' ? 'Camera permission denied' : 'Camera not available') + ' — ' + t('upload'), 4000);
      return false;
    }
    const track = st.stream.getVideoTracks()[0];
    st.caps = {};
    try {
      st.caps = track.getCapabilities ? track.getCapabilities() : {};
      if (st.caps.focusMode && st.caps.focusMode.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
    } catch (e) { /* optional */ }
    $('#torchBtn').classList.toggle('hidden', !st.caps.torch);
    video.srcObject = st.stream;
    await video.play().catch(() => {});
    showLive();
    $('#vpEmpty').classList.add('hidden');
    $('#frame').classList.remove('hidden');
    $('#vpTools').classList.remove('hidden');
    if ($('#view-magnify').classList.contains('active')) attachMag();
    return true;
  }
  function stopCamera(keepUi) {
    if (st.stream) st.stream.getTracks().forEach(tr => tr.stop());
    st.stream = null; video.srcObject = null; $('#magVideo').srcObject = null;
    if (!keepUi) {
      $('#frame').classList.add('hidden'); $('#vpTools').classList.add('hidden');
      if (still.classList.contains('hidden')) $('#vpEmpty').classList.remove('hidden');
      $('#magEmpty').classList.remove('hidden');
      setAuto(false);
    }
  }
  function showLive() { still.classList.add('hidden'); video.classList.remove('hidden'); if (st.stream) $('#frame').classList.remove('hidden'); }
  function showStill(canvas) {
    still.width = canvas.width; still.height = canvas.height;
    still.getContext('2d').drawImage(canvas, 0, 0);
    still.classList.remove('hidden'); video.classList.add('hidden');
    $('#vpEmpty').classList.add('hidden'); $('#frame').classList.add('hidden');
  }
  $('#startCam').onclick = startCamera;
  $('#stopCam').onclick = () => stopCamera(false);
  $('#flipBtn').onclick = () => { st.facing = st.facing === 'environment' ? 'user' : 'environment'; startCamera(); };
  $('#torchBtn').onclick = async () => {
    if (!st.stream) return;
    st.torch = !st.torch;
    try { await st.stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: st.torch }] }); $('#torchBtn').classList.toggle('on', st.torch); } catch (e) { st.torch = false; }
  };

  /* =================== scanning =================== */
  async function scanFrom(source, { quick = false, fromAuto = false } = {}) {
    if (st.busy) return null;
    st.busy = true;
    viewport.classList.add('busy');
    if (!fromAuto) { showProgress(true); setLabel(LL.ocr.status === 'ready' ? t('enhance') : t('loadingEngine')); }
    const snap = LL.snapshot(source);
    if (!fromAuto) showStill(snap);
    try {
      const barcodeP = st.mode !== 'medicine' ? LL.findBarcode(snap).catch(() => null) : Promise.resolve(null);
      let r;
      try {
        r = await LL.readLabel(snap, {
          quick, mode: st.mode,
          progress: (p, k) => {
            if (fromAuto) return;
            setLabel(t(k)); setBar(p);
            phase.base = p; phase.span = k === 'read1' ? (quick ? 0.8 : 0.45) : k === 'read2' ? 0.38 : 0;
          }
        });
      } catch (e) {
        setChip('error');
        if (source._lines) { r = LL.analyze(source._lines.join('\n'), st.mode); r.offline = true; }
        else throw e;
      }
      const code = await barcodeP;
      if (code && r.mode !== 'medicine') r = await withBarcode(r, code);
      if (fromAuto && !r.useful) return null;
      showResult(r, snap);
      return r;
    } catch (e) {
      console.error(e);
      if (!fromAuto) toast(t('ocrFail'), 4500);
      return null;
    } finally {
      st.busy = false; phase.span = 0;
      viewport.classList.remove('busy');
      showProgress(false);
    }
  }

  async function withBarcode(r, code) {
    let p = null;
    try { p = await LL.lookupBarcode(code); } catch (e) { /* offline */ }
    if (!p) { r.barcode = code; return r; }
    const txt = LL.offToText(p);
    const r2 = LL.analyze(txt, 'food');
    r2.product = { name: p.product_name, brand: p.brands, img: p.image_front_small_url, code, nutri: p.nutriscore_grade, nova: p.nova_group };
    if (r.expiry) {
      r2.expiry = r.expiry; r2.mfg = r.mfg; r2.daysLeft = r.daysLeft;
      r2.status = r.daysLeft < 0 ? 'expired' : r.daysLeft <= 7 ? 'soon' : 'ok';
    }
    r2.conf = r.conf;
    return r2;
  }

  $('#captureBtn').onclick = async () => {
    if (st.busy) return;
    if (!st.stream) { const ok = await startCamera(); if (!ok) return; await sleep(700); }
    if (!still.classList.contains('hidden')) { showLive(); await sleep(250); }
    if (video.readyState < 2) await sleep(500);
    scanFrom(video);
  };
  $('#fileIn').onchange = e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const img = new Image();
    img.onload = () => { scanFrom(img); URL.revokeObjectURL(img.src); };
    img.onerror = () => toast('Could not open this image');
    img.src = URL.createObjectURL(f);
    e.target.value = '';
  };
  $$('[data-sample]').forEach(b => b.onclick = () => {
    if (st.busy) return;
    const c = LL.SAMPLES[b.dataset.sample]();
    showStill(c);
    scanFrom(c);
  });
  $('#pasteBtn').onclick = () => {
    const v = $('#pasteIn').value.trim(); if (!v) return;
    showResult(LL.analyze(v, st.mode), null);
  };
  $('#barcodeBtn').onclick = async () => {
    const code = $('#barcodeIn').value.replace(/\D/g, '');
    if (code.length < 8) { toast('8–13 digits'); return; }
    $('#barcodeBtn').disabled = true;
    const r = await withBarcode({ mode: 'food', text: '', useful: false }, code);
    $('#barcodeBtn').disabled = false;
    if (r.product) showResult(r, null); else toast('❔ ' + code + ' — not found in Open Food Facts');
  };

  /* auto-scan: keeps reading the live camera until something useful is found */
  function setAuto(on) {
    st.auto = on;
    $('#autoBtn').setAttribute('aria-pressed', on);
    $('#autoLbl').textContent = on ? t('autoOn') : t('autoOff');
    if (on) autoLoop();
  }
  $('#autoBtn').onclick = () => setAuto(!st.auto);
  async function autoLoop() {
    if (!st.stream) { const ok = await startCamera(); if (!ok) { setAuto(false); return; } }
    showLive();
    while (st.auto) {
      if (!st.busy && st.stream && video.readyState >= 2) {
        const r = await scanFrom(video, { quick: true, fromAuto: true });
        if (r) { beep(); setAuto(false); break; }
      }
      await sleep(700);
    }
  }
  function beep() {
    try {
      const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(0.15, a.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.25); o.start(); o.stop(a.currentTime + 0.26);
    } catch (e) { /* no audio */ }
    if (navigator.vibrate) navigator.vibrate(120);
  }

  /* =================== result rendering =================== */
  function kindOf(r) {
    if (r.mode === 'medicine') return 'med';
    if (r.mode === 'food') return 'food';
    if (r.food && r.food.score != null) return 'food';
    if (r.expiry || (r.meds && r.meds.length)) return 'med';
    return 'none';
  }
  const nameOf = m => (isHi() ? m.hiName : m.name);
  const ingName = i => (isHi() ? i.hi : i.name);

  function verdictHtml(v) {
    return `<div class="verdict ${v.cls}"><div class="v-icon">${v.icon}</div><div><h2>${esc(v.h)}</h2>${v.p ? `<p>${esc(v.p)}</p>` : ''}</div></div>`;
  }
  function dateBlock(r, label) {
    if (!r.expiry) return `<div class="bigdate bd-none"><div><div class="r-label">${esc(label)}</div><div class="d">—</div></div></div>`;
    const cls = r.status === 'expired' ? 'bd-bad' : r.status === 'soon' ? 'bd-warn' : 'bd-good';
    const span = LL.fmtSpan(r.daysLeft);
    const pill = r.daysLeft < 0 ? `${span} ${t('ago')}` : `${span} ${t('left')}`;
    let note = '';
    if (r.expiry.guessed) note = `<div class="note">⚠️ ${esc(t('guessed'))}</div>`;
    if (r.expiry.computed) note = `<div class="note">🧮 ${esc(t('computedExp', { r: r.expiry.raw.toLowerCase() }))}</div>`;
    return `<div class="bigdate ${cls}"><div><div class="r-label">${esc(label)}</div><div class="d">${esc(LL.fmtDate(r.expiry.date, !!r.expiry.d))}</div></div><span class="pill">${esc(pill)}</span></div>${note}`;
  }

  function renderMed(r) {
    const top = r.meds && r.meds[0];
    const m = top && top.med;
    const others = (r.meds || []).slice(1).filter(x => x.score >= 3 && x.med.id !== (m && m.id)).map(x => x.med);
    let v;
    if (r.status === 'expired') v = { cls: 'v-bad', icon: '⛔', h: t('expired'), p: t('expiredSub', { n: LL.fmtSpan(r.daysLeft) }) };
    else if (r.status === 'soon') v = { cls: 'v-warn', icon: '⏳', h: t('soon'), p: t('soonSub', { n: LL.fmtSpan(r.daysLeft) }) };
    else if (r.status === 'ok') v = { cls: 'v-good', icon: '✅', h: t('ok'), p: t('okSub', { n: LL.fmtSpan(r.daysLeft) }) };
    else v = { cls: 'v-info', icon: '🔎', h: t('noExp'), p: t('noExpSub') };
    let h = verdictHtml(v) + '<div class="r-body">';
    h += `<div class="r-sec">${dateBlock(r, t('expiry'))}</div>`;
    if (m) {
      h += `<div class="r-sec"><div class="r-label">${esc(t('medicine'))}</div><div class="r-name">${m.icon} ${esc(nameOf(m))}${r.strength ? `<small>${esc(r.strength)}</small>` : ''}</div>`;
      if (others.length) h += `<div class="note">➕ ${esc(t('alsoContains'))}: <b>${others.map(o => esc(nameOf(o))).join(', ')}</b></div>`;
      h += `</div><div class="r-sec"><div class="r-label">${esc(t('usedFor'))}</div><div class="r-purpose"><span class="em">🎯</span><span>${esc(isHi() ? m.hi : m.en)}</span></div></div>`;
      h += `<div class="r-sec tip"><span class="em">💡</span><span><b>${esc(t('safety'))}:</b> ${esc(isHi() ? m.chi : m.cen)}</span></div>`;
    } else {
      h += `<div class="r-sec"><div class="r-label">${esc(t('medicine'))}</div><div class="r-name" style="font-size:1.5rem">❔ ${esc(t('unknownMed'))}</div><div class="note">${esc(t('unknownMedSub'))}</div></div>`;
    }
    const tiles = [];
    if (r.mfg) tiles.push([t('mfg'), LL.fmtDate(r.mfg.date, !!r.mfg.d)]);
    if (r.batch) tiles.push([t('batch'), r.batch]);
    if (r.mrp) tiles.push([t('mrp'), '₹ ' + r.mrp]);
    if (r.form) tiles.push(['💊', r.form]);
    if (tiles.length) h += `<div class="r-sec tiles">${tiles.map(([a, b]) => `<div class="tile"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}</div>`;
    if (r.warnings && r.warnings.length) {
      h += `<div class="r-sec"><div class="r-label">${esc(t('warnings'))}</div><div class="warn-list">` +
        r.warnings.map(w => `<div class="warn-item ${w.level}"><span class="em">${w.icon}</span><span>${esc(isHi() ? w.hi : w.en)}</span></div>`).join('') + '</div></div>';
    }
    return h + '</div>';
  }

  function ring(score, grade) {
    const C = 2 * Math.PI * 60, col = { A: '#0f9d58', B: '#7cb518', C: '#f2b705', D: '#f07d00', E: '#e03131' }[grade];
    return `<div class="ring"><svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="60" fill="none" stroke="var(--surface-2)" stroke-width="16"/>
      <circle cx="75" cy="75" r="60" fill="none" stroke="${col}" stroke-width="16" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}">
      <animate attributeName="stroke-dashoffset" from="${C}" to="${C * (1 - score / 100)}" dur="1s" fill="freeze" calcMode="spline" keySplines="0.2 0.8 0.2 1" keyTimes="0;1"/></circle></svg>
      <div class="num"><div><b>${score}</b><small>${esc(t('outOf'))}</small></div></div></div>`;
  }

  function renderFood(r) {
    const f = r.food, has = f && f.score != null;
    const gIcon = { A: '🥇', B: '👍', C: '⚖️', D: '⚠️', E: '🚫' };
    const badNames = f ? f.bad.filter(x => x.ing.level === 'red').concat(f.bad.filter(x => x.ing.level === 'amber')).map(x => ingName(x.ing)) : [];
    let v;
    if (r.status === 'expired') v = { cls: 'v-bad', icon: '⛔', h: t('foodExpired'), p: t('foodExpiredSub', { n: LL.fmtSpan(r.daysLeft) }) };
    else if (!has) v = { cls: 'v-info', icon: '🔎', h: t('food'), p: t('noFoodData') };
    else v = { cls: f.grade <= 'B' ? 'v-good' : f.grade === 'C' ? 'v-warn' : 'v-bad', icon: gIcon[f.grade], h: t('g' + f.grade), p: badNames.slice(0, 3).join(' · ') };
    let h = verdictHtml(v) + '<div class="r-body">';
    if (r.product) {
      const p = r.product;
      h += `<div class="r-sec product">${p.img ? `<img src="${esc(p.img)}" alt="">` : '<span style="font-size:2rem">📦</span>'}<div><b>${esc(p.name || '—')}</b><div class="note">${esc(p.brand || '')}</div><div class="note">${esc(t('fromBarcode', { c: p.code }))}</div></div></div>`;
    } else if (r.barcode) {
      h += `<div class="r-sec note">📦 Barcode ${esc(r.barcode)} — not in Open Food Facts yet</div>`;
    }
    if (has) {
      h += `<div class="r-sec score-wrap">${ring(f.score, f.grade)}<div class="score-text"><div class="r-label">${esc(t('score'))}</div>
        <div class="grades">${'ABCDE'.split('').map(g => `<span class="g-${g} ${g === f.grade ? 'on' : ''}">${g}</span>`).join('')}</div>
        <h3>${esc(t('g' + f.grade))}</h3></div></div>`;
    }
    if (f && f.tsp && f.tsp.per100 >= 1) {
      const n = f.tsp.pack != null ? f.tsp.pack : f.tsp.per100;
      const u = f.nut.drink ? 'ml' : 'g';
      const label = f.tsp.pack != null ? t('tspPack', { n }) : t('tsp100', { n, u });
      const full = Math.min(40, Math.floor(n)), half = n - Math.floor(n) >= 0.5 && full < 40;
      h += `<div class="r-sec sugar-box">🥄 <b>${esc(label)}</b><div class="cubes">${Array.from({ length: full }, (_, i) => `<i style="animation-delay:${i * 30}ms"></i>`).join('')}${half ? '<i class="half"></i>' : ''}</div></div>`;
    }
    if (f && f.bad.length) {
      const sorted = f.bad.slice().sort((a, b) => (a.ing.level === 'red' ? 0 : 1) - (b.ing.level === 'red' ? 0 : 1));
      h += `<div class="r-sec"><div class="r-label">⚠️ ${esc(t('harmful'))}</div><div class="chips">${sorted.map(x => `<button class="ichip ${x.ing.level}" data-ing="${x.ing.id}">${x.ing.level === 'red' ? '🔴' : '🟠'} ${esc(ingName(x.ing))} <i>ⓘ</i></button>`).join('')}</div>`;
      if (f.sugarNames.length >= 2) h += `<div class="note">🍬 ${esc(t('hiddenSugar', { n: f.sugarNames.length }))}: ${f.sugarNames.map(s => esc(ingName(s))).join(', ')}</div>`;
      h += '</div>';
    }
    if (f && f.first && f.first.text) {
      h += `<div class="r-sec"><div class="r-label">${esc(t('firstIng'))}</div><div class="r-purpose" style="font-size:1.15rem"><span class="em">🥇</span><span>${esc(f.first.text.toLowerCase())}${f.first.ing ? ` → <b>${esc(ingName(f.first.ing))}</b>` : ''}</span></div></div>`;
    }
    if (f && f.claims.length) {
      h += `<div class="r-sec"><div class="r-label">🕵️ ${esc(t('claims'))}</div>` + f.claims.map(c => {
        const txt = (isHi() ? c.claim.hi : c.claim.en) + ' ' + (c.ok ? '' : t('cw_' + c.why, { s: f.score, p: f.nut.n.protein }));
        return `<div class="claim ${c.ok ? 'ok' : 'bad'}"><span class="tag">${esc(c.ok ? t('claimOk') : t('claimBad'))}</span><span>${esc(txt)}</span></div>`;
      }).join('') + '</div>';
    }
    if (f && f.nut.found) {
      const n = f.nut.n, L = f.levels, u = f.nut.drink ? 'ml' : 'g';
      const rows = [];
      const row = (label, val, lv) => rows.push(`<tr><td>${esc(label)}</td><td>${esc(val)}${lv ? ` <span class="lv lv-${lv}">${esc(t(lv))}</span>` : ''}</td></tr>`);
      if (n.sugar != null) row('🍬 ' + t('sugar'), n.sugar + ' g', L.sugar);
      if (n.fat != null) row('🧈 ' + t('fat'), n.fat + ' g', L.fat);
      if (n.satFat != null) row('🥓 ' + t('satFat'), n.satFat + ' g', L.satFat);
      if (n.sodium != null) row('🧂 ' + t('salt'), n.sodium + ' mg', L.sodium);
      if (n.transFat != null) row('⚠️ Trans fat', n.transFat + ' g', n.transFat > 0.2 ? 'high' : 'low');
      if (n.energy != null) row('🔥 Energy', n.energy + ' kcal');
      if (n.protein != null) row('💪 Protein', n.protein + ' g');
      if (n.fibre != null) row('🌾 Fibre', n.fibre + ' g');
      h += `<div class="r-sec"><div class="r-label">${esc(t('nutrition', { u }))}</div><table class="nut-table">${rows.join('')}</table></div>`;
    }
    if (f && f.good.length) h += `<div class="r-sec"><div class="r-label">💚 ${esc(t('goodStuff'))}</div><div class="chips">${f.good.map(x => `<button class="ichip green" data-ing="${x.ing.id}">🟢 ${esc(ingName(x.ing))}</button>`).join('')}</div></div>`;
    if (f && f.neutral.length) h += `<div class="r-sec"><div class="r-label">${esc(t('fine'))}</div><div class="chips">${f.neutral.map(x => `<button class="ichip green" data-ing="${x.ing.id}">${esc(ingName(x.ing))} <i>ⓘ</i></button>`).join('')}</div></div>`;
    if (r.expiry || r.rel) h += `<div class="r-sec">${dateBlock(r, t('bestBefore'))}</div>`;
    return h + '</div>';
  }

  function highlighted(r) {
    const text = r.text || '';
    const hl = (r.highlights || []).filter(x => x.s >= 0 && x.e <= text.length).sort((a, b) => a.s - b.s);
    let out = '', pos = 0;
    for (const x of hl) { if (x.s < pos) continue; out += esc(text.slice(pos, x.s)) + `<mark class="${x.cls}">${esc(text.slice(x.s, x.e))}</mark>`; pos = x.e; }
    return out + esc(text.slice(pos));
  }

  function renderResult(r) {
    const box = $('#result');
    const kind = kindOf(r);
    let h;
    if (kind === 'med') h = renderMed(r);
    else if (kind === 'food') h = renderFood(r);
    else h = verdictHtml({ cls: 'v-info', icon: '🤔', h: isHi() ? 'साफ़ नहीं पढ़ पाया' : 'Could not read clearly', p: t('nothing') }) + '<div class="r-body"></div>';
    if (r.offline) h += `<p class="disc">📴 Offline demo mode — OCR engine could not load, sample text used.</p>`;
    if (r.text) h += `<details class="raw"><summary>📝 ${esc(t('rawText'))}${r.conf ? ` · ${esc(t('conf'))} ${r.conf}%` : ''}</summary><pre>${highlighted(r)}</pre></details>`;
    h += `<p class="disc">ℹ️ ${esc(t('disclaimer'))}</p>`;
    h += `<div class="r-actions">
      <button class="btn primary speak" id="rSpeak">🔊 ${esc(t('speak'))}</button>
      ${kind === 'med' ? `<button class="btn ghost" id="rSave">💾 ${esc(t('save'))}</button>` : ''}
      <button class="btn ghost" id="rShare">📤 ${esc(t('share'))}</button>
      <button class="btn ghost" id="rAgain">🔄 ${esc(t('again'))}</button></div>`;
    box.innerHTML = h;
    $('#rSpeak').onclick = () => { if (LL.voice.speaking) LL.stopSpeak(); else LL.speak(speechText(r)); };
    const sv = $('#rSave'); if (sv) sv.onclick = openSave;
    $('#rShare').onclick = () => share(r);
    $('#rAgain').onclick = again;
  }

  LL.voice.onchange = on => { const b = $('#rSpeak'); if (b) { b.classList.toggle('on', on); b.textContent = (on ? '⏹️ ' + t('stop') : '🔊 ' + t('speak')); } };

  function showResult(r, img, { silent = false } = {}) {
    st.last = r; st.lastImg = img || null;
    renderResult(r);
    addRecent(r);
    if (!silent && S.autoSpeak && kindOf(r) !== 'none') LL.speak(speechText(r));
    if (window.innerWidth < 900 && !silent) setTimeout(() => $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }

  $('#result').addEventListener('click', e => {
    const b = e.target.closest('[data-ing]'); if (!b) return;
    const ing = LL.INGREDIENTS.find(i => i.id === b.dataset.ing); if (!ing) return;
    const bg = { red: 'var(--bad-bg)', amber: 'var(--warn-bg)', green: 'var(--good-bg)' }[ing.level];
    const em = { red: '🔴', amber: '🟠', green: '🟢' }[ing.level];
    $('#ingBody').innerHTML = `<div class="ing-head"><div class="lvl" style="background:${bg}">${em}</div><h3>${esc(ingName(ing))}</h3></div><p class="ing-body">${esc(isHi() ? ing.hiWhy : ing.en)}</p>${ing.ins ? `<p class="muted small">INS / E: ${ing.ins.join(', ')}</p>` : ''}`;
    $('#ingSpeak').onclick = e2 => { e2.preventDefault(); LL.speak(ingName(ing) + '. ' + (isHi() ? ing.hiWhy : ing.en)); };
    $('#ingDialog').showModal();
  });

  function again() {
    LL.stopSpeak();
    if (st.stream) showLive(); else { still.classList.add('hidden'); $('#vpEmpty').classList.remove('hidden'); }
    $('#viewport').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* =================== voice text =================== */
  const lowerFirst = s => s.charAt(0).toLowerCase() + s.slice(1);
  function speechText(r) {
    const hi = isHi(), P = [];
    const kind = kindOf(r);
    if (kind === 'med') {
      const m = r.meds && r.meds[0] && r.meds[0].med;
      const st_ = r.strength ? (hi ? ', ' + r.strength.replace('mg', 'मिलीग्राम') : ', ' + r.strength.replace('mg', 'milligram')) : '';
      if (m) { P.push(hi ? `यह ${m.hiName}${st_} है।` : `This is ${m.name}${st_}.`); P.push(hi ? m.hi : 'It is used for ' + lowerFirst(m.en)); }
      if (r.expiry) {
        const d = LL.fmtDate(r.expiry.date, !!r.expiry.d), sp = LL.fmtSpan(r.daysLeft);
        if (r.status === 'expired') P.push(hi ? `सावधान! यह दवा ${sp} पहले, ${d} में एक्सपायर हो चुकी है। इसे बिल्कुल न लें।` : `Warning! This medicine expired ${sp} ago, in ${d}. Do not take it.`);
        else if (r.status === 'soon') P.push(hi ? `ध्यान दें, इसकी एक्सपायरी ${d} है। सिर्फ़ ${sp} बाकी हैं।` : `Careful. It expires in ${d}. Only ${sp} left.`);
        else P.push(hi ? `इसकी एक्सपायरी ${d} है। यह इस्तेमाल के लिए सुरक्षित है, अभी ${sp} बाकी हैं।` : `The expiry date is ${d}. It is safe to use, with ${sp} left.`);
      } else P.push(t('noExp') + '. ' + t('noExpSub'));
      if (m) P.push(hi ? m.chi : m.cen);
      (r.warnings || []).filter(w => w.level !== 'info').forEach(w => P.push(hi ? w.hi : w.en));
    } else if (kind === 'food') {
      const f = r.food;
      if (r.product && r.product.name) P.push(r.product.name + '.');
      if (r.status === 'expired') P.push(hi ? `सावधान! यह ${LL.fmtSpan(r.daysLeft)} पहले एक्सपायर हो चुका है। इसे न खाएँ।` : `Warning! This expired ${LL.fmtSpan(r.daysLeft)} ago. Do not eat it.`);
      if (f.score != null) P.push(hi ? `इसका LabelLens स्कोर 100 में से ${f.score} है। ${t('g' + f.grade)}।` : `Its LabelLens score is ${f.score} out of 100. ${t('g' + f.grade)}.`);
      const reds = f.bad.filter(x => x.ing.level === 'red').map(x => ingName(x.ing));
      const ambers = f.bad.filter(x => x.ing.level === 'amber').map(x => ingName(x.ing));
      const bad = reds.concat(ambers).slice(0, 5);
      if (bad.length) P.push((hi ? 'इसमें है: ' : 'It contains: ') + bad.join(', ') + (hi ? '।' : '.'));
      if (f.tsp && f.tsp.per100 >= 1) P.push(f.tsp.pack != null ? t('tspPack', { n: f.tsp.pack }) + (hi ? '।' : '.') : t('tsp100', { n: f.tsp.per100, u: f.nut.drink ? (hi ? 'मिलीलीटर' : 'millilitres') : (hi ? 'ग्राम' : 'grams') }) + (hi ? '।' : '.'));
      f.claims.filter(c => !c.ok).forEach(c => P.push((hi ? 'पैकेट पर लिखा है ' + c.claim.hi + ', ' : 'The pack says ' + c.claim.en + ', ') + t('cw_' + c.why, { s: f.score, p: f.nut.n.protein })));
      if (f.score == null) P.push(t('noFoodData'));
    } else P.push(t('nothing'));
    return P.join(' ');
  }

  async function share(r) {
    const text = '🔎 LabelLens\n' + speechText(r);
    if (navigator.share) { try { await navigator.share({ title: 'LabelLens', text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  }

  /* =================== recent scans =================== */
  function addRecent(r) {
    if (!r.text) return;
    const k = kindOf(r); if (k === 'none') return;
    const list = store.get('recent', []);
    const m = r.meds && r.meds[0] && r.meds[0].med;
    const title = r.product && r.product.name ? r.product.name : k === 'med' ? (m ? m.name : t('medicine')) + (r.expiry ? ' · EXP ' + LL.fmtDate(r.expiry.date, false) : '') : (r.food.score != null ? `${t('food')} · ${r.food.score}/100` : t('food'));
    const color = k === 'med' ? ({ expired: 'var(--bad)', soon: 'var(--warn)', ok: 'var(--good)' }[r.status] || 'var(--info)') : (r.food.grade ? { A: '#0f9d58', B: '#7cb518', C: '#f2b705', D: '#f07d00', E: '#e03131' }[r.food.grade] : 'var(--info)');
    const item = { at: Date.now(), title, color, text: r.text.slice(0, 4000), mode: r.mode, product: r.product || null };
    const dedup = list.filter(x => x.title !== title);
    dedup.unshift(item);
    store.set('recent', dedup.slice(0, 8));
    renderRecent();
  }
  function renderRecent() {
    const list = store.get('recent', []);
    $('#recentCard').classList.toggle('hidden', !list.length);
    $('#recentList').innerHTML = list.map((x, i) => `<li data-i="${i}"><span class="dot" style="background:${x.color}"></span><b>${esc(x.title)}</b><small>${new Date(x.at).toLocaleDateString(isHi() ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' })}</small></li>`).join('');
  }
  $('#recentList').addEventListener('click', e => {
    const li = e.target.closest('li'); if (!li) return;
    const x = store.get('recent', [])[+li.dataset.i]; if (!x) return;
    const r = LL.analyze(x.text, x.mode); if (x.product) r.product = x.product;
    showResult(r, null, { silent: true });
  });
  $('#clearRecent').onclick = () => { store.set('recent', []); renderRecent(); };

  /* =================== family cabinet =================== */
  const WHO = { en: ['Dadi', 'Dada', 'Nani', 'Nana', 'Mummy', 'Papa', 'Me'], hi: ['दादी', 'दादा', 'नानी', 'नाना', 'मम्मी', 'पापा', 'मैं'] };
  function openSave() {
    const used = [...new Set(store.get('cabinet', []).map(x => x.who).filter(Boolean))];
    const opts = [...new Set(used.concat(WHO[LL.lang]))].slice(0, 10);
    $('#whoChips').innerHTML = opts.map(o => `<button type="button" data-who="${esc(o)}">${esc(o)}</button>`).join('');
    $('#whoIn').value = '';
    $('#saveDialog').showModal();
  }
  $('#whoChips').addEventListener('click', e => {
    const b = e.target.closest('[data-who]'); if (!b) return;
    $$('#whoChips button').forEach(x => x.classList.toggle('on', x === b));
    $('#whoIn').value = b.dataset.who;
  });
  $('#saveDialog').addEventListener('close', () => {
    if ($('#saveDialog').returnValue !== 'save' || !st.last) return;
    const r = st.last, m = r.meds && r.meds[0] && r.meds[0].med;
    let thumb = null;
    if (st.lastImg) {
      try {
        const c = document.createElement('canvas'), k = 140 / Math.max(st.lastImg.width, st.lastImg.height);
        c.width = Math.round(st.lastImg.width * k); c.height = Math.round(st.lastImg.height * k);
        c.getContext('2d').drawImage(st.lastImg, 0, 0, c.width, c.height);
        thumb = c.toDataURL('image/jpeg', 0.6);
      } catch (e) { /* ignore */ }
    }
    const list = store.get('cabinet', []);
    list.push({
      id: Date.now(), medId: m ? m.id : null, name: m ? m.name : (r.batch ? 'Medicine ' + r.batch : 'Medicine'), strength: r.strength || '',
      exp: r.expiry ? r.expiry.date.toISOString() : null, hasDay: !!(r.expiry && r.expiry.d), batch: r.batch || '',
      who: $('#whoIn').value.trim(), thumb, added: Date.now()
    });
    store.set('cabinet', list);
    toast('💾 ' + t('saved'));
    renderCabinet();
  });

  function cabItems() {
    const now = Date.now();
    return store.get('cabinet', []).map(x => {
      const med = x.medId ? LL.MEDICINES.find(m => m.id === x.medId) : null;
      const days = x.exp ? Math.floor((new Date(x.exp) - now) / 86400000) : null;
      const status = days == null ? 'unknown' : days < 0 ? 'expired' : days <= 60 ? 'soon' : 'ok';
      return Object.assign({}, x, { med, days, status });
    }).sort((a, b) => (a.days == null ? 1e9 : a.days) - (b.days == null ? 1e9 : b.days));
  }
  function renderCabinet() {
    const items = cabItems();
    const nExp = items.filter(x => x.status === 'expired').length, nSoon = items.filter(x => x.status === 'soon').length, nOk = items.filter(x => x.status === 'ok').length;
    $('#cabSummary').innerHTML = items.length ? `<div class="sum red"><b>${nExp}</b><span>${esc(t('expired').split('—')[0].trim())}</span></div><div class="sum amber"><b>${nSoon}</b><span>${esc(t('soon'))}</span></div><div class="sum green"><b>${nOk}</b><span>${esc(t('ok'))}</span></div>` : '';
    $('#cabList').innerHTML = items.length ? items.map(x => {
      const col = { expired: 'var(--bad)', soon: 'var(--warn)', ok: 'var(--good)', unknown: 'var(--line)' }[x.status];
      const name = x.med ? nameOf(x.med) : x.name;
      const purpose = x.med ? (isHi() ? x.med.hi : x.med.en) : '';
      const expTxt = x.exp ? LL.fmtDate(new Date(x.exp), x.hasDay) : '—';
      const dTxt = x.days == null ? '' : x.days < 0 ? `${LL.fmtSpan(x.days)} ${t('ago')}` : `${LL.fmtSpan(x.days)} ${t('left')}`;
      return `<div class="med-card"><div class="stripe" style="background:${col}"></div><div class="mc-body">
        ${x.thumb ? `<img class="mc-thumb" src="${x.thumb}" alt="">` : `<div class="mc-thumb">${x.med ? x.med.icon : '💊'}</div>`}
        <div><h4>${esc(name)} <small class="muted">${esc(x.strength)}</small></h4>${x.who ? `<span class="who">👤 ${esc(t('forWhom'))}: ${esc(x.who)}</span>` : ''}<p class="purpose">${esc(purpose)}</p></div></div>
        <div class="mc-foot"><div><div class="r-label" style="margin:0">${esc(t('expiry'))}</div><span class="exp" style="color:${col}">${esc(expTxt)}</span> <small class="muted">${esc(dTxt)}</small></div>
        <button class="btn small ghost" data-del="${x.id}">🗑️ ${esc(t('del'))}</button></div></div>`;
    }).join('') : `<div class="empty-state card"><div class="big-emoji">🧰</div><p>${esc(t('cabEmpty'))}</p></div>`;
    const alertN = nExp + nSoon;
    const badge = $('#cabBadge'); badge.textContent = alertN; badge.classList.toggle('hidden', !alertN);
    const bar = $('#alertBar');
    if (alertN) {
      bar.innerHTML = `⚠️ ${nExp ? esc(t('alertExp', { n: nExp })) : ''}${nExp && nSoon ? ' · ' : ''}${nSoon ? esc(t('alertSoon', { n: nSoon })) : ''} <button type="button" id="alertGo">${esc(t('tabCab'))} →</button>`;
      bar.classList.remove('hidden');
      $('#alertGo').onclick = () => showTab('cabinet');
    } else bar.classList.add('hidden');
  }
  $('#cabList').addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    store.set('cabinet', store.get('cabinet', []).filter(x => String(x.id) !== b.dataset.del));
    renderCabinet();
  });
  $('#speakAll').onclick = () => {
    const items = cabItems(); const hi = isHi();
    if (!items.length) { LL.speak(t('cabEmpty')); return; }
    const parts = items.map(x => {
      const name = x.med ? nameOf(x.med) : x.name;
      const who = x.who ? (hi ? `, ${x.who} के लिए` : `, for ${x.who}`) : '';
      if (x.days == null) return `${name}${who}.`;
      const sp = LL.fmtSpan(x.days);
      if (x.status === 'expired') return hi ? `${name}${who}, एक्सपायर हो चुकी है। इसे न लें।` : `${name}${who}, has expired. Do not use it.`;
      if (x.status === 'soon') return hi ? `${name}${who}, ${sp} में एक्सपायर होगी।` : `${name}${who}, expires in ${sp}.`;
      return hi ? `${name}${who}, ठीक है, ${sp} बाकी।` : `${name}${who}, is fine, ${sp} left.`;
    });
    LL.speak(parts.join(' '));
  };

  /* =================== magnifier =================== */
  const magVideo = $('#magVideo'), magStill = $('#magStill');
  function attachMag() {
    magVideo.srcObject = st.stream; magVideo.play().catch(() => {});
    $('#magEmpty').classList.add('hidden');
    applyMag();
  }
  function applyMag() {
    const z = +$('#magZoom').value;
    $('#magZoomVal').textContent = z.toFixed(1) + '×';
    [magVideo, magStill].forEach(el => { el.style.transform = `scale(${z})`; el.className = (el === magStill && !st.magFrozen ? 'hidden ' : '') + (st.magFilter !== 'none' ? 'f-' + st.magFilter : ''); });
    magVideo.classList.toggle('hidden', st.magFrozen);
  }
  $('#magStart').onclick = async () => { if (!st.stream) await startCamera(); if (st.stream) attachMag(); };
  $('#magZoom').oninput = applyMag;
  $('#magFilters').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    st.magFilter = b.dataset.f;
    $$('#magFilters button').forEach(x => x.classList.toggle('active', x === b));
    applyMag();
  });
  $('#magFreeze').onclick = () => {
    if (!st.stream) return;
    st.magFrozen = !st.magFrozen;
    if (st.magFrozen) { const c = LL.snapshot(magVideo); magStill.width = c.width; magStill.height = c.height; magStill.getContext('2d').drawImage(c, 0, 0); }
    $('#magFreeze').innerHTML = st.magFrozen ? `▶️ <span>${esc(t('unfreeze'))}</span>` : `⏸️ <span>${esc(t('freeze'))}</span>`;
    applyMag();
  };
  $('#magRead').onclick = async () => {
    if (!st.stream && !st.magFrozen) { await startCamera(); if (st.stream) attachMag(); return; }
    const src = st.magFrozen ? magStill : magVideo;
    const c = LL.snapshot(src);
    showTab('scan');
    showStill(c);
    scanFrom(c);
  };

  /* =================== hero buttons =================== */
  const toDesk = () => { showTab('scan'); setTimeout(() => $('#desk').scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); };
  $('#ctaScan').onclick = () => { toDesk(); if (!st.stream) startCamera(); };
  $('#heroScan').onclick = () => { toDesk(); if (!st.stream) startCamera(); };
  $('#heroDemo').onclick = () => {
    toDesk();
    setTimeout(() => { if (st.busy) return; const c = LL.SAMPLES.medExp(); showStill(c); scanFrom(c); }, 450);
  };

  /* =================== boot =================== */
  applySettings();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!S.theme) applySettings(); });
  const idle = window.requestIdleCallback || (f => setTimeout(f, 800));
  idle(warmUp);
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (!navigator.mediaDevices || !window.isSecureContext) $('#vpEmpty .vp-hint').textContent += ' · (Camera needs https:// or localhost — Upload photo works everywhere)';
  const demo = QP.get('demo');
  if (demo && LL.SAMPLES[demo]) {
    setTimeout(() => {
      const c = LL.SAMPLES[demo]();
      showStill(c);
      if (QP.has('instant')) showResult(LL.analyze(c._lines.join('\n'), st.mode), c, { silent: true });
      else scanFrom(c);
      if (QP.has('shot')) document.body.classList.add('shot'); // desk-only view, for screenshots
      else { $('#desk').scrollIntoView({ block: 'start' }); window.scrollBy(0, -36); }
    }, 300);
  }
  LL.app = { scanFrom, showResult, speechText, state: st };
})();
