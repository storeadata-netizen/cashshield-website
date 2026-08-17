(function () {
  'use strict';
  const engine = window.CashShieldStressEngine;
  const STORAGE_KEY = 'cashshield-stress-test-draft-v1';
  const COMPANY_ID_STORAGE_KEY = 'cashshield-stress-company-identity-v1';
  const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwXVy_ChT65ctuLij6Wcn0MYE4go-n_alnfpmE2RFkfobt2ZUctqRSNt0FgCZ6af4Eb/exec';
  const weeklyRows = document.querySelector('#weekly-rows');
  const form = document.querySelector('#stress-form');
  const error = document.querySelector('#form-error');
  const report = document.querySelector('#report');
  const fields = ['collections', 'suppliers', 'payroll', 'rent', 'debt', 'tax', 'capex', 'other'];
  let activePilot = null;
  const pilotCases = {
    elm: { name: 'Elm (حالة اختبار)', openingCash: 1836000000, minimumBuffer: 800000000, collections: [420,415,430,410,440,425,435,420,445,430,450,440,455], suppliers: [270,275,278,272,280,276,282,278,285,280,288,284,290], payroll: 85000000, rent: 20000000, debtWeek: 5, debt: 60000000, taxWeek: 9, tax: 35000000, capexWeek: 7, capex: 45000000, other: 20000000 },
    jarir: { name: 'Jarir (حالة اختبار)', openingCash: 1200000000, minimumBuffer: 500000000, collections: [240,250,235,245,255,240,250,245,260,250,265,255,270], suppliers: [190,198,195,200,205,202,210,206,215,210,220,216,225], payroll: 35000000, rent: 10000000, debtWeek: 5, debt: 80000000, taxWeek: 9, tax: 35000000, capexWeek: 2, capex: 40000000, other: 15000000 },
    leejam: { name: 'Leejam (حالة اختبار)', openingCash: 350000000, minimumBuffer: 150000000, collections: [53,55,51,56,54,57,55,58,56,59,57,60,58], suppliers: [16,16.5,16,17,16.5,17.5,17,18,17.5,18.5,18,19,18.5], payroll: 25000000, rent: 18000000, debtWeek: 5, debt: 30000000, taxWeek: 9, tax: 12000000, capexWeek: 3, capex: 25000000, other: 9000000 }
  };
  // Keep all financial digits in Western numerals: 9, not ٩.
  const money = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, useGrouping: true });

  function formatMoney(value) { return `${money.format(Math.round(value || 0))} ر.س`; }
  function input(value, week, field) { return `<input inputmode="decimal" min="0" step="1" type="number" required data-week="${week}" data-field="${field}" value="${value ?? 0}" aria-label="الأسبوع ${week + 1} ${field}" />`; }
  function buildRows(weeks) {
    weeklyRows.innerHTML = Array.from({ length: 13 }, (_, week) => `<tr><th scope="row">${week + 1}</th>${fields.map(field => `<td>${input(weeks?.[week]?.[field], week, field)}</td>`).join('')}</tr>`).join('');
  }
  function defaults() { return { companyName: '', email: '', openingCash: '', minimumBuffer: '', weeks: Array.from({ length: 13 }, () => Object.fromEntries(fields.map(field => [field, 0]))) }; }
  function loadDraft() { try { return { ...defaults(), ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }; } catch (_) { return defaults(); } }
  function collect() {
    const weeks = Array.from({ length: 13 }, (_, week) => Object.fromEntries(fields.map(field => [field, document.querySelector(`[data-week="${week}"][data-field="${field}"]`).value])));
    return { companyName: document.querySelector('#company-name').value.trim(), email: document.querySelector('#email').value.trim(), openingCash: document.querySelector('#opening-cash').value, minimumBuffer: document.querySelector('#minimum-buffer').value, weeks };
  }
  function saveDraft() { localStorage.setItem(STORAGE_KEY, JSON.stringify(collect())); }
  function makeId(prefix) {
    const suffix = window.crypto?.randomUUID ? window.crypto.randomUUID().replace(/-/g, '').slice(0, 10) : Math.random().toString(36).slice(2, 12);
    return `${prefix}-${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-${suffix.toUpperCase()}`;
  }
  function companyKey(data) { return `${data.companyName || ''}|${data.email || ''}`.trim().toLocaleLowerCase('ar'); }
  function ensureCompanyId(data) {
    const key = companyKey(data) || 'unknown-company';
    try {
      const existing = JSON.parse(localStorage.getItem(COMPANY_ID_STORAGE_KEY) || '{}');
      if (existing.key === key && existing.companyId) return existing.companyId;
      const companyId = makeId('CSC');
      localStorage.setItem(COMPANY_ID_STORAGE_KEY, JSON.stringify({ key, companyId }));
      return companyId;
    } catch (_) { return makeId('CSC'); }
  }
  function saveStressTest(data, results, actions) {
    const companyId = ensureCompanyId(data);
    const payload = {
      requestType: 'stress_test', source: 'cashshield_13_week_stress_test', rulesVersion: '1.0', submittedAt: new Date().toISOString(), authToken: window.CashShieldAuth?.token() || '',
      stressTestId: makeId('CST'), companyId, companyName: data.companyName, email: data.email,
      openingCash: data.openingCash, minimumBuffer: data.minimumBuffer, weeks: data.weeks,
      result: { base: results.base, stress: results.stress, severe: results.severe, actions }
    };
    return fetch(APPS_SCRIPT_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) }).catch(() => null);
  }
  function hydrate(data) { document.querySelector('#company-name').value = data.companyName || ''; document.querySelector('#email').value = data.email || ''; document.querySelector('#opening-cash').value = data.openingCash ?? ''; document.querySelector('#minimum-buffer').value = data.minimumBuffer ?? ''; buildRows(data.weeks); }
  function demo() {
    const base = [170, 180, 160, 210, 175, 195, 220, 180, 205, 185, 240, 200, 230].map(value => value * 1000);
    const suppliers = [115, 120, 125, 118, 130, 125, 132, 122, 135, 128, 140, 132, 145].map(value => value * 1000);
    const weeks = base.map((collections, index) => ({ collections, suppliers: suppliers[index], payroll: 42000, rent: index === 0 || index === 4 || index === 8 || index === 12 ? 18000 : 0, debt: index === 5 ? 160000 : 0, tax: index === 9 ? 70000 : 0, capex: index === 2 ? 30000 : 0, other: 15000 }));
    hydrate({ companyName: 'شركة نموذجية', email: '', openingCash: 480000, minimumBuffer: 220000, weeks }); saveDraft();
  }
  function loadPilotCase(key) {
    const pilot = pilotCases[key];
    if (!pilot) return;
    activePilot = key;
    const weeks = pilot.collections.map((collections, index) => ({
      collections: collections * 1000000,
      suppliers: pilot.suppliers[index] * 1000000,
      payroll: pilot.payroll,
      rent: pilot.rent,
      debt: index === pilot.debtWeek ? pilot.debt : 0,
      tax: index === pilot.taxWeek ? pilot.tax : 0,
      capex: index === pilot.capexWeek ? pilot.capex : 0,
      other: pilot.other
    }));
    hydrate({ companyName: pilot.name, email: '', openingCash: pilot.openingCash, minimumBuffer: pilot.minimumBuffer, weeks });
    const status = document.querySelector('#pilot-status');
    status.textContent = `تم تحميل حالة ${key === 'elm' ? 'Elm' : key === 'jarir' ? 'Jarir' : 'Leejam'} التجريبية. لن تُرسل هذه المحاكاة إلى قاعدة بيانات العملاء.`;
    saveDraft();
    document.querySelector('#stress-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function riskText(result) {
    if (result.firstNegativeWeek) return `يصبح الرصيد سالبًا في الأسبوع ${result.firstNegativeWeek}`;
    if (result.firstStressWeek) return `ينخفض دون الحد الأدنى في الأسبوع ${result.firstStressWeek}`;
    return 'لا يتجاوز الحد الأدنى خلال 13 أسبوعًا';
  }
  function timingText(result) {
    const buffer = result.firstStressWeek ? `تجاوز الحد: أسبوع ${result.firstStressWeek}` : 'تجاوز الحد: لا يوجد';
    const negative = result.firstNegativeWeek ? `الرصيد السالب: أسبوع ${result.firstNegativeWeek}` : 'الرصيد السالب: لا يوجد';
    return `${buffer} · ${negative}`;
  }
  function renderCards(results) {
    const cards = Object.values(results).map(result => `<article class="scenario-card ${result.scenario}"><div><p>${result.label}</p><strong>${riskText(result)}</strong><small class="scenario-timing">${timingText(result)}</small></div><dl><div><dt>أدنى رصيد</dt><dd>${formatMoney(result.lowestCash)}</dd></div><div><dt>فجوة السيولة</dt><dd>${formatMoney(result.peakLiquidityGap)}</dd></div><div><dt>نافذة القرار</dt><dd>${result.decisionWindow} أسبوع</dd></div></dl></article>`).join('');
    document.querySelector('#scenario-cards').innerHTML = cards;
  }
  function liquidityStatus(value, buffer) {
    if (value < 0) return { label: 'رصيد سالب', className: 'negative' };
    if (value < buffer) return { label: 'دون الحد', className: 'below-buffer' };
    return { label: 'ضمن الحد', className: 'safe' };
  }
  function shortMoney(value) {
    const absolute = Math.abs(value || 0); const sign = value < 0 ? '-' : '';
    if (absolute >= 1000000) return `${sign}${(absolute / 1000000).toFixed(1)}m`;
    return `${sign}${Math.round(absolute / 1000)}k`;
  }
  function decisionSignal(results) {
    const { base, stress, severe } = results;
    if (base.firstNegativeWeek) return { label: `خطر حرج: الأساسي سالب في أسبوع ${base.firstNegativeWeek}`, className: 'signal-critical' };
    if (severe.firstNegativeWeek) return { label: `خطر حرج: الشديد سالب في أسبوع ${severe.firstNegativeWeek}`, className: 'signal-critical' };
    if (stress.firstNegativeWeek || severe.firstStressWeek) return { label: `ضغط يتطلب قرارًا قبل أسبوع ${severe.firstStressWeek || stress.firstNegativeWeek}`, className: 'signal-high' };
    if (stress.firstStressWeek) return { label: `متابعة: الضغط دون الحد في أسبوع ${stress.firstStressWeek}`, className: 'signal-watch' };
    return { label: 'ضمن الحد الأدنى في السيناريوهات الثلاثة', className: 'signal-watch' };
  }
  function renderLiquidityPath(results) {
    const buffer = results.base.buffer;
    const openingCash = results.base.weeks[0]?.openingCash || 0;
    const signal = decisionSignal(results);
    const severe = results.severe;
    document.querySelector('#chart-readout').innerHTML = `<article><span>النقد الافتتاحي</span><strong>${formatMoney(openingCash)}</strong></article><article><span>الحد الأدنى النقدي</span><strong>${formatMoney(buffer)}</strong></article><article><span>أول تجاوز للحد — الشديد</span><strong>${severe.firstStressWeek ? `أسبوع ${severe.firstStressWeek}` : 'لا يوجد'}</strong></article><article class="${signal.className}"><span>مؤشر القرار المباشر</span><strong>${signal.label}</strong></article>`;
    const rows = Array.from({ length: 14 }, (_, index) => {
      const week = index === 0 ? 'البداية' : `الأسبوع ${index}`;
      const values = ['base', 'stress', 'severe'].map(name => index === 0 ? openingCash : results[name].weeks[index - 1].closingCash);
      const status = liquidityStatus(values[2], buffer);
      return `<tr><th scope="row">${week}</th>${values.map(value => `<td class="${liquidityStatus(value, buffer).className}">${formatMoney(value)}</td>`).join('')}<td class="status ${status.className}">${status.label}</td></tr>`;
    }).join('');
    document.querySelector('#liquidity-path-rows').innerHTML = rows;
  }
  function drawChart(results) {
    const points = result => [{ week: 0, closingCash: result.weeks[0]?.openingCash || 0 }, ...result.weeks.map((week, index) => ({ week: index + 1, closingCash: week.closingCash }))];
    const allPoints = Object.values(results).flatMap(points).map(point => point.closingCash);
    const buffer = results.base.buffer;
    const min = Math.min(0, buffer, ...allPoints); const max = Math.max(buffer, ...allPoints, 1); const range = max - min || 1;
    const width = 900, height = 320, left = 62, right = 24, top = 24, bottom = 42;
    const x = week => left + (week / 13) * (width - left - right); const y = value => top + ((max - value) / range) * (height - top - bottom);
    const line = result => points(result).map((point, index) => `${index ? 'L' : 'M'} ${x(point.week).toFixed(1)} ${y(point.closingCash).toFixed(1)}`).join(' ');
    const gridValues = [max, max - range / 3, max - (range * 2) / 3, min].filter((value, index, values) => values.findIndex(item => Math.abs(item - value) < 1) === index);
    const grid = gridValues.map(value => `<g><line x1="${left}" x2="${width - right}" y1="${y(value)}" y2="${y(value)}" /><text x="${left - 9}" y="${y(value) + 4}" text-anchor="end">${shortMoney(value)}</text></g>`).join('');
    const marker = (result, scenario, label) => {
      if (!result.firstNegativeWeek) return '';
      const point = result.weeks[result.firstNegativeWeek - 1];
      return `<g class="risk-marker ${scenario}"><circle cx="${x(result.firstNegativeWeek)}" cy="${y(point.closingCash)}" r="5"/><text x="${x(result.firstNegativeWeek)}" y="${Math.max(top + 12, y(point.closingCash) - 10)}" text-anchor="middle">${label} ${result.firstNegativeWeek}</text></g>`;
    };
    document.querySelector('#cash-chart').innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="presentation"><g class="grid">${grid}</g><line class="zero-line" x1="${left}" x2="${width - right}" y1="${y(0)}" y2="${y(0)}" /><text class="zero-label" x="${width - right}" y="${y(0) - 6}" text-anchor="end">صفر</text><line class="buffer-line" x1="${left}" x2="${width - right}" y1="${y(buffer)}" y2="${y(buffer)}" />${Array.from({ length: 14 }, (_, week) => `<text class="axis-label" x="${x(week)}" y="${height - 13}" text-anchor="middle">${week === 0 ? 'بداية' : week}</text>`).join('')}<path class="line base" d="${line(results.base)}"/><path class="line stress" d="${line(results.stress)}"/><path class="line severe" d="${line(results.severe)}"/>${marker(results.stress, 'stress', 'سالب')}${marker(results.severe, 'severe', 'سالب')}</svg><div class="chart-key"><span class="base">الأساسي</span><span class="stress">الضغط</span><span class="severe">الضغط الشديد</span><span class="buffer">الحد الأدنى النقدي</span><span class="zero">خط الصفر</span></div>`;
    document.querySelector('#buffer-label').textContent = `الحد الأدنى النقدي: ${formatMoney(buffer)}`;
    renderLiquidityPath(results);
  }
  function renderActions(actions) { document.querySelector('#action-list').innerHTML = actions.map(action => `<li><span class="action-type ${action.type.toLowerCase()}">${action.type}</span><div><h3>${action.title}</h3><p>${action.detail}</p></div></li>`).join(''); }
  function renderBanner(results) {
    const severe = results.severe; const stress = results.stress;
    const company = document.querySelector('#company-name').value.trim();
    const level = severe.firstNegativeWeek ? 'خطر نقدي يتطلب قرارًا مبكرًا' : severe.firstStressWeek || stress.firstStressWeek ? 'ضغط محتمل يحتاج متابعة تنفيذية' : 'الخطة تصمد ضمن الحدود الحالية';
    const comparison = stress.firstNegativeWeek && severe.firstNegativeWeek ? ` السيناريو الشديد يصل إلى الرصيد السالب قبل سيناريو الضغط بـ${stress.firstNegativeWeek - severe.firstNegativeWeek} أسبوع.` : '';
    const sentence = severe.firstNegativeWeek ? `تحت الضغط الشديد ينخفض الرصيد دون الحد الأدنى في الأسبوع ${severe.firstStressWeek || severe.firstNegativeWeek}، ثم يصبح سالبًا في الأسبوع ${severe.firstNegativeWeek}. نافذة القرار المتاحة ${severe.decisionWindow} أسبوع.${comparison}` : severe.firstStressWeek ? `تحت الضغط الشديد ينخفض الرصيد دون الحد الأدنى في الأسبوع ${severe.firstStressWeek}.` : 'لا تظهر فجوة سيولة داخل 13 أسبوعًا وفق الأرقام المدخلة.';
    document.querySelector('#executive-banner').innerHTML = `<p>${company ? `قراءة ${company}` : 'قراءة تنفيذية'}</p><h3>${level}</h3><span>${sentence}</span>`;
  }
  form.addEventListener('input', () => { activePilot = null; saveDraft(); });
  document.querySelector('#load-demo').addEventListener('click', demo);
  document.querySelectorAll('[data-pilot]').forEach(button => button.addEventListener('click', () => loadPilotCase(button.dataset.pilot)));
  document.querySelector('#print-report').addEventListener('click', () => window.print());
  form.addEventListener('submit', event => {
    event.preventDefault(); const data = collect(); const validation = engine.validate(data); error.textContent = validation.errors[0] || '';
    if (!validation.valid) return;
    const results = engine.calculate(data); const actions = engine.deriveActions(data, results); const severe = results.severe; const anchor = new Date(); const windowWeeks = severe.decisionWindow; const decisionEndDate = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + windowWeeks * 7).toISOString().slice(0, 10); localStorage.setItem('cashshield-stress-context-v1', JSON.stringify({ companyName: data.companyName, email: data.email, firstStressWeek: severe.firstStressWeek, liquidityGap: severe.peakLiquidityGap, decisionWindow: windowWeeks, requiredFunding: severe.requiredFunding, decisionEndDate, savedAt: new Date().toISOString() })); renderBanner(results); renderCards(results); drawChart(results); renderActions(actions); report.hidden = false; report.scrollIntoView({ behavior: 'smooth', block: 'start' }); saveDraft(); if (!activePilot) void saveStressTest(data, results, actions);
  });
  hydrate(loadDraft());
})();
