// Small DOM helpers. Text always goes in as text, never as HTML.
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else if (k in n && !/^(list|form|type|capture)$/.test(k) && !k.includes('-')) n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false).map((x) => (x instanceof Node ? x : String(x))));
  return n;
}
export const $app = document.getElementById('app');
export const tag = (text, tone = '') => el('span', { class: `tag ${tone}` }, text);
export const note = (tone, title, ...rest) => el('div', { class: `note ${tone}` }, el('p', {}, title), ...rest.map((r) => (typeof r === 'string' ? el('p', {}, r) : r)));
export const facts = (list) => el('dl', { class: 'facts' }, list.filter(([, v]) => v !== '' && v !== null && v !== undefined).map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v))));
let toastTimer;
export function toast(text) {
  document.querySelector('.toast')?.remove(); clearTimeout(toastTimer);
  const t = el('div', { class: 'toast', role: 'status' }, text); document.body.append(t); toastTimer = setTimeout(() => t.remove(), 5000);
}
let uid = 0;
// Label, hint, control and error tied together for screen readers.
export function field(f, control, { required, error, id } = {}) {
  id ||= `f${++uid}`; control.id = id;
  if (required) control.required = true;
  const desc = [f.hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ');
  if (desc) control.setAttribute('aria-describedby', desc);
  if (error) control.setAttribute('aria-invalid', 'true');
  return el('div', { class: `field ${f.wide || f.type === 'textarea' ? 'wide' : ''}` }, el('label', { htmlFor: id }, f.label, ' ', required && el('span', { class: 'req' }, '(required)')), f.hint && el('span', { class: 'hint', id: `${id}-h` }, f.hint), control, error && el('span', { class: 'err', id: `${id}-e` }, error));
}
export function control(f, value, onInput) {
  const on = (e) => onInput(e.target.value);
  if (f.type === 'select') { const s = el('select', { onchange: on }, el('option', { value: '' }, f.blank || 'Choose'), f.options.map((o) => (Array.isArray(o) ? el('option', { value: o[0], disabled: o[2] }, o[1]) : el('option', { value: o }, o)))); s.value = value ?? ''; return s; }
  if (f.type === 'textarea') return el('textarea', { maxLength: f.max || 500, oninput: on, value: value ?? '' });
  const map = { tel: ['tel', 'tel'], email: ['email', 'email'], dob: ['date'], pastdate: ['date'], date: ['date'], aadhaar: ['text', 'numeric'], pincode: ['text'], money: ['text', 'decimal'], number: ['text', 'decimal'], password: ['password'] }[f.type] || ['text'];
  return el('input', { type: map[0], inputmode: map[1], class: f.type === 'pan' ? 'upper' : '', maxLength: map[0] === 'date' ? undefined : (f.max || 200) + 4, autocomplete: f.auto || (f.type === 'password' ? 'current-password' : 'off'), autocapitalize: f.type === 'pan' ? 'characters' : undefined, spellcheck: false, max: ['dob', 'pastdate'].includes(f.type) ? new Date().toLocaleDateString('en-CA') : undefined, value: value ?? '', oninput: on });
}
export function dialog(title, body, buttons) {
  return new Promise((done) => {
    const d = el('dialog', { 'aria-label': title, onclose: () => { d.remove(); done(d.value0 ?? null); } }, el('form', { method: 'dialog', class: 'stack', onsubmit: (e) => e.preventDefault() }, el('h2', {}, title), body, el('div', { class: 'rowx' }, buttons.map((b) => el('button', { type: 'button', class: `btn ${b.tone || ''}`, onclick: () => { d.value0 = b.value; d.close(); } }, b.label)))));
    document.body.append(d); d.showModal();
  });
}
export const confirmBox = (title, text, yes, tone = 'primary') => dialog(title, el('p', {}, text), [{ label: yes, value: true, tone }, { label: 'Go back', value: false }]);
export const dt = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '');
// Shows a busy button and blocks double clicks.
export const busy = (label, fn) => async (e) => {
  const b = e.currentTarget; if (b.getAttribute('aria-disabled') === 'true') return;
  const old = [...b.childNodes]; b.setAttribute('aria-disabled', 'true'); b.replaceChildren(label);
  try { await fn(e); } finally { b.removeAttribute('aria-disabled'); b.replaceChildren(...old); }
};
export function saveBlob(blob, name) { const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
export const fileName = (r, d) => r.headers.get('content-disposition')?.match(/filename="(.+?)"/)?.[1] || d;

// GitHub Pages cannot send the header that stops other sites from framing this page, so refuse to run inside a frame.
if (window.top !== window.self) { document.body.replaceChildren(); throw new Error('framed'); }
