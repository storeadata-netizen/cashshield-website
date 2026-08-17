const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwy7pUSzc1jaFzhn2JcehPwuAlgeAx_HoPkRLSBYCT4VSJOuPnbe6TRoSBnH1jKxxvb/exec';
const ASSESSMENT_VERSION = 'cashshield';
const RULES_VERSION = '1.1';

const OPERATING_RANGES = [['lt_500','أقل من 500 ألف',250000],['500_2000','500 ألف–2 مليون',1250000],['2000_10000','2–10 ملايين',6000000],['10000_50000','10–50 مليون',30000000],['50000_plus','أكثر من 50 مليون',75000000]];
const EXPOSURE_RANGES = [['lt_1000','أقل من مليون',500000],['1000_5000','1–5 ملايين',3000000],['5000_20000','5–20 مليون',12500000],['20000_100000','20–100 مليون',60000000],['100000_plus','أكثر من 100 مليون',150000000]];
const BALANCE_RANGES = [['lt_2000','أقل من 2 مليون',1000000],['2000_10000','2–10 ملايين',6000000],['10000_50000','10–50 مليون',30000000],['50000_200000','50–200 مليون',125000000],['200000_plus','أكثر من 200 مليون',300000000]];
const MONEY_RANGES = {
  cash_available: OPERATING_RANGES, monthly_required_outflow: OPERATING_RANGES, monthly_cash_collections: OPERATING_RANGES,
  ar_total: EXPOSURE_RANGES, ar_overdue: EXPOSURE_RANGES, payables_30d: EXPOSURE_RANGES, unusual_payment_amount: EXPOSURE_RANGES, unused_facilities: EXPOSURE_RANGES, debt_largest_payment: EXPOSURE_RANGES, slow_inventory: EXPOSURE_RANGES,
  debt_due_12m: BALANCE_RANGES, inventory_total: BALANCE_RANGES
};

const groups = [
  { title: 'بيانات التواصل ووضع النقد', ids: ['profile', 'cash', 'outflow', 'collections'] },
  { title: 'العملاء والتحصيل', ids: ['receivables', 'payables'] },
  { title: 'الالتزامات والتمويل', ids: ['payment', 'facilities', 'debt'] },
  { title: 'العملاء والموردون', ids: ['customer', 'customerStress', 'supplier', 'supplierShare'] },
  { title: 'المخزون ومرونة التكلفة', ids: ['inventory', 'costFlex'] },
  { title: 'الاستعداد والضغط', ids: ['forecast', 'stress', 'concern'] }
];

const answers = {};
let activeGroup = 0;
const money = new Intl.NumberFormat('ar-SA', { style: 'currency', currency: 'SAR', maximumFractionDigits: 0 });
const stage = document.querySelector('#question-stage');
const status = document.querySelector('#form-status');
const nextButton = document.querySelector('#next-button');
const backButton = document.querySelector('#back-button');

function questionMarkup(id) {
  const question = questionTemplates[id];
  return `<fieldset class="question-card" data-question="${id}"><legend>${question.title}<b>*</b></legend>${question.help ? `<p>${question.help}</p>` : ''}${question.body()}</fieldset>`;
}

function numberInput(id, label, placeholder = 'أدخل رقمًا آخر بالريال') {
  const ranges = MONEY_RANGES[id] || [];
  const rangeButtons = ranges.map(([key, text, estimate]) => `<button type="button" class="money-range" data-range-field="${id}" data-range-key="${key}" data-range-estimate="${estimate}">${text}</button>`).join('');
  return `<div class="money-control" data-money-control="${id}"><span class="money-label">${label}</span><div class="money-range-grid">${rangeButtons}</div><label class="number-input money-custom"><span>أو أدخل الرقم الفعلي</span><input type="number" min="0" step="1" inputmode="decimal" data-custom-number="${id}" placeholder="${placeholder}" /><em>ريال سعودي</em></label><small class="money-hint">اختيار نطاق يستخدم قيمة تقديرية في التقرير؛ اكتب رقمك الفعلي إذا كان متاحًا.</small></div>`;
}
function unknownChoice(id, label = 'لا أعرف هذه المعلومة') { return `<label class="unknown-check"><input type="checkbox" data-unknown="${id}" /> ${label}</label>`; }
function radio(id, options) { return `<div class="options">${options.map(([value, label]) => `<label class="answer-option"><input type="radio" name="${id}" value="${value}" /><span>${label}</span></label>`).join('')}</div>`; }
function multiChoice(id, options) { return `<div class="options multi-options">${options.map(([value, label]) => `<label class="answer-option"><input type="checkbox" data-multi="${id}" value="${value}" /><span>${label}</span></label>`).join('')}</div>`; }

const questionTemplates = {
  profile: { title: 'كيف نتواصل معك؟', help: 'البريد الإلكتروني مطلوب لحفظ النتيجة، ولا يتم التواصل معك إلا إذا طلبت مراجعة.', body: () => `<div class="profile-fields"><label class="number-input"><span>اسم الشركة <i>اختياري</i></span><input type="text" data-field="company_name" autocomplete="organization" placeholder="اسم الشركة" /></label><label class="number-input"><span>البريد الإلكتروني</span><input type="email" data-field="email" autocomplete="email" required placeholder="name@company.com" value="${window.CashShieldAuth?.email() || ''}" readonly /></label></div>` },
  cash: { title: '1 — كم يبلغ النقد المتاح لشركتك حاليًا؟', help: 'يشمل الحسابات البنكية والصندوق القابل للاستخدام الآن، ولا يشمل الذمم أو تسهيلات لم تُسحب.', body: () => `${numberInput('cash_available', 'النقد المتاح')} ${unknownChoice('cash_available')}` },
  outflow: { title: '2 — كم متوسط المدفوعات النقدية الشهرية الضرورية لاستمرار النشاط؟', help: 'مثل الرواتب والإيجارات والموردين الضروريين والأقساط والمصروفات التي لا يمكن إيقافها دون التأثير على النشاط الأساسي.', body: () => `${numberInput('monthly_required_outflow', 'المدفوعات الضرورية شهريًا')} ${unknownChoice('monthly_required_outflow')}` },
  collections: { title: '3 — كم متوسط التحصيل النقدي الفعلي شهريًا خلال آخر 3 أشهر؟', help: 'المبالغ التي دخلت فعليًا من العملاء، وليس قيمة المبيعات أو الفواتير الصادرة.', body: () => `${numberInput('monthly_cash_collections', 'التحصيل النقدي الشهري')} ${unknownChoice('monthly_cash_collections')}` },
  receivables: { title: '4 — ما قيمة الذمم المدينة والمتأخر منها؟', help: 'الذمم هي الفواتير الصادرة ولم تُحصّل. المتأخر هو الجزء الذي تجاوز تاريخ استحقاقه.', body: () => `<div class="input-pair">${numberInput('ar_total', 'إجمالي الذمم المدينة')}${numberInput('ar_overdue', 'الذمم المتأخرة')}</div>${unknownChoice('receivables')}` },
  payables: { title: '5 — كم يجب دفعه للموردين خلال 30 يومًا؟', help: 'أدخل المدفوعات المستحقة فعليًا للموردين ومقدمي الخدمات خلال الشهر القادم.', body: () => `${numberInput('payables_30d', 'المدفوعات المستحقة خلال 30 يومًا')} ${unknownChoice('payables_30d')}` },
  payment: { title: '6 — هل توجد دفعة كبيرة أو غير اعتيادية خلال 90 يومًا؟', help: 'مثل قسط كبير أو ضريبة أو دفعة عقد أو شراء مخزون كبير أو CAPEX (إنفاق رأسمالي).', body: () => `${radio('unusual_payment_status', [['yes','نعم'],['no','لا'],['unknown','لا أعرف']])}<div class="conditional" data-when="unusual_payment_status:yes"><div class="input-pair">${numberInput('unusual_payment_amount', 'قيمة الدفعة')}<label class="number-input"><span>تاريخ الاستحقاق</span><input type="date" data-field="unusual_payment_due_date" /></label></div></div>` },
  facilities: { title: '7 — ما التسهيلات المؤكدة وغير المستخدمة المتاحة الآن؟', help: 'أدخل فقط التمويل أو التسهيلات التي يمكن سحبها فعليًا الآن، وليس تمويلًا متوقعًا.', body: () => `${radio('facilities_status', [['amount','توجد تسهيلات متاحة'],['none','لا توجد تسهيلات متاحة'],['na','لا ينطبق'],['unknown','لا أعرف']])}<div class="conditional" data-when="facilities_status:amount">${numberInput('unused_facilities', 'قيمة التسهيلات المتاحة')}</div>` },
  debt: { title: '8 — ما استحقاقات الدين خلال 12 شهرًا؟', help: 'يشمل أصل الدين والأقساط والالتزامات التمويلية المستحقة خلال الـ12 شهرًا القادمة.', body: () => `${radio('debt_status', [['known','لدي الأرقام'],['none','لا توجد استحقاقات'],['unknown','لا أعرف']])}<div class="conditional" data-when="debt_status:known"><div class="input-pair">${numberInput('debt_due_12m', 'إجمالي الاستحقاقات')} ${numberInput('debt_largest_payment', 'أكبر دفعة منفردة')}<label class="number-input"><span>تاريخ أكبر دفعة</span><input type="date" data-field="debt_largest_date" /></label></div></div>` },
  customer: { title: '9 — كم تمثل إيرادات أكبر عميل تقريبًا؟', help: 'استخدم نطاقًا تقريبيًا من إجمالي إيرادات الشركة.', body: () => radio('largest_customer_share', [['lt10','أقل من 10%'],['10_20','10% إلى أقل من 20%'],['20_30','20% إلى أقل من 30%'],['30_40','30% إلى 40%'],['gt40','أكثر من 40%'],['unknown','لا أعرف']]) },
  customerStress: { title: '10 — ماذا يحدث إذا توقف أكبر عميل عن الدفع لمدة 60 يومًا؟', body: () => radio('customer_delay_impact', [['normal','نستطيع الاستمرار طبيعيًا دون تمويل إضافي'],['reduce','نستطيع الاستمرار لكن نحتاج خفض بعض المصروفات'],['reserve','سنستخدم الاحتياطي النقدي أو التسهيلات'],['funding','سنحتاج إلى تمويل إضافي'],['hard','قد نواجه صعوبة في دفع التزامات أساسية'],['unknown','لا أعرف']]) },
  supplier: { title: '11 — هل يوجد مورد حرج قد يوقفه تعطيل منتج أو خدمة أساسية؟', help: 'إذا كان يوجد مورد حرج، حدد مدة استمرار الشركة قبل أن يتأثر النشاط الأساسي.', body: () => `${radio('supplier_dependency', [['no_alternative','نعم، ولا يوجد بديل جاهز'],['has_alternative','نعم، لكن يوجد بديل'],['multiple_alternatives','لا، لدينا أكثر من بديل'],['na','لا ينطبق على نشاطنا'],['unknown','لا أعرف']])}<div class="conditional" data-when="supplier_dependency:no_alternative,has_alternative">${radio('supplier_days', [['lt7','أقل من 7 أيام'],['7_14','7–14 يومًا'],['15_30','15–30 يومًا'],['31_60','31–60 يومًا'],['gt60','أكثر من 60 يومًا'],['unknown','لا أعرف']])}</div>` },
  supplierShare: { title: '12 — كم تمثل مشتريات أكبر مورد من المواد أو الخدمات الحرجة؟', body: () => radio('supplier_concentration', [['lt10','أقل من 10%'],['10_20','10–20%'],['21_30','21–30%'],['31_50','31–50%'],['gt50','أكثر من 50%'],['na','لا ينطبق'],['unknown','لا أعرف']]) },
  inventory: { title: '13 — ما قيمة المخزون، وكم لم يتحرك منذ 90 يومًا؟', help: 'إذا كان نشاطك لا يعتمد على المخزون، اختر «لا ينطبق». لا يفترض التقرير أن المخزون الراكد يتحول فورًا إلى نقد.', body: () => `${radio('inventory_status', [['applicable','ينطبق على نشاطنا'],['na','لا ينطبق'],['unknown','لا أعرف']])}<div class="conditional" data-when="inventory_status:applicable"><div class="input-pair">${numberInput('inventory_total', 'إجمالي قيمة المخزون')}${numberInput('slow_inventory', 'المخزون غير المتحرك 90+ يومًا')}</div></div>` },
  costFlex: { title: '14 — ما نسبة المصروفات التي تستطيع خفضها خلال 30 يومًا دون تعطيل النشاط؟', body: () => radio('cost_flexibility', [['lt5','أقل من 5%'],['5_10','5–10%'],['11_20','11–20%'],['gt20','أكثر من 20%'],['unknown','لا أعرف']]) },
  forecast: { title: '15 — هل تعرف رصيد النقد المتوقع لكل أسبوع من الأسابيع الـ13 القادمة؟', body: () => radio('cash_forecast', [['weekly','نعم، توقع محدث أسبوعيًا'],['irregular','يوجد توقع لكنه غير محدث أسبوعيًا'],['budget','لدينا ميزانية شهرية فقط'],['none','لا يوجد توقع'],['unknown','لا أعرف']]) },
  stress: { title: '16 — ماذا يحدث إذا انخفض التحصيل أو الإيرادات النقدية 20% لمدة 3 أشهر؟', body: () => radio('stress_response', [['normal','نستطيع الاستمرار طبيعيًا'],['reduce','نستطيع الاستمرار مع خفض بعض المصروفات'],['reserve','سنستخدم الاحتياطي أو التسهيلات'],['funding','سنحتاج تمويلًا إضافيًا'],['hard','قد نواجه صعوبة في التزامات أساسية'],['unknown','لا أعرف']]) },
  concern: { title: '17 — ما أهم المخاطر التي تقلقك خلال الـ90 يومًا القادمة؟', help: 'اختر خطرًا واحدًا إلى ثلاثة مخاطر، ثم أضف الحدث الأخير إن كان مهمًا للسياق.', body: () => `${multiChoice('management_concern', [['liquidity','السيولة والتدفقات النقدية'],['debt','الديون والاستحقاقات'],['collections','التحصيل والذمم'],['customers','تركيز العملاء'],['suppliers','الموردون والتشغيل'],['inventory','المخزون'],['other','أخرى']])}<label class="number-input"><span>حدث أو تغيير حديث له أثر مالي <i>اختياري</i></span><input type="text" data-field="recent_financial_event" maxlength="240" placeholder="مثل فقدان عميل أو تأخر تحصيل أو ارتفاع تكلفة" /></label><div class="review-choice"><p>هل ترغب في مراجعة مختصرة للنتيجة؟</p>${radio('review_interest', [['yes','نعم، أرغب في التواصل معي'],['no','لا، أكتفي بالتقرير الأولي']])}</div>` }
};

function renderGroup() {
  const group = groups[activeGroup];
  stage.innerHTML = `<section class="question-group"><div class="group-heading"><span>${String(activeGroup + 1).padStart(2, '0')}</span><div><p>الجزء ${activeGroup + 1}</p><h2>${group.title}</h2></div></div>${group.ids.map(questionMarkup).join('')}</section>`;
  restoreGroupValues(); bindConditionals(); bindMoneyRanges(); bindMultiChoices();
  document.querySelector('#progress-fill').style.width = `${((activeGroup + 1) / groups.length) * 100}%`;
  document.querySelector('#progress-label').textContent = `الخطوة ${activeGroup + 1} من ${groups.length}`;
  backButton.hidden = activeGroup === 0;
  nextButton.innerHTML = activeGroup === groups.length - 1 ? 'إظهار التقرير <span>←</span>' : 'التالي <span>←</span>';
  status.textContent = '';
}
function bindConditionals() { stage.querySelectorAll('input[type="radio"]').forEach(input => input.addEventListener('change', toggleConditionals)); toggleConditionals(); }
function toggleConditionals() { stage.querySelectorAll('.conditional').forEach(block => { const [name, values] = block.dataset.when.split(':'); const selected = stage.querySelector(`input[name="${name}"]:checked`)?.value; block.hidden = !values.split(',').includes(selected); }); }
function bindMoneyRanges() {
  stage.querySelectorAll('[data-range-field]').forEach(button => button.addEventListener('click', () => {
    const id = button.dataset.rangeField;
    answers[`range_${id}`] = button.dataset.rangeKey;
    answers[id] = button.dataset.rangeEstimate;
    const control = button.closest('[data-money-control]');
    control.querySelectorAll('.money-range').forEach(item => item.classList.toggle('selected', item === button));
    const input = control.querySelector('[data-custom-number]');
    if (input) input.value = '';
  }));
  stage.querySelectorAll('[data-custom-number]').forEach(input => input.addEventListener('input', () => {
    const id = input.dataset.customNumber;
    if (input.value !== '') { delete answers[`range_${id}`]; input.closest('[data-money-control]').querySelectorAll('.money-range').forEach(item => item.classList.remove('selected')); }
    else if (!answers[`range_${id}`]) delete answers[id];
  }));
}
function bindMultiChoices() {
  stage.querySelectorAll('[data-multi]').forEach(input => input.addEventListener('change', () => {
    const id = input.dataset.multi;
    const selected = stage.querySelectorAll(`[data-multi="${id}"]:checked`).length;
    stage.querySelectorAll(`[data-multi="${id}"]`).forEach(item => { item.disabled = !item.checked && selected >= 3; });
  }));
  stage.querySelectorAll('[data-multi]').forEach(input => input.dispatchEvent(new Event('change')));
}
function restoreGroupValues() {
  stage.querySelectorAll('[data-field]').forEach(input => { if (answers[input.dataset.field] !== undefined) input.value = answers[input.dataset.field]; });
  stage.querySelectorAll('[data-custom-number]').forEach(input => { const id = input.dataset.customNumber; if (!answers[`range_${id}`] && answers[id] !== undefined) input.value = answers[id]; });
  stage.querySelectorAll('[data-range-field]').forEach(button => { if (answers[`range_${button.dataset.rangeField}`] === button.dataset.rangeKey) button.classList.add('selected'); });
  stage.querySelectorAll('[data-unknown]').forEach(input => { input.checked = Boolean(answers[`unknown_${input.dataset.unknown}`]); });
  stage.querySelectorAll('[data-multi]').forEach(input => { input.checked = Array.isArray(answers[input.dataset.multi]) && answers[input.dataset.multi].includes(input.value); });
  stage.querySelectorAll('input[type="radio"]').forEach(input => { input.checked = answers[input.name] === input.value; });
}
function collectGroup() {
  stage.querySelectorAll('[data-field]').forEach(input => { answers[input.dataset.field] = input.value.trim(); });
  stage.querySelectorAll('[data-custom-number]').forEach(input => { const id = input.dataset.customNumber; if (input.value.trim() !== '') { answers[id] = input.value.trim(); delete answers[`range_${id}`]; } });
  stage.querySelectorAll('[data-unknown]').forEach(input => { answers[`unknown_${input.dataset.unknown}`] = input.checked; });
  stage.querySelectorAll('[data-multi]').forEach(input => { const id = input.dataset.multi; const values = [...stage.querySelectorAll(`[data-multi="${id}"]:checked`)].map(item => item.value); answers[id] = values; });
  stage.querySelectorAll('input[type="radio"]:checked').forEach(input => { answers[input.name] = input.value; });
  return validateGroup();
}
function showValidation(message, target) { status.textContent = message; target?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return false; }
function knownNumber(id, unknownId = id) { return !answers[`unknown_${unknownId}`] && answers[id] !== '' && Number.isFinite(Number(answers[id])) && Number(answers[id]) >= 0; }
function requireChoice(name, card) { return answers[name] ? true : showValidation('يرجى اختيار إجابة قبل المتابعة.', card); }
function validateGroup() {
  const card = (id) => stage.querySelector(`[data-question="${id}"]`);
  if (activeGroup === 0) { const email = answers.email || ''; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showValidation('يرجى إدخال بريد إلكتروني صحيح.', card('profile')); for (const id of ['cash_available','monthly_required_outflow','monthly_cash_collections']) if (!knownNumber(id) && !answers[`unknown_${id}`]) return showValidation('أدخل المبلغ أو اختر «لا أعرف».', card(id === 'cash_available' ? 'cash' : id === 'monthly_required_outflow' ? 'outflow' : 'collections')); }
  if (activeGroup === 1) { if (!(answers.unknown_receivables || (knownNumber('ar_total','receivables') && knownNumber('ar_overdue','receivables')))) return showValidation('أدخل قيم الذمم أو اختر «لا أعرف».', card('receivables')); if (knownNumber('ar_total','receivables') && knownNumber('ar_overdue','receivables') && Number(answers.ar_overdue) > Number(answers.ar_total)) return showValidation('لا يمكن أن تتجاوز الذمم المتأخرة إجمالي الذمم.', card('receivables')); if (!knownNumber('payables_30d') && !answers.unknown_payables_30d) return showValidation('أدخل المبلغ أو اختر «لا أعرف».', card('payables')); }
  if (activeGroup === 2) { if (!requireChoice('unusual_payment_status', card('payment'))) return false; if (answers.unusual_payment_status === 'yes' && !(knownNumber('unusual_payment_amount') && answers.unusual_payment_due_date)) return showValidation('أدخل قيمة الدفعة وتاريخ استحقاقها.', card('payment')); if (answers.unusual_payment_status === 'yes' && paymentDateDays(answers.unusual_payment_due_date) !== null && (paymentDateDays(answers.unusual_payment_due_date) < 0 || paymentDateDays(answers.unusual_payment_due_date) > 90)) return showValidation('يجب أن يكون تاريخ الدفعة خلال الـ90 يومًا القادمة.', card('payment')); if (!requireChoice('facilities_status', card('facilities'))) return false; if (answers.facilities_status === 'amount' && !knownNumber('unused_facilities')) return showValidation('أدخل قيمة التسهيلات المتاحة.', card('facilities')); if (!requireChoice('debt_status', card('debt'))) return false; if (answers.debt_status === 'known' && !(knownNumber('debt_due_12m') && knownNumber('debt_largest_payment') && answers.debt_largest_date)) return showValidation('أدخل إجمالي الدين وأكبر دفعة وتاريخها.', card('debt')); if (answers.debt_status === 'known' && Number(answers.debt_largest_payment) > Number(answers.debt_due_12m)) return showValidation('لا يمكن أن تتجاوز أكبر دفعة إجمالي استحقاقات الدين.', card('debt')); if (answers.debt_status === 'known' && paymentDateDays(answers.debt_largest_date) !== null && (paymentDateDays(answers.debt_largest_date) < 0 || paymentDateDays(answers.debt_largest_date) > 366)) return showValidation('يجب أن يكون تاريخ أكبر دفعة خلال 12 شهرًا القادمة.', card('debt')); }
  if (activeGroup === 3) { for (const [name, id] of [['largest_customer_share','customer'],['customer_delay_impact','customerStress'],['supplier_dependency','supplier'],['supplier_concentration','supplierShare']]) if (!requireChoice(name, card(id))) return false; if (['no_alternative','has_alternative'].includes(answers.supplier_dependency) && !requireChoice('supplier_days', card('supplier'))) return false; }
  if (activeGroup === 4) { if (!requireChoice('inventory_status', card('inventory'))) return false; if (answers.inventory_status === 'applicable' && !(knownNumber('inventory_total') && knownNumber('slow_inventory'))) return showValidation('أدخل قيم المخزون أو عدّل حالة السؤال.', card('inventory')); if (answers.inventory_status === 'applicable' && Number(answers.slow_inventory) > Number(answers.inventory_total)) return showValidation('خطأ في البيانات: المخزون غير المتحرك جزء من إجمالي المخزون، لذلك لا يمكن أن يتجاوزه. عدّل الرقم ليكون مساويًا أو أقل من إجمالي قيمة المخزون.', card('inventory')); if (!requireChoice('cost_flexibility', card('costFlex'))) return false; }
  if (activeGroup === 5) { for (const [name,id] of [['cash_forecast','forecast'],['stress_response','stress'],['review_interest','concern']]) if (!requireChoice(name, card(id))) return false; const concerns = answers.management_concern || []; if (!concerns.length || concerns.length > 3) return showValidation('اختر خطرًا واحدًا إلى ثلاثة مخاطر.', card('concern')); }
  return true;
}

function number(id) { return knownNumber(id, id === 'ar_total' || id === 'ar_overdue' ? 'receivables' : id) ? Number(answers[id]) : null; }
function paymentDateDays(value) { if (!value) return null; const date = new Date(`${value}T00:00:00`); if (Number.isNaN(date.getTime())) return null; const today = new Date(); today.setHours(0, 0, 0, 0); return Math.round((date - today) / 86400000); }
function pctBucket(value) { return ({ lt10: 5, '10_20': 15, '20_30': 25, '30_40': 35, gt40: 45, '21_30': 25, '31_50': 40, gt50: 55 })[value] ?? null; }
function scoreMap(value, map) { return map[value] ?? 0; }
function severityRank(status) { return ({ حرج: 4, مرتفع: 3, متوسط: 2, منخفض: 1 })[status] || 1; }
function promoteStatus(status) { return ({ منخفض:'متوسط', متوسط:'مرتفع', مرتفع:'حرج', حرج:'حرج' })[status] || status; }
function demoteStatus(status) { return ({ حرج:'مرتفع', مرتفع:'متوسط', متوسط:'منخفض', منخفض:'منخفض' })[status] || status; }
const RISK_ESTIMATE_FIELDS = {
  RISK_LIQUIDITY_CRITICAL:['cash_available','monthly_required_outflow','monthly_cash_collections'], RISK_LIQUIDITY_HIGH:['cash_available','monthly_required_outflow','monthly_cash_collections'],
  RISK_PAYABLES_30D:['payables_30d','cash_available','unused_facilities','monthly_required_outflow','monthly_cash_collections'], RISK_AR_CRITICAL:['ar_total','ar_overdue','monthly_required_outflow','monthly_cash_collections'], RISK_AR_HIGH:['ar_total','ar_overdue'],
  RISK_PAYMENT_SHOCK:['unusual_payment_amount','cash_available','unused_facilities'], RISK_DEBT_NEAR:['debt_largest_payment','cash_available','unused_facilities'], RISK_DEBT_12M:['debt_due_12m','monthly_cash_collections'],
  RISK_INVENTORY:['inventory_total','slow_inventory'], RISK_PERCEPTION:['cash_available','monthly_required_outflow','monthly_cash_collections','ar_total','ar_overdue','unused_facilities']
};
function addRisk(list, risk) {
  const estimatedInputs = (RISK_ESTIMATE_FIELDS[risk.id] || []).filter(id => Boolean(answers[`range_${id}`]));
  if (estimatedInputs.length) {
    if (risk.status === 'حرج') risk.status = 'مرتفع';
    risk.estimatedInputs = estimatedInputs;
    risk.text += ' هذه الإشارة تعتمد جزئيًا على نطاق تقديري وتحتاج تأكيد الأرقام الفعلية.';
    risk.action = risk.action.replace(/^(ACT|MODEL) —/, 'REVIEW —');
  }
  const category = ({ operations:4, obligations:3, cash:2, long_term:1 })[risk.priorityCategory] || 1;
  const score = category * 10000 + severityRank(risk.status) * 1000 + risk.urgency * 100 + risk.cashExposure * 10 + risk.operationalImpact;
  list.push({ score, ...risk });
}
function paymentRiskStatus(ratio, days) { if (ratio === null || ratio < .20) return null; let status = ratio >= .70 ? 'حرج' : ratio >= .40 ? 'مرتفع' : 'متوسط'; if (days !== null && days <= 30) status = promoteStatus(status); else if (days !== null && days > 60) status = demoteStatus(status); return status; }

function calculateAssessment() {
  const cash = number('cash_available'), outflow = number('monthly_required_outflow'), collections = number('monthly_cash_collections');
  const arTotal = number('ar_total'), arOverdue = number('ar_overdue'), payables = number('payables_30d');
  const facilitiesKnown = answers.facilities_status === 'amount' ? number('unused_facilities') !== null : ['none','na'].includes(answers.facilities_status);
  const facilities = answers.facilities_status === 'amount' ? number('unused_facilities') : facilitiesKnown ? 0 : null;
  const paymentKnown = answers.unusual_payment_status === 'no' || (answers.unusual_payment_status === 'yes' && number('unusual_payment_amount') !== null && Boolean(answers.unusual_payment_due_date));
  const unusualPayment = answers.unusual_payment_status === 'yes' ? number('unusual_payment_amount') : 0;
  const paymentDays = answers.unusual_payment_status === 'yes' ? paymentDateDays(answers.unusual_payment_due_date) : null;
  const debtKnown = answers.debt_status === 'none' || (answers.debt_status === 'known' && number('debt_due_12m') !== null && number('debt_largest_payment') !== null && Boolean(answers.debt_largest_date));
  const debt = answers.debt_status === 'known' ? number('debt_due_12m') : answers.debt_status === 'none' ? 0 : null;
  const largestDebtPayment = answers.debt_status === 'known' ? number('debt_largest_payment') : 0;
  const debtDays = answers.debt_status === 'known' ? paymentDateDays(answers.debt_largest_date) : null;
  const inventoryApplies = answers.inventory_status === 'applicable';
  const inventoryApplicableForScoring = answers.inventory_status !== 'na';
  const inventory = inventoryApplies ? number('inventory_total') : null;
  const slowInventory = inventoryApplies ? number('slow_inventory') : null;
  const monthlyBalance = collections !== null && outflow !== null ? collections - outflow : null;
  const availableLiquidity = cash !== null && facilities !== null ? cash + facilities : null;
  const immediateCoverage = cash !== null && outflow && outflow > 0 ? cash / outflow : null;
  const overdueRatio = arTotal && arTotal > 0 && arOverdue !== null ? arOverdue / arTotal : null;
  const slowRatio = inventory && inventory > 0 && slowInventory !== null ? slowInventory / inventory : null;
  const stressPerceptionGap = ['normal','reduce'].includes(answers.stress_response) && ((monthlyBalance !== null && monthlyBalance < 0) || (immediateCoverage !== null && immediateCoverage < 1) || (overdueRatio !== null && overdueRatio > .40 && facilities === 0));

  const confidenceFields = [
    [true, cash !== null], [true, outflow !== null], [true, collections !== null], [true, arTotal !== null], [true, arOverdue !== null], [true, payables !== null],
    [answers.facilities_status !== 'na', facilitiesKnown], [true, paymentKnown], [true, debtKnown], [inventoryApplicableForScoring, inventory !== null && slowInventory !== null], [true, answers.cash_forecast !== 'unknown']
  ];
  const criticalApplicable = confidenceFields.filter(([applicable]) => applicable).length;
  const criticalKnown = confidenceFields.filter(([applicable, known]) => applicable && known).length;
  const confidenceRatio = criticalApplicable ? criticalKnown / criticalApplicable : 1;
  const confidence = criticalKnown === criticalApplicable ? 'مرتفع' : confidenceRatio >= .50 ? 'متوسط' : 'منخفض';

  const cashVisibility = [cash, outflow, collections].filter(value => value !== null).length * 5 + scoreMap(answers.cash_forecast, { weekly:15, irregular:10, budget:5, none:0, unknown:0 });
  const workingKnown = [arTotal, arOverdue, payables, ...(inventoryApplicableForScoring ? [inventory, slowInventory] : [])].filter(value => value !== null).length;
  const workingApplicable = inventoryApplicableForScoring ? 5 : 3;
  const workingVisibility = workingApplicable ? 20 * workingKnown / workingApplicable : 20;
  const fundingVisibility = (paymentKnown ? 5 : 0) + (facilitiesKnown ? 5 : 0) + (debtKnown ? 10 : 0);
  const supplierAware = answers.supplier_dependency !== 'unknown' && (!['no_alternative','has_alternative'].includes(answers.supplier_dependency) || answers.supplier_days !== 'unknown');
  const concentrationAwareness = (answers.largest_customer_share !== 'unknown' ? 5 : 0) + (supplierAware ? 5 : 0) + (answers.supplier_concentration !== 'unknown' ? 5 : 0);
  const stressPreparedness = (answers.cost_flexibility !== 'unknown' ? 5 : 0) + (answers.stress_response !== 'unknown' ? 5 : 0) + (answers.stress_response !== 'unknown' && !stressPerceptionGap ? 5 : 0);
  const preparedness = Math.round(Math.min(100, cashVisibility + workingVisibility + fundingVisibility + concentrationAwareness + stressPreparedness));

  const risks = [], strengths = [];
  if (monthlyBalance !== null && immediateCoverage !== null && monthlyBalance < 0 && immediateCoverage < 1) addRisk(risks, { id:'RISK_LIQUIDITY_CRITICAL', status:'حرج', urgency:4, cashExposure:4, operationalImpact:3, priorityCategory:'obligations', title:'Liquidity Pressure (ضغط السيولة)', text:'يوجد عجز نقدي شهري وتغطية نقدية فورية أقل من شهر.', action:'ACT — حدد التدفقات الخارجة والتحصيل المتوقع خلال 30 يومًا، وأجّل المدفوعات القابلة للتأجيل بعد مراجعة الالتزامات.' });
  else if (monthlyBalance !== null && immediateCoverage !== null && monthlyBalance < 0 && immediateCoverage < 2) addRisk(risks, { id:'RISK_LIQUIDITY_HIGH', status:'مرتفع', urgency:3, cashExposure:3, operationalImpact:2, priorityCategory:'obligations', title:'Liquidity Pressure (ضغط السيولة)', text:'يوجد عجز نقدي شهري مع تغطية نقدية فورية محدودة.', action:'MODEL — ابنِ توقع تدفق نقدي لـ13 أسبوعًا وحدد أول أسبوع ضغط.' });
  if (payables !== null && payables > 0 && availableLiquidity !== null) { const ratio = availableLiquidity > 0 ? payables / availableLiquidity : null; const status = availableLiquidity === 0 ? 'حرج' : ratio >= 1 && (monthlyBalance === null || monthlyBalance < 0 || immediateCoverage === null || immediateCoverage < 1) ? 'حرج' : ratio >= .70 ? 'مرتفع' : ratio >= .40 ? 'متوسط' : null; if (status) addRisk(risks, { id:'RISK_PAYABLES_30D', status, urgency:4, cashExposure:availableLiquidity === 0 ? 4 : Math.min(4, Math.ceil(ratio * 4)), operationalImpact:2, priorityCategory:'obligations', title:'30-Day Payment Pressure (ضغط مدفوعات 30 يومًا)', text:availableLiquidity === 0 ? 'توجد مدفوعات للموردين خلال 30 يومًا، بينما السيولة المتاحة الظاهرة تساوي صفرًا.' : `مدفوعات الموردين خلال 30 يومًا تمثل ${percent(ratio)} من السيولة المتاحة.`, action:'ACT — طابق جدول مدفوعات الموردين مع التحصيلات المؤكدة للأيام الـ30 القادمة، ثم تفاوض مبكرًا على أي فجوة متوقعة.' }); }
  if (overdueRatio !== null && overdueRatio > .40 && monthlyBalance !== null && monthlyBalance < 0) addRisk(risks, { id:'RISK_AR_CRITICAL', status:'حرج', urgency:4, cashExposure:4, operationalImpact:2, priorityCategory:'cash', title:'Collection Stress (ضغط التحصيل)', text:`${percent(overdueRatio)} من الذمم متأخر، مع عجز نقدي شهري.`, action:'ACT — رتّب أكبر 10 فواتير متأخرة بالقيمة والعمر وحدد تاريخ تحصيل مستهدف لكل فاتورة.' });
  else if (overdueRatio !== null && overdueRatio > .25) addRisk(risks, { id:'RISK_AR_HIGH', status:'مرتفع', urgency:3, cashExposure:3, operationalImpact:1, priorityCategory:'cash', title:'Collection Stress (ضغط التحصيل)', text:`${percent(overdueRatio)} من الذمم المسجلة متأخر.`, action:'ACT — راجع الذمم المتأخرة حسب القيمة والعمر، ولا تمدد ائتمانًا إضافيًا للحسابات عالية المخاطر قبل المراجعة.' });
  if (unusualPayment && availableLiquidity !== null && availableLiquidity > 0) { const ratio = unusualPayment / availableLiquidity; const status = paymentRiskStatus(ratio, paymentDays); if (status) addRisk(risks, { id:'RISK_PAYMENT_SHOCK', status, urgency:paymentDays !== null && paymentDays <= 30 ? 4 : paymentDays !== null && paymentDays <= 60 ? 3 : 2, cashExposure:Math.min(4, Math.ceil(ratio * 4)), operationalImpact:2, priorityCategory:'obligations', title:'Major Upcoming Payment (دفعة كبيرة قادمة)', text:`الدفعة القادمة تمثل ${percent(ratio)} من السيولة المتاحة${paymentDays !== null ? ` وتستحق خلال ${paymentDays} يومًا` : ''}.`, action:'MODEL — اختبر أثر الدفعة على السيولة للأسبوع الذي يحل فيه الاستحقاق، ثم راجع خيار التقسيط أو إعادة الجدولة إن كان ممكنًا.' }); }
  if (debt !== null && debt > 0) { const annualCollectionRatio = collections !== null && collections > 0 ? debt / (collections * 12) : null; const largestRatio = largestDebtPayment !== null && availableLiquidity !== null && availableLiquidity > 0 ? largestDebtPayment / availableLiquidity : null; const nearStatus = paymentRiskStatus(largestRatio, debtDays); if (nearStatus) addRisk(risks, { id:'RISK_DEBT_NEAR', status:nearStatus, urgency:debtDays !== null && debtDays <= 30 ? 4 : 2, cashExposure:largestRatio === null ? 1 : Math.min(4, Math.ceil(largestRatio * 4)), operationalImpact:1, priorityCategory:'obligations', title:'Debt Maturity Exposure (تعرض لاستحقاق دين)', text:`أكبر استحقاق دين${debtDays !== null ? ` خلال ${debtDays} يومًا` : ''} يحتاج إلى مطابقة مع السيولة والتحصيل المتوقع.`, action:'ACT — أدخل أكبر أقساط الدين وتواريخها في تقويم النقد، وراجع خيارات إعادة الجدولة أو التمويل قبل الاستحقاق.' }); else if (annualCollectionRatio !== null && annualCollectionRatio >= .50) addRisk(risks, { id:'RISK_DEBT_12M', status:'متوسط', urgency:1, cashExposure:2, operationalImpact:1, priorityCategory:'long_term', title:'Debt Servicing Load (عبء خدمة الدين)', text:`استحقاقات الدين خلال 12 شهرًا تمثل ${percent(annualCollectionRatio)} من التحصيل النقدي السنوي التقريبي.`, action:'REVIEW — راجع توزيع الأقساط على 12 شهرًا ولا تعتمد على مقارنة إجمالي الدين بالنقد المتاح اليوم فقط.' }); }
  const customerShare = pctBucket(answers.largest_customer_share);
  if (customerShare !== null && customerShare > 40 && ['funding','hard'].includes(answers.customer_delay_impact)) addRisk(risks, { id:'RISK_CUSTOMER_CRITICAL', status:'حرج', urgency:2, cashExposure:3, operationalImpact:2, priorityCategory:'cash', title:'Critical Customer Dependency (اعتماد حرج على عميل)', text:'تعتمد الشركة على عميل كبير وقد يسبب تأخره صعوبة في الالتزامات الأساسية.', action:'MODEL — اختبر تأخر العميل الرئيسي 30 و60 يومًا، وراجع الذمم وشروط الدفع الخاصة به.' });
  else if (customerShare !== null && customerShare > 40) addRisk(risks, { id:'RISK_CUSTOMER_HIGH', status:'مرتفع', urgency:2, cashExposure:2, operationalImpact:1, priorityCategory:'long_term', title:'Customer Concentration (تركّز العملاء)', text:'أكبر عميل يمثل أكثر من 40% من الإيرادات.', action:'REVIEW — راجع التعرض الحالي للعميل وخطة خفض التركّز تدريجيًا.' });
  const supplierDays = ({ lt7:4, '7_14':3, '15_30':2, '31_60':1, gt60:1 })[answers.supplier_days] || 0;
  if (['no_alternative','has_alternative'].includes(answers.supplier_dependency)) { let status = supplierDays >= 3 ? 'حرج' : supplierDays === 2 ? 'مرتفع' : 'متوسط'; if (answers.supplier_dependency === 'has_alternative') status = demoteStatus(status); addRisk(risks, { id:'RISK_SUPPLIER_DEPENDENCY', status, urgency:supplierDays || 1, cashExposure:1, operationalImpact:4, priorityCategory:supplierDays >= 3 ? 'operations' : 'long_term', title:'Supplier Dependency (اعتماد على مورد)', text:answers.supplier_dependency === 'has_alternative' ? 'يوجد مورد حرج، لكن وجود بديل جاهز يخفف الخطر ولا يلغيه.' : 'يوجد مورد حرج بلا بديل جاهز، ويجب حماية استمرارية النشاط.', action:status === 'حرج' ? 'ACT — حدد المادة أو الخدمة المعرضة للتوقف، وثبّت بديلًا أو مخزون أمان قبل وقوع الانقطاع.' : 'REVIEW — وثّق البدائل ومدة التفعيل وخطة الاستمرارية التشغيلية قبل حدوث انقطاع.' }); }
  const supplierShare = pctBucket(answers.supplier_concentration);
  if (supplierShare !== null && answers.supplier_dependency === 'no_alternative' && supplierShare > 50) addRisk(risks, { id:'RISK_SUPPLIER_CONCENTRATION', status:supplierDays >= 3 ? 'حرج' : 'مرتفع', urgency:supplierDays || 2, cashExposure:1, operationalImpact:4, priorityCategory:supplierDays >= 3 ? 'operations' : 'long_term', title:'Supplier Concentration (تركّز الموردين)', text:'أكبر مورد يمثل أكثر من 50% من المدخلات الحرجة ولا يوجد بديل جاهز.', action:'ACT — أعطِ أولوية لتأهيل مصدر بديل وتقليل الاعتماد على المورد الحرج قبل حدوث انقطاع.' });
  else if (supplierShare !== null && answers.supplier_dependency === 'no_alternative' && supplierShare >= 40) addRisk(risks, { id:'RISK_SUPPLIER_CONCENTRATION', status:'مرتفع', urgency:2, cashExposure:1, operationalImpact:3, priorityCategory:'long_term', title:'Supplier Concentration (تركّز الموردين)', text:'يوجد تركّز مرتفع في مورد حرج بلا بديل جاهز.', action:'REVIEW — حدد خطة خفض الاعتماد وتحقق من قدرة البدائل قبل الحاجة إليها.' });
  else if (supplierShare !== null && answers.supplier_dependency === 'has_alternative' && supplierShare > 50) addRisk(risks, { id:'RISK_SUPPLIER_CONCENTRATION', status:'متوسط', urgency:1, cashExposure:1, operationalImpact:2, priorityCategory:'long_term', title:'Supplier Concentration (تركّز الموردين)', text:'التركيز في مورد حرج مرتفع، لكن يوجد بديل يخفف الخطر.', action:'REVIEW — اختبر جاهزية البديل ومدته وتكلفته قبل الاعتماد عليه عند الانقطاع.' });
  if (slowRatio !== null && slowRatio > .30) addRisk(risks, { id:'RISK_INVENTORY', status:'متوسط', urgency:1, cashExposure:2, operationalImpact:1, priorityCategory:'long_term', title:'Inventory Cash Lock (نقد محبوس في المخزون)', text:`${percent(slowRatio)} من المخزون لم يتحرك منذ 90 يومًا أو أكثر.`, action:'REVIEW — حدد أعلى الأصناف بطيئة الحركة بالقيمة وراجع وقف إعادة شرائها أو تخفيضها مؤقتًا.' });
  if (answers.cost_flexibility === 'lt5') addRisk(risks, { id:'RISK_COST_FLEX', status:'متوسط', urgency:2, cashExposure:1, operationalImpact:2, priorityCategory:'long_term', title:'Low Cost Flexibility (مرونة تكلفة منخفضة)', text:'قدرة خفض المصروفات دون تعطيل النشاط أقل من 5%.', action:'REVIEW — صنّف المصروفات إلى حرجة وقابلة للتأجيل واختيارية قبل اتخاذ أي خفض مؤثر.' });
  if (stressPerceptionGap) addRisk(risks, { id:'RISK_PERCEPTION', status:'متوسط', urgency:2, cashExposure:2, operationalImpact:1, priorityCategory:'cash', title:'Management Perception Gap (فجوة تصور الإدارة)', text:'إجابة اختبار الضغط أكثر تفاؤلًا من بعض مؤشرات السيولة المدخلة.', action:'MODEL — نفّذ اختبار ضغط مالي قبل اتخاذ التزامات نقدية إضافية.' });
  if (cash !== null && immediateCoverage !== null && immediateCoverage >= 2) strengths.push('تغطية النقد الفورية تتجاوز شهرين من المدفوعات الضرورية.');
  if (facilities !== null && facilities > 0) strengths.push('يوجد مصدر سيولة احتياطي مؤكد ومتاح.');
  if (overdueRatio !== null && overdueRatio <= .10) strengths.push('نسبة الذمم المتأخرة منخفضة مقارنة بإجمالي الذمم.');
  if (answers.supplier_dependency === 'multiple_alternatives') strengths.push('لدى النشاط بدائل متعددة للموردين الأساسيين.');
  if (answers.cash_forecast === 'weekly') strengths.push('يوجد توقع نقدي محدث أسبوعيًا للأسابيع الـ13 القادمة.');
  if (answers.cost_flexibility === 'gt20') strengths.push('لدى الشركة مرونة جيدة في خفض المصروفات عند الحاجة.');
  const dataGaps = [ ['cash_available','رصيد النقد المتاح'], ['monthly_required_outflow','المدفوعات النقدية الضرورية'], ['monthly_cash_collections','التحصيل النقدي الفعلي'], ['ar_total','إجمالي الذمم المدينة'], ['ar_overdue','الذمم المتأخرة'], ['payables_30d','مدفوعات الموردين خلال 30 يومًا'] ].filter(([id]) => number(id) === null).map(([, label]) => `${label} غير معروف.`);
  if (answers.cash_forecast === 'unknown') dataGaps.push('لا توجد معلومة عن توقع التدفقات النقدية لـ13 أسبوعًا.'); else if (answers.cash_forecast === 'none') dataGaps.push('لا يوجد توقع نقدي للأسابيع الـ13 القادمة.');
  if (answers.unusual_payment_status === 'unknown') dataGaps.push('الدفعات الكبيرة أو غير الاعتيادية خلال 90 يومًا غير معروفة.');
  if (answers.debt_status === 'unknown') dataGaps.push('استحقاقات الدين خلال 12 شهرًا غير معروفة.');
  if (answers.facilities_status === 'unknown') dataGaps.push('التسهيلات المؤكدة غير المستخدمة غير معروفة.');
  const sorted = risks.sort((a, b) => b.score - a.score);
  const highestSeverity = risks.reduce((highest, risk) => Math.max(highest, severityRank(risk.status)), 0);
  const riskStatus = ({ 4:'حرج', 3:'مرتفع', 2:'متوسط', 1:'منخفض' })[highestSeverity] || 'منخفض';
  const pressure = riskStatus === 'حرج' ? 'Financial Pressure (ضغط مالي حرج)' : riskStatus === 'مرتفع' ? 'Financial Pressure (ضغط مالي مرتفع)' : riskStatus === 'متوسط' ? 'Financial Pressure (ضغط مالي يحتاج متابعة)' : 'Financial Pressure (ضغط مالي منخفض)';
  const estimatedFieldCount = Object.keys(answers).filter(key => key.startsWith('range_')).length;
  const estimatedFields = Object.keys(answers).filter(key => key.startsWith('range_')).map(key => key.replace('range_', ''));
  return { preparedness, confidence, criticalKnown, criticalApplicable, confidenceRatio, monthlyBalance, availableLiquidity, immediateCoverage, overdueRatio, slowRatio, payables, risks: sorted, strengths: strengths.slice(0,3), gaps: dataGaps.slice(0,5), riskStatus, pressure, estimatedFieldCount, estimatedFields };
}
function percent(value) { return new Intl.NumberFormat('ar-SA',{style:'percent',maximumFractionDigits:0}).format(value); }
function displayMoney(value) { return value === null || value === undefined ? 'غير متاح' : money.format(value); }
function riskClass(status) { return ({ حرج:'risk-حرج', مرتفع:'risk-مرتفع', متوسط:'risk-متوسط', منخفض:'risk-منخفض' })[status] || ''; }
function renderList(selector, items, empty) { document.querySelector(selector).innerHTML = (items.length ? items : [empty]).map(item => `<li>${escapeHtml(item)}</li>`).join(''); }
function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'})[char]); }
function submitToSheets(result) {
  const payload = { assessmentVersion: ASSESSMENT_VERSION, rulesVersion: RULES_VERSION, submittedAt: new Date().toISOString(), authToken: window.CashShieldAuth?.token() || '', ...answers, email: window.CashShieldAuth?.email() || answers.email, result };
  const body = JSON.stringify(payload);
  if (navigator.sendBeacon && navigator.sendBeacon(APPS_SCRIPT_URL, new Blob([body], { type: 'text/plain;charset=utf-8' }))) return;
  fetch(APPS_SCRIPT_URL, { method:'POST', mode:'no-cors', headers:{'Content-Type':'text/plain;charset=utf-8'}, body }).catch(() => undefined);
}
function openReport(result) {
  try { sessionStorage.setItem('cashshield-report', JSON.stringify({ result, answers: { ...answers }, generatedAt: new Date().toISOString() })); }
  catch (_) { status.textContent = 'تعذر حفظ النتيجة لعرضها. حاول مرة أخرى.'; return; }
  submitToSheets(result);
  window.location.assign('report.html');
}
nextButton.addEventListener('click', () => { if (!collectGroup()) return; if (activeGroup < groups.length - 1) { activeGroup += 1; renderGroup(); window.scrollTo({top:0,behavior:'smooth'}); return; } openReport(calculateAssessment()); });
backButton.addEventListener('click', () => { if (activeGroup > 0) { activeGroup -= 1; renderGroup(); window.scrollTo({top:0,behavior:'smooth'}); } });
renderGroup();
