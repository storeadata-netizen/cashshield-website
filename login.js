(function () {
  'use strict';
  const auth = window.CashShieldAuth;
  const requestForm = document.querySelector('#request-code-form');
  const verifyForm = document.querySelector('#verify-code-form');
  const emailField = document.querySelector('#login-email');
  const codeField = document.querySelector('#login-code');
  const status = document.querySelector('#auth-status');
  const preview = document.querySelector('#email-preview');
  const next = new URLSearchParams(location.search).get('next') || 'assessment.html';
  let requestedEmail = '';

  document.querySelector('#year').textContent = new Date().getFullYear();
  if (auth.consumeReturnToken()) { status.textContent = 'تم التحقق من البريد بنجاح. جارٍ فتح مساحة شركتك…'; setTimeout(() => location.replace(next), 250); return; }
  if (new URLSearchParams(location.search).get('auth') === 'error') setStatus('تعذر التحقق من الرمز. تأكد من الرمز أو اطلب رمزًا جديدًا.', true);

  function setStatus(message, error) { status.textContent = message; status.classList.toggle('is-error', Boolean(error)); }
  function validEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }
  function button(form) { return form.querySelector('button[type="submit"]'); }
  async function requestCode() {
    const email = emailField.value.trim().toLowerCase();
    if (!validEmail(email)) { setStatus('أدخل بريدًا إلكترونيًا صحيحًا للعمل.', true); emailField.focus(); return; }
    const submit = button(requestForm); submit.disabled = true; setStatus('جارٍ إرسال رمز التحقق…');
    try {
      await fetch(auth.endpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ requestType: 'auth_request', email, source: 'cashshield_login' }) });
      requestedEmail = email; preview.textContent = email; requestForm.hidden = true; verifyForm.hidden = false; codeField.focus(); setStatus('أُرسل رمز التحقق إلى بريدك الإلكتروني.');
    } catch (_) { setStatus('تعذر إرسال الرمز الآن. حاول مرة أخرى بعد قليل.', true); }
    finally { submit.disabled = false; }
  }
  requestForm.addEventListener('submit', event => { event.preventDefault(); requestCode(); });
  verifyForm.addEventListener('submit', event => {
    event.preventDefault();
    const code = codeField.value.replace(/\D/g, '');
    if (!/^\d{6}$/.test(code)) { setStatus('أدخل رمز التحقق المكوّن من 6 أرقام.', true); return; }
    setStatus('جارٍ التحقق من الرمز…');
    const returnTo = `${location.origin}${location.pathname}`;
    location.assign(`${auth.endpoint}?action=auth_verify&email=${encodeURIComponent(requestedEmail)}&code=${encodeURIComponent(code)}&returnTo=${encodeURIComponent(returnTo)}`);
  });
  document.querySelector('#change-email').addEventListener('click', () => { verifyForm.hidden = true; requestForm.hidden = false; codeField.value = ''; emailField.focus(); setStatus(''); });
  document.querySelector('#resend-code').addEventListener('click', requestCode);
})();
