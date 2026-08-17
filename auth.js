(function () {
  'use strict';
  const AUTH_ENDPOINT = 'https://script.google.com/macros/s/AKfycbx5L8lpBTt1gIPTjqBmwV3mU84L7mrZn1IociGHpPB1OW4EiDqtN6-zCydFURchyBDh/exec';
  const SESSION_KEY = 'cashshield_auth_session_v1';
  const protectedPages = new Set(['assessment.html', 'report.html', 'stress-test.html', 'collection.html', 'supplier.html', 'operational-dependency.html', 'customer-contract.html', 'decision-register.html', 'deep-analysis.html']);

  function readSession() {
    try {
      const session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!session || !session.token || !session.email || !session.expiresAt || Date.now() >= Number(session.expiresAt)) { localStorage.removeItem(SESSION_KEY); return null; }
      return session;
    } catch (_) { localStorage.removeItem(SESSION_KEY); return null; }
  }
  function saveSession(session) { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); }
  function currentPageName() {
    const last = location.pathname.split('/').pop() || 'index.html';
    return last.includes('.') ? last : `${last}.html`;
  }
  function nextPath() { return `${location.pathname.split('/').pop() || 'index.html'}${location.search || ''}`; }
  function isLoginPage() { return currentPageName() === 'login.html'; }
  function consumeReturnToken() {
    const fragment = new URLSearchParams(location.hash.slice(1));
    const token = fragment.get('auth'); const email = fragment.get('email'); const expiresAt = Number(fragment.get('expires'));
    if (!token || !email || !expiresAt) return false;
    saveSession({ token, email, expiresAt });
    history.replaceState(null, '', `${location.pathname}${location.search}`);
    return true;
  }
  function requireAuthentication() {
    if (!protectedPages.has(currentPageName())) return;
    if (readSession()) return;
    location.replace(`login.html?next=${encodeURIComponent(nextPath())}`);
  }
  function fillKnownEmail() {
    const email = (readSession() || {}).email || '';
    if (!email) return;
    document.querySelectorAll('input[type="email"]').forEach((field) => {
      if (!field.value) field.value = email;
    });
  }
  window.CashShieldAuth = {
    endpoint: AUTH_ENDPOINT,
    session: readSession,
    token: () => (readSession() || {}).token || '',
    email: () => (readSession() || {}).email || '',
    logout: () => { localStorage.removeItem(SESSION_KEY); location.assign('index.html'); },
    consumeReturnToken,
    requireAuthentication
  };
  if (!isLoginPage()) { requireAuthentication(); fillKnownEmail(); }
})();
