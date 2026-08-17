const reportKey = 'cashshield-report';
const reportContent = document.querySelector('#report-content');
const reportEmpty = document.querySelector('#report-empty');
const reportMoney = new Intl.NumberFormat('ar-SA', { style: 'currency', currency: 'SAR', maximumFractionDigits: 0 });

function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' })[char]); }
function displayMoney(value) { return value === null || value === undefined ? 'غير متاح' : reportMoney.format(value); }
function percent(value) { return new Intl.NumberFormat('ar-SA', { style: 'percent', maximumFractionDigits: 0 }).format(value); }
function riskTone(status) { return ({ حرج:'risk-critical', مرتفع:'risk-high', متوسط:'risk-medium', منخفض:'risk-low' })[status] || ''; }
function renderList(selector, items, empty) { document.querySelector(selector).innerHTML = (items.length ? items : [empty]).map(item => `<li>${escapeHtml(item)}</li>`).join(''); }
function numericAnswer(answers, id, unknownId = id) {
  if (answers[`unknown_${unknownId}`] || answers[id] === '' || answers[id] === undefined || answers[id] === null) return null;
  const value = Number(answers[id]); return Number.isFinite(value) ? value : null;
}
function isEstimated(answers, id) { return Boolean(answers[`range_${id}`]); }
function reportIntro(status) {
  return ({ حرج:'توجد مؤشرات تستلزم قرارًا نقديًا وتشغيليًا عاجلًا. ابدأ بالأولويات الثلاث أدناه قبل اتخاذ التزامات جديدة.', مرتفع:'تظهر ضغوط تستحق معالجة قريبة ومتابعة أسبوعية واضحة للتدفقات النقدية.', متوسط:'الوضع يحتاج متابعة منظمة وتحسينًا في الرؤية النقدية قبل أن يتصاعد الضغط.', منخفض:'لا تظهر من البيانات الحالية ضغوط حرجة، مع أهمية المحافظة على المتابعة الدورية.' })[status] || 'يعرض هذا التقرير قراءة أولية للبيانات المدخلة.';
}

let state = null;
try { state = JSON.parse(sessionStorage.getItem(reportKey) || 'null'); } catch (_) { state = null; }
if (!state || !state.result || !state.answers) {
  reportEmpty.hidden = false;
} else {
  const { result, answers } = state;
  reportContent.hidden = false;
  document.querySelector('#report-company').textContent = answers.company_name ? `تقرير تشخيص أولي — ${answers.company_name}` : 'تقرير تشخيص أولي';
  document.querySelector('#result-score').textContent = result.preparedness;
  const risk = document.querySelector('#result-risk'); risk.textContent = result.riskStatus; risk.classList.add(riskTone(result.riskStatus));
  document.querySelector('#result-pressure').textContent = result.pressure;
  document.querySelector('#result-confidence').textContent = result.confidence;
  document.querySelector('#result-confidence-copy').textContent = `${result.criticalKnown} من ${result.criticalApplicable || 10} حقول حرجة قابلة للتطبيق`;
  document.querySelector('#report-summary').textContent = reportIntro(result.riskStatus);
  const liquidityRisk = result.risks.some(item => ['RISK_LIQUIDITY_CRITICAL', 'RISK_LIQUIDITY_HIGH', 'RISK_PAYABLES_30D', 'RISK_PAYMENT_SHOCK', 'RISK_DEBT_NEAR'].includes(item.id));
  document.querySelector('#stress-test-cta').hidden = !liquidityRisk;
  const collectionRisk = result.risks.some(item => ['RISK_AR_HIGH', 'RISK_AR_CRITICAL'].includes(item.id));
  document.querySelector('#collection-cta').hidden = !collectionRisk;
  const dependencyRisk = result.risks.some(item => ['RISK_SUPPLIER_DEPENDENCY', 'RISK_SUPPLIER_CONCENTRATION', 'RISK_CUSTOMER_CRITICAL', 'RISK_CUSTOMER_HIGH'].includes(item.id));
  document.querySelector('#dependency-cta').hidden = !dependencyRisk;
  const customerRisk = result.risks.some(item => ['RISK_CUSTOMER_CRITICAL', 'RISK_CUSTOMER_HIGH', 'RISK_AR_HIGH', 'RISK_AR_CRITICAL'].includes(item.id));
  document.querySelector('#customer-contract-cta').hidden = !customerRisk;
  const estimateNote = document.querySelector('#result-estimate-note');
  estimateNote.hidden = !result.estimatedFieldCount;
  if (result.estimatedFieldCount) estimateNote.textContent = `تم استخدام قيمة تقديرية لنطاق مالي في ${result.estimatedFieldCount} حقل${result.estimatedFieldCount > 1 ? 'ات' : ''}. أدخل الرقم الفعلي في تقييم لاحق لرفع دقة المؤشرات.`;
  const cashEstimated = isEstimated(answers, 'cash_available');
  const liquidityEstimated = cashEstimated || isEstimated(answers, 'unused_facilities');
  const snapshot = [['النقد المتاح', displayMoney(numericAnswer(answers, 'cash_available')), cashEstimated], ['السيولة المتاحة', displayMoney(result.availableLiquidity), liquidityEstimated], ['التغطية الفورية', result.immediateCoverage === null ? 'غير متاح' : `${result.immediateCoverage.toFixed(1)} شهر`, cashEstimated || isEstimated(answers, 'monthly_required_outflow')], ['الفائض أو العجز الشهري', displayMoney(result.monthlyBalance), isEstimated(answers, 'monthly_cash_collections') || isEstimated(answers, 'monthly_required_outflow')], ['الذمم المتأخرة', result.overdueRatio === null ? 'غير متاح' : percent(result.overdueRatio), isEstimated(answers, 'ar_total') || isEstimated(answers, 'ar_overdue')], ['مدفوعات الموردين خلال 30 يومًا', displayMoney(result.payables), isEstimated(answers, 'payables_30d')]];
  document.querySelector('#result-snapshot').innerHTML = snapshot.map(([label, value, estimated]) => `<article><small>${label}${estimated ? ' · تقديري' : ''}</small><strong>${escapeHtml(value)}${estimated ? ' <em>تقديري</em>' : ''}</strong></article>`).join('');
  document.querySelector('#result-flags').innerHTML = result.risks.length ? result.risks.slice(0, 4).map(item => `<li><b class="${riskTone(item.status)}">${escapeHtml(item.status)}</b>${escapeHtml(item.title)} — ${escapeHtml(item.text)}${item.estimatedInputs?.length ? '<i class="estimated-risk">تحتاج تأكيد الأرقام الفعلية</i>' : ''}</li>`).join('') : '<li>لا تظهر إشارات خطر حرجة من البيانات المتاحة.</li>';
  document.querySelector('#result-priorities').innerHTML = result.risks.length ? result.risks.slice(0, 3).map(item => `<li><b>${escapeHtml(item.action.split(' — ')[0])}</b>${escapeHtml(item.action.replace(/^[A-Z]+ — /,''))}</li>`).join('') : '<li>استمر في المراجعة الدورية للنقد والالتزامات.</li>';
  renderList('#result-strengths', result.strengths, 'لا توجد بيانات كافية لاستخراج نقاط قوة مؤكدة.');
  renderList('#result-gaps', result.gaps, 'البيانات الرئيسية مكتملة للتقييم الأولي.');
}
