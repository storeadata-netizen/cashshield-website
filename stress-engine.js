(function (root) {
  'use strict';

  const SCENARIOS = {
    base: { key: 'base', label: 'الأساسي', collections: 1, suppliers: 1, payroll: 1, rent: 1, debt: 1, tax: 1, capex: 1, other: 1 },
    stress: { key: 'stress', label: 'الضغط', collections: 0.85, suppliers: 1.08, payroll: 1, rent: 1, debt: 1, tax: 1, capex: 1, other: 1.05 },
    severe: { key: 'severe', label: 'الضغط الشديد', collections: 0.70, suppliers: 1.15, payroll: 1.03, rent: 1, debt: 1, tax: 1.03, capex: 1, other: 1.10 }
  };

  function number(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }

  function calculateScenario(input, scenarioKey) {
    const scenario = SCENARIOS[scenarioKey];
    if (!scenario) throw new Error('Unknown scenario');
    const buffer = number(input.minimumBuffer);
    let cash = number(input.openingCash);
    let lowestCash = cash;
    let firstStressWeek = null;
    let firstNegativeWeek = null;
    const weeks = (input.weeks || []).map((week, index) => {
      const collections = number(week.collections) * scenario.collections;
      const suppliers = number(week.suppliers) * scenario.suppliers;
      const payroll = number(week.payroll) * scenario.payroll;
      const rent = number(week.rent) * scenario.rent;
      const debt = number(week.debt) * scenario.debt;
      const tax = number(week.tax) * scenario.tax;
      const capex = number(week.capex) * scenario.capex;
      const other = number(week.other) * scenario.other;
      const outflows = suppliers + payroll + rent + debt + tax + capex + other;
      const openingCash = cash;
      cash = openingCash + collections - outflows;
      lowestCash = Math.min(lowestCash, cash);
      if (firstStressWeek === null && cash < buffer) firstStressWeek = index + 1;
      if (firstNegativeWeek === null && cash < 0) firstNegativeWeek = index + 1;
      return { week: index + 1, openingCash, collections, suppliers, payroll, rent, debt, tax, capex, other, outflows, closingCash: cash };
    });
    const firstRiskWeek = firstStressWeek || firstNegativeWeek;
    return {
      scenario: scenarioKey,
      label: scenario.label,
      weeks,
      closingCash: cash,
      lowestCash,
      firstStressWeek,
      firstNegativeWeek,
      peakLiquidityGap: Math.max(0, buffer - lowestCash),
      requiredFunding: Math.max(0, buffer - lowestCash),
      decisionWindow: firstRiskWeek ? Math.max(0, firstRiskWeek - 1) : weeks.length,
      reachesHorizon: firstNegativeWeek === null,
      buffer,
      assumptions: {
        collections: scenario.collections,
        suppliers: scenario.suppliers,
        other: scenario.other
      }
    };
  }

  function calculate(input) {
    return {
      base: calculateScenario(input, 'base'),
      stress: calculateScenario(input, 'stress'),
      severe: calculateScenario(input, 'severe')
    };
  }

  function deriveActions(input, results) {
    const stress = results.stress;
    const severe = results.severe;
    const base = results.base;
    const totals = (input.weeks || []).reduce((accumulator, week) => {
      Object.keys(accumulator).forEach(key => { accumulator[key] += number(week[key]); });
      return accumulator;
    }, { collections: 0, suppliers: 0, payroll: 0, rent: 0, debt: 0, tax: 0, capex: 0, other: 0 });
    const actions = [];
    const risk = severe.firstNegativeWeek || severe.firstStressWeek || stress.firstStressWeek;

    if (risk && totals.collections > 0) actions.push({
      type: 'ACT', priority: 1, title: 'ثبّت خطة التحصيل قبل أسبوع الضغط',
      detail: `تحت الضغط الشديد تظهر أول إشارة عند الأسبوع ${risk}. رتّب التحصيل المتوقع حسب العميل والقيمة وتاريخ التحصيل، ولا تعامل التوقع غير المؤكد كنقد متاح.`
    });
    if (risk && totals.suppliers + totals.other > 0) actions.push({
      type: 'REVIEW', priority: 2, title: 'راجع ترتيب المدفوعات القابلة لإعادة الجدولة',
      detail: 'افصل الالتزامات التعاقدية والضرورية عن المدفوعات القابلة للتأجيل، ثم اختبر أثر كل تأجيل قبل اعتماده.'
    });
    if ((stress.firstNegativeWeek || severe.firstNegativeWeek) && totals.debt > 0) actions.push({
      type: 'MODEL', priority: 3, title: 'نمذج استحقاقات الدين قبل نافذة القرار',
      detail: 'اختبر خيارات إعادة الجدولة أو التمويل أو تقسيط الاستحقاق على التدفق الأسبوعي، ولا تقارنها بالرصيد الحالي فقط.'
    });
    if (severe.requiredFunding > 0) actions.push({
      type: 'MODEL', priority: 4, title: 'اختبر فجوة السيولة مقابل الحد الأدنى النقدي',
      detail: `الفجوة في سيناريو الضغط الشديد تبلغ ${Math.round(severe.requiredFunding).toLocaleString('en-US')} ريال للحفاظ على الحد الأدنى الذي حددته.`
    });
    if (!risk) actions.push({
      type: 'ACT', priority: 1, title: 'ثبّت خطة المتابعة الأسبوعية',
      detail: 'لا يظهر ضغط داخل أفق 13 أسبوعًا وفق المدخلات الحالية. راجع الفعلي مقابل الخطة أسبوعيًا وحدّث التواريخ والمبالغ عند تغيرها.'
    });
    return actions.slice(0, 3);
  }

  function validate(input) {
    const errors = [];
    if (!Array.isArray(input.weeks) || input.weeks.length !== 13) errors.push('يلزم إدخال 13 أسبوعًا كاملة.');
    ['openingCash', 'minimumBuffer'].forEach(key => {
      if (input[key] === '' || input[key] === null || input[key] === undefined || !Number.isFinite(Number(input[key])) || Number(input[key]) < 0) errors.push('تحقق من النقد الافتتاحي والحد الأدنى النقدي.');
    });
    (input.weeks || []).forEach((week, index) => {
      ['collections', 'suppliers', 'payroll', 'rent', 'debt', 'tax', 'capex', 'other'].forEach(key => {
        if (week[key] === '' || week[key] === null || week[key] === undefined || !Number.isFinite(Number(week[key])) || Number(week[key]) < 0) errors.push(`تحقق من قيمة الأسبوع ${index + 1}.`);
      });
    });
    return { valid: errors.length === 0, errors: [...new Set(errors)] };
  }

  const api = { SCENARIOS, calculate, calculateScenario, deriveActions, validate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CashShieldStressEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
