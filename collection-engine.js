(function (root) {
  'use strict';
  const RULES_VERSION = '1.1';
  // Temporary working assumptions, not a historical Saudi-market benchmark.
  const COLLECTABILITY = { confirmed: { label: 'مؤكد', probability: .95 }, likely: { label: 'مرجح', probability: .65 }, uncertain: { label: 'غير مؤكد', probability: .35 }, unknown: { label: 'غير معروف', probability: .10 } };
  const URGENCY = { normal: 25, elevated: 60, critical: 100 };
  const n = value => Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
  const date = value => value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T00:00:00`).getTime()) ? new Date(`${value}T00:00:00`) : null;
  const todayDate = value => value instanceof Date ? new Date(value.getFullYear(), value.getMonth(), value.getDate()) : date(value) || new Date();
  const days = (from, to) => Math.round((to.getTime() - from.getTime()) / 86400000);
  const age = (invoice, today) => { const due = date(invoice.dueDate); return due ? days(due, todayDate(today)) : null; };
  const urgencyScore = value => value === null ? 0 : value >= 90 ? 100 : value >= 61 ? 85 : value >= 31 ? 70 : value >= 15 ? 55 : value >= 1 ? 40 : value >= -7 ? 25 : 10;
  const paymentPromiseLabel = value => ({ confirmed:'وعد مؤكد', promised:'وعد شفهي أو مكتوب', none:'لا يوجد وعد', unknown:'غير معروف' })[value] || 'غير معروف';
  function isWithinWindow(invoice, context, today) {
    const expected = date(invoice.expectedPaymentDate);
    const end = context.decisionEndDate ? date(context.decisionEndDate) : null;
    if (!expected || !end) return false;
    return expected >= todayDate(today) && expected <= end;
  }
  function actionFor(invoice, invoiceAge, context) {
    if (invoice.disputeStatus === 'open') return { type:'REVIEW', title:'أغلق النزاع قبل إدخال الفاتورة في النقد', detail:'افصل الفاتورة المتنازع عليها عن خطة التحصيل، وثبّت مالك النزاع وتاريخ الإقفال قبل أي تصعيد.' };
    if (!date(invoice.expectedPaymentDate)) return { type:'REVIEW', title:'ثبّت تاريخ التحصيل المتوقع', detail:'لا تدخل الفاتورة في النقد المتوقع قبل وجود تاريخ تحصيل موثق داخل نافذة القرار.' };
    if (invoice.relationship === 'strategic') return { type:'ACT', title:'نسّق مع مسؤول الحساب الاستراتيجي', detail:'استخدم تواصلًا تنفيذيًا يحافظ على العلاقة، مع تأكيد تاريخ ومبلغ التحصيل كتابةً؛ لا تُخفّض الأولوية بسبب العلاقة.' };
    if (invoice.paymentPromiseStatus === 'confirmed' || invoice.collectability === 'confirmed') return { type:'ACT', title:'أغلق وعد السداد المؤكد', detail:'ثبّت مرجع التحويل أو إشعار السداد قبل احتساب المبلغ نقدًا متاحًا.' };
    if (invoiceAge !== null && (invoiceAge >= 15 || context.financialUrgency >= URGENCY.elevated)) return { type:'ACT', title:'اتصل بمالك الحساب وثبّت وعد السداد', detail:'اطلب تاريخًا ومبلغًا محددين للسداد، ودوّن نتيجة التواصل في سجل التحصيل.' };
    return { type:'REVIEW', title:'تابع الفاتورة قبل الاستحقاق', detail:'أرسل تذكيرًا مهنيًا وحدد نقطة متابعة قبل تاريخ التحصيل المتوقع.' };
  }
  function rank(invoice, maxAmount, context, today) {
    const amount = n(invoice.amount) || 0, collectability = COLLECTABILITY[invoice.collectability] || COLLECTABILITY.unknown, invoiceAge = age(invoice, today);
    const amountScore = maxAmount ? amount / maxAmount * 100 : 0, certainty = collectability.probability * 100;
    const disputePenalty = invoice.disputeStatus === 'open' ? 28 : invoice.disputeStatus === 'unknown' ? 10 : 0;
    const score = Math.max(0, Math.round(amountScore * .35 + urgencyScore(invoiceAge) * .30 + certainty * .20 + context.financialUrgency * .15 - disputePenalty));
    const eligible = invoice.disputeStatus === 'none' && isWithinWindow(invoice, context, today);
    return Object.assign({}, invoice, { amount, age: invoiceAge, dueDateKnown: invoiceAge !== null, collectabilityLabel: collectability.label, paymentPromiseLabel: paymentPromiseLabel(invoice.paymentPromiseStatus), expectedCash: eligible ? Math.round(amount * collectability.probability) : 0, eligibleForDecisionCash: eligible, priorityScore: score, action: actionFor(invoice, invoiceAge, context) });
  }
  function normalizeContext(input, today) {
    const stress = input.stressContext || {};
    const firstStressWeek = n(stress.firstStressWeek);
    const decisionWindow = n(stress.decisionWindow);
    const anchor = todayDate(today);
    const windowWeeks = decisionWindow !== null ? decisionWindow : firstStressWeek !== null ? Math.max(0, firstStressWeek - 1) : null;
    const decisionEndDate = windowWeeks === null ? null : new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + windowWeeks * 7);
    const requiredFunding = n(stress.requiredFunding), liquidityGap = n(stress.liquidityGap);
    return { firstStressWeek, decisionWindow: windowWeeks, decisionEndDate: decisionEndDate ? decisionEndDate.toISOString().slice(0,10) : '', requiredFunding, liquidityGap, financialUrgency: URGENCY[input.cashUrgency] || URGENCY.normal };
  }
  function validate(input) {
    const errors = [], invoices = Array.isArray(input.invoices) ? input.invoices.filter(Boolean) : [];
    if (!invoices.length) errors.push('أضف فاتورة واحدة على الأقل للتحليل.');
    if (!URGENCY.hasOwnProperty(input.cashUrgency)) errors.push('حدد إلحاح السيولة للشركة.');
    invoices.forEach((invoice, index) => { if (!String(invoice.customer || '').trim()) errors.push(`أدخل اسم العميل في الصف ${index + 1}.`); if (!n(invoice.amount)) errors.push(`أدخل قيمة صحيحة أكبر من صفر في الصف ${index + 1}.`); if (!COLLECTABILITY[invoice.collectability]) errors.push(`حدد قابلية التحصيل في الصف ${index + 1}.`); if (!['none','open','unknown'].includes(invoice.disputeStatus)) errors.push(`حدد حالة النزاع في الصف ${index + 1}.`); if (!['confirmed','promised','none','unknown'].includes(invoice.paymentPromiseStatus)) errors.push(`حدد حالة وعد السداد في الصف ${index + 1}.`); if (invoice.dueDate && !date(invoice.dueDate)) errors.push(`تحقق من تاريخ الاستحقاق في الصف ${index + 1}.`); if (invoice.expectedPaymentDate && !date(invoice.expectedPaymentDate)) errors.push(`تحقق من تاريخ التحصيل المتوقع في الصف ${index + 1}.`); });
    return { valid: !errors.length, errors:[...new Set(errors)] };
  }
  function deriveActions(ranked, metrics, context, gaps) {
    const actions = [], top = ranked[0];
    if (top) actions.push(Object.assign({ priority:1, invoiceId:top.invoiceId || '' }, top.action));
    const outside = ranked.find(invoice => !invoice.eligibleForDecisionCash);
    if (outside && actions.length < 3) actions.push({ priority:actions.length+1, type:'REVIEW', invoiceId:outside.invoiceId || '', title:'اعزل التحصيل خارج نافذة القرار', detail:'هذه الفاتورة لا تدخل في النقد المتوقع داخل نافذة القرار بسبب غياب تاريخ التحصيل أو وقوعه بعد النافذة أو وجود نزاع.' });
    if (metrics.recoveryRequired !== null && metrics.expectedCash < metrics.recoveryRequired && actions.length < 3) actions.push({ priority:actions.length+1, type:'MODEL', title:'اختبر فجوة التحصيل قبل أسبوع الضغط', detail:`التحصيل المرجّح داخل نافذة القرار يغطي ${metrics.coverage}% من مبلغ الاسترداد المطلوب قبل أسبوع الضغط. لا تعامل التحصيل بعد النافذة كحل للفجوة القريبة.` });
    if (gaps.length && actions.length < 3) actions.push({ priority:actions.length+1, type:'REVIEW', title:'أغلق فجوات تاريخ التحصيل ووعد السداد', detail:'حدّث تواريخ التحصيل وحالة الوعد قبل تحويل التوقع إلى قرار نقدي.' });
    return actions.slice(0,3).map((item, index) => Object.assign({}, item, { priority:index+1 }));
  }
  function assess(input, today) {
    const context = normalizeContext(input, today), invoices = (input.invoices || []).filter(Boolean), maxAmount = Math.max(0, ...invoices.map(invoice => n(invoice.amount) || 0));
    const ranked = invoices.map(invoice => rank(invoice, maxAmount, context, today)).sort((a,b) => b.priorityScore - a.priorityScore || b.amount - a.amount);
    const gaps = [];
    if (!context.decisionEndDate) gaps.push('نتيجة اختبار الضغط غير متاحة؛ لا يمكن تحديد نافذة القرار وربط التحصيل بها.');
    if (ranked.some(invoice => !date(invoice.expectedPaymentDate))) gaps.push('تاريخ التحصيل المتوقع غير معروف لبعض الفواتير؛ لم تدخل في النقد المتوقع داخل نافذة القرار.');
    if (ranked.some(invoice => invoice.disputeStatus === 'unknown')) gaps.push('حالة النزاع غير معروفة لبعض الفواتير؛ راجعها قبل الاعتماد على التحصيل.');
    if (ranked.some(invoice => invoice.paymentPromiseStatus === 'unknown')) gaps.push('حالة وعد السداد غير معروفة لبعض الفواتير.');
    const expectedCash = ranked.reduce((sum, invoice) => sum + invoice.expectedCash, 0), exposure = ranked.reduce((sum, invoice) => sum + invoice.amount, 0);
    const recoveryRequired = context.requiredFunding !== null ? context.requiredFunding : context.liquidityGap;
    const coverage = recoveryRequired === null || recoveryRequired === 0 ? null : Math.round(expectedCash / recoveryRequired * 100);
    const metrics = { exposure, expectedCash, recoveryRequired, coverage, firstStressWeek:context.firstStressWeek, decisionWindow:context.decisionWindow, decisionEndDate:context.decisionEndDate, liquidityGap:context.liquidityGap, requiredFunding:context.requiredFunding };
    return { rulesVersion:RULES_VERSION, assumptions:'95%/65%/35%/10% افتراضات تشغيلية مؤقتة وليست معيارًا تاريخيًا أو Benchmark (معيارًا مرجعيًا).', ranked, gaps, metrics, actions:deriveActions(ranked,metrics,context,gaps) };
  }
  const api = { RULES_VERSION, COLLECTABILITY, URGENCY, validate, assess, invoiceAge:age };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CashShieldCollectionEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
