(function () {
  const engine = window.CashShieldOperationalDependencyEngine;
  const $ = (selector) => document.querySelector(selector);
  const money = (value) => value === null || value === undefined
    ? 'غير متاح'
    : `${Math.round(value).toLocaleString('en-US')} ريال`;
  const type = $('#type');

  type.innerHTML = '<option value="">اختر النوع</option>'
    + Object.entries(engine.TYPES).map(([value, label]) => `<option value="${value}">${label}</option>`).join('');

  const special = {
    supplier: ['أيام تغطية المخزون', 'مهلة المورد'], technology: ['مزود السحابة', 'أقصى توقف مقبول'],
    software: ['النظام الحرج', 'قدرة استعادة البيانات'], team: ['الفريق أو الموظف الحرج', 'تركيز المعرفة'],
    customer: ['العقد أو العميل', 'مخاطر غرامات العقد'], facility: ['الموقع أو المنشأة', 'بديل الموقع'],
    logistics: ['مسار أو مزود لوجستي', 'بديل النقل'], data: ['البيانات أو النظام الحرج', 'قدرة استعادة البيانات'],
    payment: ['البنك أو بوابة الدفع', 'بوابة بديلة'], other: ['وصف الاعتماد', 'خطة بديلة']
  };

  function renderTypeFields() {
    const fields = special[type.value] || [];
    $('#type-fields').innerHTML = fields.map((label, index) => `
      <label>${label}<i>سياق خاص بهذا النوع</i><input id="special${index}" placeholder="اختياري"></label>`).join('');
  }
  type.addEventListener('change', renderTypeFields);

  function stressContext() {
    try { return JSON.parse(localStorage.getItem('cashshield-stress-context-v1') || '{}'); }
    catch (_) { return {}; }
  }

  const context = stressContext();
  const contextParts = [];
  if (context.companyName) contextParts.push(`الشركة: ${context.companyName}`);
  if (context.email) contextParts.push(`البريد: ${context.email}`);
  if (context.decisionWindow !== undefined) {
    contextParts.push(`نافذة الضغط: ${context.decisionWindow} أسبوع`);
    contextParts.push(`فجوة السيولة: ${money(context.liquidityGap || context.requiredFunding)}`);
  }
  $('#stress-context').textContent = contextParts.length
    ? `${contextParts.join(' · ')}. أضف أدناه تفاصيل الاعتماد التشغيلي الناقصة فقط.`
    : 'أدخل تفاصيل الاعتماد التشغيلي. ترتبط نافذة الضغط تلقائيًا عند توفر اختبار الضغط.';

  function input() {
    const values = ['type', 'name', 'critical', 'alternative', 'operationsShare', 'revenueAtRisk', 'cashAtRisk',
      'continuityDays', 'disruptionDays', 'alternativeDays', 'alternativeCost', 'switchingCost', 'additionalOutflow', 'recoveryDays']
      .map((key) => [key, $(`#${key}`).value.trim()]);
    values.push(['companyName', context.companyName || ''], ['email', context.email || ''], ['stressContext', context]);
    return Object.fromEntries(values);
  }

  $('#dependency-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = input();
    const validation = engine.validate(data);
    $('#form-error').textContent = validation.errors[0] || '';
    if (!validation.valid) return;

    const result = engine.assess(data);
    const metrics = result.metrics;
    $('#summary').innerHTML = `
      <article class="metric ${result.criticalWindow ? 'danger' : ''}"><p>نافذة القرار</p><strong>${metrics.decisionWindow} يوم</strong><small>${result.criticalWindow ? 'قد أغلقت أو شديدة الضيق' : 'قبل بدء التعطل'}</small></article>
      <article class="metric"><p>الإيراد المعرض للخطر</p><strong>${money(metrics.revenueAtRisk)}</strong><small>تقديري · معرض للتأخير</small></article>
      <article class="metric warning"><p>النقد المعرض للخطر</p><strong>${money(metrics.cashAtRisk)}</strong><small>ليس نقدًا مفقودًا حتمًا</small></article>
      <article class="metric"><p>الأثر على السيولة</p><strong>${money(metrics.liquidityImpact)}</strong><small>بعد الخيار المقترح</small></article>`;
    $('#recommendation').textContent = `${result.recommendation.type} — ${result.recommendation.title}`;
    $('#recommendation-copy').textContent = result.recommendation.detail;
    $('#gaps').innerHTML = result.gaps.length
      ? result.gaps.map((gap) => `<li>${gap}</li>`).join('')
      : '<li>البيانات الأساسية مكتملة للقراءة الأولية.</li>';
    $('#option-rows').innerHTML = result.options.map((option) => `<tr>
      <td>${option.label}${!option.withinWindow ? ' · لا يحمي قبل التعطل' : ''}</td><td>${money(option.cashCost)}</td>
      <td>${money(option.revenueProtected)}</td><td>${option.riskReduction}%</td><td>${option.timeToImplement} يوم</td>
      <td>${money(option.liquidityAfter)}</td><td>${option.reversibility}</td></tr>`).join('');
    $('#report').hidden = false;
    $('#report').scrollIntoView({ behavior: 'smooth' });
  });
}());
