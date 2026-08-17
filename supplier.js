(function () {
  'use strict';
  const engine = window.CashShieldSupplierEngine;
  const endpoint = 'https://script.google.com/macros/s/AKfycbx5L8lpBTt1gIPTjqBmwV3mU84L7mrZn1IociGHpPB1OW4EiDqtN6-zCydFURchyBDh/exec';
  const form = document.querySelector('#supplier-form');
  const rows = document.querySelector('#supplier-rows');
  const draftKey = 'cashshield_supplier_draft_v1';
  const esc = value => String(value || '').replace(/[&<>'"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' })[c]);
  const money = value => `${Math.round(value || 0).toLocaleString('en-US')} ريال`;
  const uid = prefix => `${prefix}-${Date.now()}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(16)}`;

  function addRow(item = {}) {
    rows.insertAdjacentHTML('beforeend', `<tr>
      <td><input data-field="supplier" value="${esc(item.supplier)}" placeholder="اسم المورد" /></td>
      <td><input data-field="amount" type="number" min="0" value="${esc(item.amount)}" placeholder="250000" /></td>
      <td><input data-field="dueDate" type="date" value="${esc(item.dueDate)}" /></td>
      <td><select data-field="criticality" aria-label="حرجية المورد"><option value="">اختر</option><option value="critical">حرج: قد يوقف التشغيل</option><option value="important">مهم: يؤثر في التشغيل</option><option value="routine">اعتيادي: لا يوقف التشغيل</option></select></td>
      <td><select data-field="alternative" aria-label="وجود بديل"><option value="">اختر</option><option value="none">لا يوجد بديل جاهز</option><option value="limited">بديل محدود أو بطيء</option><option value="available">بديل متاح وجاهز</option></select></td>
      <td><input data-field="continuityDays" type="number" min="0" value="${esc(item.continuityDays)}" placeholder="مثال: 7" /></td>
      <td><select data-field="approval" aria-label="حالة الاعتماد"><option value="approved">معتمدة للدفع</option><option value="review">تحتاج مراجعة</option><option value="disputed">معلّقة أو محل نزاع</option></select></td>
      <td><button class="icon-button remove" type="button" aria-label="حذف الالتزام">×</button></td></tr>`);
    const row = rows.lastElementChild;
    row.querySelector('[data-field="criticality"]').value = item.criticality || '';
    row.querySelector('[data-field="alternative"]').value = item.alternative || '';
    row.querySelector('[data-field="approval"]').value = item.approval || 'approved';
  }
  function collect() {
    return { companyName: document.querySelector('#company-name').value.trim(), email: document.querySelector('#email').value.trim(), cashAvailable: document.querySelector('#cash-available').value, cashUrgency: document.querySelector('#cash-urgency').value, items: [...rows.querySelectorAll('tr')].map(row => Object.fromEntries([...row.querySelectorAll('[data-field]')].map(input => [input.dataset.field, input.value.trim()]))) };
  }
  function save() { localStorage.setItem(draftKey, JSON.stringify(collect())); }
  function render(result) {
    const m = result.metrics;
    document.querySelector('#summary').innerHTML = `<article class="metric"><p>إجمالي الالتزامات</p><strong>${money(m.total)}</strong><small>الدفعات المدخلة</small></article><article class="metric warning"><p>النقد المتاح</p><strong>${m.cashAvailable === null ? 'غير مدخل' : money(m.cashAvailable)}</strong><small>ضمن المدخلات الحالية</small></article><article class="metric ${m.coverage !== null && m.coverage < 100 ? 'danger' : ''}"><p>تغطية الالتزامات</p><strong>${m.coverage === null ? 'غير محسوبة' : `${m.coverage}%`}</strong><small>قبل أي تغيير تعاقدي</small></article><article class="metric"><p>التزامات مرتبة</p><strong>${result.ranked.length}</strong><small>حسب أثر التشغيل</small></article>`;
    document.querySelector('#actions').innerHTML = result.actions.map(action => `<li><span class="type ${action.type.toLowerCase()}">${action.type}</span><div><h3>${esc(action.title)}</h3><p>${esc(action.detail)}</p></div></li>`).join('');
    document.querySelector('#gaps').innerHTML = result.gaps.length ? result.gaps.map(gap => `<li>${esc(gap)}</li>`).join('') : '<li>لا توجد فجوات حرجة في البيانات المدخلة.</li>';
    document.querySelector('#ranking-rows').innerHTML = result.ranked.map((item, index) => `<tr><td class="priority">${index + 1}</td><td>${esc(item.supplier)}</td><td>${money(item.amount)}</td><td>${item.daysToDue < 0 ? `${Math.abs(item.daysToDue)} يومًا متأخرة` : item.daysToDue === 0 ? 'مستحقة اليوم' : `بعد ${item.daysToDue} أيام`}</td><td>${item.criticality === 'critical' ? 'حرج' : item.criticality === 'important' ? 'مهم' : 'اعتيادي'} · ${item.alternative === 'none' ? 'بلا بديل' : item.alternative === 'limited' ? 'بديل محدود' : 'بديل متاح'}</td><td><span class="badge">${item.action.type} · ${esc(item.action.title)}</span></td></tr>`).join('');
    document.querySelector('#report').hidden = false;
    document.querySelector('#report').scrollIntoView({ behavior: 'smooth' });
  }
  function saveRemote(input, result) {
    fetch(endpoint, { method:'POST', mode:'no-cors', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify({ requestType:'supplier_payment_decision', source:'cashshield_supplier_payment_decision', submittedAt:new Date().toISOString(), companyId:uid('CSC'), supplierRunId:uid('CSP'), companyName:input.companyName, email:input.email, cashAvailable:input.cashAvailable, cashUrgency:input.cashUrgency, rulesVersion:result.rulesVersion, items:result.ranked, result:{metrics:result.metrics, actions:result.actions, gaps:result.gaps} }) }).catch(() => {});
  }
  rows.addEventListener('click', event => { if (!event.target.closest('.remove')) return; if (rows.children.length > 1) event.target.closest('tr').remove(); save(); });
  document.querySelector('#add-row').addEventListener('click', () => { addRow(); save(); });
  document.querySelector('#load-demo').addEventListener('click', () => { rows.innerHTML = ''; document.querySelector('#company-name').value = 'شركة نموذجية للتوزيع'; document.querySelector('#cash-available').value = '350000'; document.querySelector('#cash-urgency').value = 'critical'; [{supplier:'مورد تشغيل حرج',amount:220000,dueDate:'2026-08-19',criticality:'critical',alternative:'none',continuityDays:7,approval:'approved'},{supplier:'مورد خدمات',amount:170000,dueDate:'2026-08-28',criticality:'important',alternative:'limited',continuityDays:21,approval:'review'},{supplier:'مورد غير مطابق',amount:90000,dueDate:'2026-08-15',criticality:'routine',alternative:'available',continuityDays:30,approval:'disputed'}].forEach(addRow); save(); });
  form.addEventListener('input', save);
  form.addEventListener('submit', event => { event.preventDefault(); const input = collect(); const validation = engine.validate(input); document.querySelector('#form-error').textContent = validation.errors[0] || ''; if (!validation.valid) return; const result = engine.assess(input); render(result); save(); saveRemote(input, result); });
  const draft = JSON.parse(localStorage.getItem(draftKey) || 'null');
  if (draft) { document.querySelector('#company-name').value = draft.companyName || ''; document.querySelector('#email').value = draft.email || ''; document.querySelector('#cash-available').value = draft.cashAvailable || ''; document.querySelector('#cash-urgency').value = draft.cashUrgency || ''; (draft.items || []).forEach(addRow); }
  if (!rows.children.length) { addRow(); addRow(); addRow(); }
})();
