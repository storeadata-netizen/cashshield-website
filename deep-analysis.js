const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbx5L8lpBTt1gIPTjqBmwV3mU84L7mrZn1IociGHpPB1OW4EiDqtN6-zCydFURchyBDh/exec';

const form = document.querySelector('#deep-analysis-form');
const status = document.querySelector('#request-status');
const success = document.querySelector('#request-success');
const submit = form.querySelector('button[type="submit"]');

success.hidden = true;

form.addEventListener('submit', async event => {
  event.preventDefault();
  status.textContent = '';
  const email = document.querySelector('#email').value.trim();
  const requestDetails = document.querySelector('#request_details').value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = 'يرجى إدخال بريد إلكتروني صحيح.'; return; }
  if (requestDetails.length < 12) { status.textContent = 'يرجى كتابة تفاصيل التحليل المطلوب بوضوح.'; return; }
  if (!form.checkValidity()) { form.reportValidity(); return; }
  submit.disabled = true;
  submit.textContent = 'جارٍ إرسال الطلب…';
  const payload = {
    requestType: 'deep_analysis',
    assessmentVersion: 'cashshield',
    submittedAt: new Date().toISOString(),
    email,
    company_name: document.querySelector('#company_name').value.trim(),
    phone: document.querySelector('#phone').value.trim(),
    request_details: requestDetails,
    source: 'cashshield_website_v2'
    ,authToken: window.CashShieldAuth?.token() || ''
  };
  try {
    await fetch(APPS_SCRIPT_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
    form.hidden = true;
    success.hidden = false;
  } catch (_) {
    status.textContent = 'تعذر إرسال الطلب الآن. يرجى المحاولة مرة أخرى.';
    submit.disabled = false;
    submit.innerHTML = 'إرسال طلب التحليل <span>←</span>';
  }
});
