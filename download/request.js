(() => {
  'use strict';
  // The empty endpoint keeps the published form closed. Configure a dedicated
  // HTTPS receiver in the markup. Never read the destination from a query string.
  const form = document.querySelector('#guide-form');
  const target = form.dataset.endpoint;
  if (!target) return;
  const url = new URL(target, location.href);
  if (url.protocol !== 'https:') return;

  const fieldset = form.querySelector('fieldset');
  const fields = Array.from(form.querySelectorAll('input'));
  const send = form.querySelector('button');
  const text = send.querySelector('span');
  const originalText = text.textContent;
  const message = document.querySelector('#form-error');
  const entry = document.querySelector('#entry');
  const receipt = document.querySelector('#receipt');
  const email = form.elements.namedItem('email');
  const phone = form.elements.namedItem('tel');
  let busy = false;

  function normalizePhone(value) {
    return value.normalize('NFKC').trim().replace(/[\s()‐‑‒–—―−ー-]/g, '').replace(/^\+81(?:0)?/, '0');
  }
  function invalidReason(input) {
    if (input.type === 'checkbox') return input.checked ? '' : 'プライバシーポリシーへの同意が必要です。';
    const value = input.value.trim();
    if (input === email) {
      if (!value) return 'メールアドレスを入力してください。';
      if (input.validity.typeMismatch || !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(value) || /(^\.|\.\.|\.@)/.test(value)) {
        return 'メールアドレスを正しく入力してください。';
      }
    } else if (input === phone) {
      if (!value) return '電話番号を入力してください。';
      if (!/^0[1-9]\d{8,9}$/.test(normalizePhone(value))) return '電話番号を市外局番から10桁または11桁で入力してください。';
    } else if (!value) {
      return input.name === 'companyName' ? '会社名を入力してください。' : 'お名前を入力してください。';
    }
    return '';
  }
  function validate(input) {
    const problem = invalidReason(input);
    const hint = document.getElementById(input.id + '-error');
    hint.textContent = problem;
    hint.hidden = !problem;
    input.setAttribute('aria-invalid', problem ? 'true' : 'false');
    return !problem;
  }
  function waiting(state) {
    busy = state;
    fieldset.disabled = state;
    send.disabled = state;
    form.setAttribute('aria-busy', String(state));
    text.textContent = state ? '送信中…' : originalText;
  }
  fields.forEach(input => {
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') validate(input);
      message.hidden = true;
    });
    input.addEventListener('blur', () => {
      if (input === email) input.value = input.value.normalize('NFKC').trim();
      if (input.value && input.type !== 'checkbox') validate(input);
    });
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || entry.hidden) return;
    message.hidden = true;
    email.value = email.value.normalize('NFKC').trim();
    const invalid = fields.filter(input => !validate(input));
    if (invalid.length) { invalid[0].focus(); return; }
    const at = new Date();
    const payload = new URLSearchParams();
    fields.forEach(input => payload.set(input.name, input === phone ? normalizePhone(input.value) : input.value.trim()));
    payload.set('form_name', 'symenergy_low_voltage_guide');
    payload.set('submittedAt', at.toISOString());
    payload.set('submittedAtJst', at.toLocaleString('ja-JP', {timeZone:'Asia/Tokyo'}));
    payload.set('pageUrl', document.querySelector('link[rel="canonical"]').href);
    waiting(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const result = await fetch(url, {
        method:'POST', body:payload, credentials:'omit', cache:'no-store',
        referrerPolicy:'no-referrer', redirect:'error', signal:controller.signal
      });
      if (!result.ok) throw new Error('Request not accepted');
      if ((result.headers.get('content-type') || '').includes('application/json')) {
        const reply = await result.json();
        if (reply.success === false || reply.ok === false || reply.status === 'error') throw new Error('Request not accepted');
      }
      receipt.querySelector('.destination').textContent = email.value;
      entry.hidden = true;
      receipt.hidden = false;
      receipt.querySelector('h2').focus();
    } catch {
      message.textContent = '受付を確認できませんでした。メールが届いていない場合は、通信状況をご確認のうえ、時間をおいて再度お試しください。';
      message.hidden = false;
      message.focus();
    } finally {
      clearTimeout(timer);
      waiting(false);
    }
  });
  document.querySelector('#edit-email').addEventListener('click', () => {
    receipt.hidden = true;
    entry.hidden = false;
    email.focus();
    email.select();
  });
  document.querySelector('#pending').hidden = true;
  waiting(false);
})();
