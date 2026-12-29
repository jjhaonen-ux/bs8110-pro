(() => {
  const $ = (s) => document.querySelector(s);
  const bridge = window.desktop;
  document.documentElement.classList.add('desktop');
  const visible = (...s) => s.map($).find((e) => e && !e.hidden && e.getClientRects().length);
  const click = (...s) => (visible(...s) || $(s[0]))?.click();
  const workspace = (n) => $(`#bottomNav [data-nav="${n}"]`)?.click();

  // ── Drawing title block ──────────────────────────────────────────────
  const tb = document.createElement('footer');
  tb.id = 'titleBlock';
  tb.innerHTML = '<div><small>المشروع</small><b id="tbProject" dir="auto"></b></div><div><small>العنصر</small><b id="tbElement" dir="auto"></b></div>'
    + '<div class="tbGrow"></div><div class="tbOpt"><small>المرجع</small><b dir="ltr">BS 8110-1:1997</b></div>'
    + '<div class="tbOpt"><small>γm</small><b dir="ltr">1.05 · 0.95fy</b></div><div class="tbOpt"><small>الوحدات</small><b dir="ltr">kN · m · mm</b></div>'
    + '<div class="tbWarn">تصميم أولي، يلزم مراجعة واعتماد مهندس</div>';
  document.body.append(tb);
  const sync = () => {
    const set = (id, v) => { if ($(id).textContent !== v) $(id).textContent = v; };
    set('#tbProject', $('#headProject')?.textContent.trim() || 'مسودة مستقلة');
    set('#tbElement', [$('#proCode')?.textContent, $('#proTitle')?.textContent].map((x) => (x || '').trim()).filter((x) => x && x !== '—' && x !== '−').join('  '));
  };
  for (const id of ['#headProject', '#proCode', '#proTitle']) if ($(id)) new MutationObserver(sync).observe($(id), { childList: true, subtree: true, characterData: true });
  sync();

  // ── Resizable inspector ──────────────────────────────────────────────
  const root = document.documentElement;
  const setW = (w) => {
    w = Math.round(Math.max(320, Math.min(w, Math.min(620, innerWidth - 560))));
    root.style.setProperty('--panelW', w + 'px');
    try { localStorage.setItem('desktop.panelW', String(w)); } catch {}
  };
  const saved = Number(localStorage.getItem('desktop.panelW'));
  if (saved) setW(saved);
  for (const [host, panel] of [['#main', '#panel'], ['#lab', '#labPanel'], ['#bridgePage', '#bridgePanel']]) {
    const p = $(panel); if (!p) continue;
    const s = document.createElement('div');
    s.className = 'deskSplit'; s.tabIndex = 0; s.setAttribute('role', 'separator'); s.setAttribute('aria-label', 'عرض لوحة المدخلات');
    p.before(s);
    s.onpointerdown = (e) => { s.setPointerCapture(e.pointerId); s.onpointermove = (m) => setW(m.clientX - $(host).getBoundingClientRect().left - 10); };
    s.onpointerup = () => { s.onpointermove = null; };
    s.onkeydown = (e) => { const d = { ArrowRight: 20, ArrowLeft: -20 }[e.key]; if (d) { e.preventDefault(); setW(p.offsetWidth + d); } };
  }

  // ── Commands, palette and keyboard ───────────────────────────────────
  const elements = () => [...document.querySelectorAll('#elementBar button')];
  const step = (d) => { const all = elements(), i = all.findIndex((b) => b.classList.contains('on')); workspace('design'); all[(i + d + all.length) % all.length]?.click(); };
  const commands = () => [
    ...elements().map((b) => [`تصميم: ${b.getAttribute('aria-label')}`, `${b.textContent} ${b.dataset.el}`, () => { workspace('design'); b.click(); }]),
    ['فحص التصميم', 'check', () => click('#check', '#labCheck', '#bridgeRun'), 'Ctrl Enter'],
    ['النتائج التفصيلية', 'results', () => click('#results', '#labResults')],
    ['مذكرة الحساب PDF', 'memo pdf print', () => click('#printElement'), 'Ctrl P'],
    ['المقطع 2D', 'section', () => click('#showSection')],
    ['حفظ المشروع في ملف', 'save export json', () => click('#exportProject'), 'Ctrl S'],
    ['فتح ملف مشروع', 'open import json', () => click('#importProject'), 'Ctrl O'],
    ['تصدير DXF', 'dxf autocad', () => click('#beamQuickDxf', '#labQuickDxf')],
    ['حفظ صورة المشهد', 'png image', () => click('#beamQuickPng', '#labQuickPng', '#bridgeQuickPng')],
    ['مساحة التصميم', 'design', () => workspace('design'), 'Ctrl 1'],
    ['دفتر الكميات', 'quantities boq', () => workspace('quantities'), 'Ctrl 2'],
    ['إشراف الموقع', 'supervision', () => workspace('supervision'), 'Ctrl 3'],
    ['أدوات المهندس', 'tools toolbox', () => workspace('tools'), 'Ctrl 4'],
    ['المشاريع', 'projects', () => workspace('project'), 'Ctrl 5'],
    ['تبديل المظهر', 'theme dark light', () => click('#themeToggle'), 'Ctrl Shift D'],
    ['الإعدادات وهوية التقارير', 'settings brand', () => click('#showSettings')],
    ['التحقق الهندسي (الأمثلة المرجعية)', 'verification benchmark', () => { click('#showSettings'); click('#openVerification'); }],
    ['طي أو إظهار لوحة المدخلات', 'panel focus', () => click('#fold'), 'Ctrl \\'],
  ];
  const k = document.createElement('dialog');
  k.id = 'cmdk'; k.setAttribute('aria-label', 'بحث الأوامر');
  k.innerHTML = '<input type="text" placeholder="اكتب اسم عنصر أو أمر" aria-label="بحث"><ul role="listbox"></ul>';
  document.body.append(k);
  const input = k.querySelector('input'), list = k.querySelector('ul');
  let hits = [], at = 0;
  const draw = () => {
    list.replaceChildren(...hits.map((c, i) => {
      const li = document.createElement('li'); li.setAttribute('role', 'option'); li.setAttribute('aria-selected', String(i === at));
      li.append(Object.assign(document.createElement('span'), { textContent: c[0] }));
      if (c[3]) li.append(Object.assign(document.createElement('kbd'), { textContent: c[3], dir: 'ltr' }));
      li.onclick = () => run(i); return li;
    }));
    if (!hits.length) list.append(Object.assign(document.createElement('li'), { className: 'none', textContent: 'لا يوجد أمر مطابق' }));
    list.children[at]?.scrollIntoView({ block: 'nearest' });
  };
  const filter = () => { const q = input.value.trim().toLowerCase(); hits = commands().filter((c) => (c[0] + ' ' + c[1]).toLowerCase().includes(q)); at = 0; draw(); };
  const run = (i) => { const c = hits[i]; k.close(); c?.[2](); };
  const openPalette = () => { if (document.querySelector('dialog:modal')) return; input.value = ''; filter(); k.showModal(); input.focus(); };
  input.oninput = filter;
  input.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % (hits.length || 1); draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(at); }
  };
  k.onclick = (e) => { if (e.target === k) k.close(); };
  const btn = document.createElement('button');
  btn.id = 'cmdButton'; btn.type = 'button'; btn.innerHTML = '<span>ابحث عن عنصر أو أمر</span><kbd dir="ltr">Ctrl K</kbd>';
  btn.onclick = openPalette;
  $('#edition .editionControls')?.before(btn);

  addEventListener('keydown', (e) => {
    const ctrl = e.ctrlKey && !e.altKey;
    if (ctrl && e.code === 'KeyK') { e.preventDefault(); k.open ? k.close() : openPalette(); return; }
    if (document.querySelector('dialog:modal')) return;
    const n = ctrl && /^Digit([1-5])$/.exec(e.code);
    if (n) { e.preventDefault(); workspace(['design', 'quantities', 'supervision', 'tools', 'project'][n[1] - 1]); }
    else if (ctrl && e.key === 'Enter') { e.preventDefault(); workspace('design'); click('#check', '#labCheck', '#bridgeRun'); }
    else if (ctrl && e.code === 'KeyS') { e.preventDefault(); if ($('#projectWork') && !$('#projectWork').hidden) click('#exportProject'); else { workspace('project'); note('أنشئ مشروعاً أولاً لحفظه في ملف.'); } }
    else if (ctrl && e.code === 'KeyO') { e.preventDefault(); workspace('project'); click('#importProject'); }
    else if (ctrl && e.code === 'KeyP') { e.preventDefault(); click('#printElement'); }
    else if (ctrl && e.shiftKey && e.code === 'KeyD') { e.preventDefault(); click('#themeToggle'); }
    else if (ctrl && e.code === 'Backslash') { e.preventDefault(); click('#fold'); }
    else if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); step(e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'Escape' && document.querySelector('dialog.tabPane[open]')) workspace('design');
  });
  document.querySelector('#bottomNav')?.querySelectorAll('[data-nav]').forEach((b, i) => { b.title = `Ctrl+${i + 1}`; });

  const hint = $('#memoDialog .memoBar small');
  if (hint) hint.textContent = 'اضغط «طباعة / PDF» ثم احفظ ملف PDF أو اطبع على طابعة';

  // ── "Print / PDF" buttons: save a PDF file directly, or use a printer ──
  const toPrinter = window.print.bind(window);
  window.print = () => {
    const d = document.createElement('dialog');
    d.id = 'exportDialog';
    d.innerHTML = '<section><h2>التقرير</h2><button data-v="pdf">حفظ ملف PDF</button><button data-v="print">طباعة على طابعة</button><button data-v="">إلغاء</button></section>';
    d.onclick = (e) => { const b = e.target.closest('button'); if (b) d.close(b.dataset.v); };
    d.onclose = async () => {
      const v = d.returnValue; d.remove();
      if (v === 'print') return toPrinter();
      if (v !== 'pdf') return;
      const title = [$('#tbProject')?.textContent, document.querySelector('#supPreview[open]') ? 'Site inspection' : document.querySelector('#masterPreview[open]') ? 'Quantities' : 'Calculation memo'].join(' - ');
      const r = await bridge.exportPDF(title);
      if (r.saved) note('حُفظ ملف PDF'); else if (r.error) note('تعذّر حفظ الملف. تأكد أنه غير مفتوح في برنامج آخر.');
    };
    document.body.append(d); d.showModal();
  };
  const note = (text) => {
    const n = Object.assign(document.createElement('div'), { id: 'deskNote', textContent: text });
    n.setAttribute('role', 'status');
    (document.querySelector('dialog:modal') || document.body).append(n);
    setTimeout(() => n.remove(), 4500);
  };

  // ── Keep the native window controls in step with the theme ────────────
  const chrome = () => !$('#splash:not(.leaving)') && bridge?.setChrome?.(root.dataset.theme === 'dark' ? 'dark' : 'light');
  new MutationObserver(chrome).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  chrome();
})();
