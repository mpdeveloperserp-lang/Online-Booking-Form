import { CONFIG } from './config.js';
import { $app, busy, confirmBox, control, dt, el, facts, field, fileName, note, saveBlob, tag, toast } from './ui.js';
import { FIELDS, checkValue, clean, dmy, fieldsOf, fullAddress, normalise, rupees, validate } from '../shared/form.js';
import { TERMS } from '../shared/terms.js';

const token = location.hash.slice(1);
const STEPS = ['Your unit', 'Applicants', 'Address', 'Payment', 'Documents', 'Terms', 'Review'];
const ORD = ['First applicant', 'Co-applicant', '2nd co-applicant', '3rd co-applicant', '4th co-applicant', '5th co-applicant'];
let S = null, data, files = [], step = 0, errors = {}, accepted = false, photoOk = false, saveTimer, dirty = false, saving = Promise.resolve();
const previews = new Map(); // photos from this visit only; the server never sends uploads back
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => (b % 36).toString(36)).join('');

async function api(method, path, body, headers = {}) {
  let r;
  try { r = await fetch(`${CONFIG.api}/public${path}`, { method, headers: { 'X-Booking-Token': token, ...(body && !(body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body instanceof Blob ? body : body && JSON.stringify(body) }); } catch { throw { message: 'No connection. Check your internet and try again.' }; }
  if ((r.headers.get('content-type') || '').includes('json')) { const j = await r.json(); if (!r.ok) throw { ...j, status: r.status }; return j; }
  if (!r.ok) throw { message: 'Something went wrong. Please try again.' };
  return r;
}
const shell = (...kids) => $app.replaceChildren(el('header', { class: 'c-head' }, el('div', {}, el('img', { src: 'assets/logo.png', alt: 'MP Developers, Trust Forever', width: 789, height: 504 }), el('span', { class: 'savestate', id: 'save', role: 'status' }))), el('main', { class: 'c-main stack lg' }, kids));
const contact = (s) => s && el('p', {}, `Please contact ${s.name}`, s.mobile && [' on ', el('a', { href: `tel:${s.mobile}` }, s.mobile)], ' or at ', el('a', { href: `mailto:${s.email}` }, s.email), '.');
function stopped(e) {
  if (e.error === 'already_submitted') return boot();
  const T = { expired: ['This link has expired', 'Your booking link was open for a limited time. Your saved answers are kept for now, and your MP Developers contact can reopen the link.'], revoked: ['This link has been closed', 'Your MP Developers contact closed this link. They can send you a new one.'], unit_unavailable: ['This unit is no longer available', 'Someone else has booked it, so this form was not submitted.'], bad_link: ['This link does not work', e.message] }[e.error] || ['We could not open your form', e.message];
  shell(el('h1', { tabIndex: -1 }, T[0]), el('p', {}, T[1]), contact(e.staff), !e.error && el('div', {}, el('button', { class: 'btn primary', onclick: boot }, 'Try again')));
  document.querySelector('h1').focus();
}

const isReq = (key) => FIELDS.find((f) => f.key === key)?.locked || S.settings.required.includes(key);
const stepOf = (p) => (p === 'declaration' ? 5 : p.startsWith('files.') ? 4 : p.startsWith('payment') ? 3 : /^(communication|permanent)/.test(p) ? 2 : p === 'remarks' ? 3 : 1);
const check = () => { const e = validate(normalise(data), S.settings, files, { signing: S.settings.signing }); if (!accepted) e.declaration = 'Tick the box to accept the terms and declaration'; return e; };

const setSave = (t) => { const n = document.getElementById('save'); if (n) n.textContent = t; };
function touch() { dirty = true; setSave(''); clearTimeout(saveTimer); saveTimer = setTimeout(save, 1200); }
function save() {
  clearTimeout(saveTimer); if (!dirty) return saving;
  dirty = false;
  saving = saving.then(async () => {
    setSave('Saving…');
    try { await api('PUT', '/draft', { data, step }); setSave('Saved'); } catch (e) { dirty = true; if ([404, 409, 410].includes(e.status)) stopped(e); else setSave('Not saved yet'); }
  });
  return saving;
}

function inputs(group, obj, prefix, extraReq = {}) {
  const vis = () => fieldsOf(group).filter((f) => !f.when || f.when(obj));
  return el('div', { class: 'grid' }, vis().map((f) => {
    const path = `${prefix}.${f.name}`, c = control(f, obj[f.name], (v) => {
      obj[f.name] = v; touch();
      if (f.name === 'occupation') { for (const g of fieldsOf(group)) if (g.when && !g.when(obj)) obj[g.name] = ''; draw(false, path); }
    });
    c.addEventListener('blur', () => { // correct mistakes as soon as the customer leaves the field
      const v = clean(f.type, c.value), msg = v ? checkValue(f, v, obj) : '';
      if ((errors[path] || '') !== msg && (v || errors[path])) { if (msg) errors[path] = msg; else delete errors[path]; const box = c.closest('.field'); c.toggleAttribute('aria-invalid', false); if (msg) c.setAttribute('aria-invalid', 'true'); let n = box.querySelector('.err'); if (!msg) n?.remove(); else { if (!n) box.append(n = el('span', { class: 'err', id: `${c.id}-e` })); n.textContent = msg; c.setAttribute('aria-describedby', `${f.hint ? c.id + '-h ' : ''}${c.id}-e`); } }
    });
    return field(f, c, { required: isReq(f.key) || extraReq[f.name], error: errors[path], id: 'x-' + path.replaceAll('.', '-') });
  }));
}
const errAt = (path) => errors[path] && el('p', { class: 'err', id: 'x-' + path.replaceAll('.', '-'), tabIndex: -1 }, errors[path]);

const costRows = (c) => el('dl', { class: 'sum' }, [['Total cost (net value)', rupees(c.net)], [`GST (${c.gstPercent}%)`, rupees(c.gst)], ['Total cost including GST', rupees(c.inclusive)], ['Corpus', rupees(c.corpus)], ['Total cost of the apartment/villa', rupees(c.total)]].map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v))));
const PAGES = [
  () => {
    const u = S.stock, m = S.meta, docs = S.settings.documents.filter((d) => d.required !== 'none').map((d) => d.label);
    const need = ['Your PAN' + (S.settings.required.includes('applicant.aadhaar') ? ' and Aadhaar numbers' : ' number'), ...docs.map((d) => `A photo or PDF of your ${d}`), 'Payment details, if you have already paid'];
    return [el('p', {}, `${S.staff.name} has set aside this unit for you. Check the details, then fill in the form. Your Booking ID is `, el('strong', {}, m.leadId), '.'),
      el('div', { class: 'unitbar' }, el('strong', {}, `${u.project}, ${u.unitNo}`), el('span', {}, [u.subProject, u.configuration].filter(Boolean).join(' · '))),
      facts([['Unit/Flat', u.unitNo], ['Configuration', u.configuration], ['Built-up area', u.builtupArea && `${u.builtupArea} sq.ft`], ['UDS', u.uds && `${u.uds} sq.ft`], ['Floor', u.floor], ['Facing', u.facing], ['Car park', u.carPark]]),
      u.costs ? el('section', { class: 'stack' }, el('h2', {}, 'Cost'), costRows(u.costs), el('p', { class: 'small muted' }, `Sales price ${rupees(u.costs.salesPrice)}, excluding GST and registration charges. Registration as per Govt norms.`)) : note('', 'Cost details will be shared by your MP Developers contact.'),
      el('p', { class: 'small muted' }, 'If the unit or price is not what you agreed, do not continue. Contact ', S.staff.name, S.staff.mobile && ` on ${S.staff.mobile}`, '.'),
      note('', 'Keep these ready', el('ul', {}, need.map((n) => el('li', {}, n)))),
      el('p', { class: 'small muted' }, `Your answers are saved as you go. Use the same link to continue any time before ${dt(S.expiresAt)}.`)];
  },
  () => [el('p', { class: 'muted' }, 'Names must match your identity proof. For your safety, PAN and Aadhaar numbers are not saved until you submit, so you will need to type them again if you leave and come back.'),
    data.applicants.map((a, i) => el('fieldset', {}, el('legend', {}, ORD[i]), inputs('applicant', a, `applicants.${i}`, S.settings.signing ? { email: true } : {}),
      i > 0 && el('button', { type: 'button', class: 'linkbtn danger', onclick: async () => { if (!(await confirmBox(`Remove ${a.name || ORD[i].toLowerCase()}?`, 'Their details and uploaded files will be deleted from this form.', 'Remove', 'danger'))) return; data.applicants.splice(i, 1); for (const f of files.filter((x) => x.applicantKey === a.key)) { api('DELETE', `/files/${f.id}`).catch(() => {}); } files = files.filter((x) => x.applicantKey !== a.key); errors = {}; touch(); draw(); } }, `Remove this co-applicant`))),
    errAt('applicants'),
    data.applicants.length <= S.settings.maxCoApplicants && el('div', {}, el('button', { type: 'button', class: 'btn', onclick: () => { data.applicants.push({ key: newKey() }); touch(); draw(false, `applicants.${data.applicants.length - 1}.name`); } }, 'Add a co-applicant'))],
  () => [el('fieldset', {}, el('legend', {}, 'Communication address'), inputs('communication', data.communication, 'communication')),
    el('fieldset', {}, el('legend', {}, 'Permanent address'), el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: data.sameAddress, onchange: (e) => { data.sameAddress = e.target.checked; for (const k in errors) if (k.startsWith('permanent')) delete errors[k]; touch(); draw(false); } }), 'Same as the communication address'), !data.sameAddress && inputs('permanent', data.permanent, 'permanent'))],
  () => [el('p', { class: 'muted' }, 'Fill this in if you have already paid the booking amount. Never enter card numbers, PINs or OTPs here.'), inputs('payment', data.payment, 'payment'),
    field({ label: 'Remarks', type: 'textarea', hint: 'Anything you want us to know' }, control({ type: 'textarea', max: 1000 }, data.remarks, (v) => { data.remarks = v; touch(); }), { required: isReq('remarks'), error: errors.remarks, id: 'x-remarks' })],
  docsPage,
  () => [el('p', { class: 'muted' }, 'Please read these terms in full. They will be printed in your booking form.'), termsView(),
    el('div', { class: 'note warn' }, el('label', { class: 'check' }, el('input', { type: 'checkbox', id: 'x-declaration', checked: accepted, 'aria-describedby': errors.declaration ? 'dec-e' : undefined, onchange: (e) => { accepted = e.target.checked; delete errors.declaration; document.getElementById('dec-e')?.remove(); } }), el('span', {}, TERMS.acceptance, ' ', el('span', { class: 'req' }, '(required)'))), errors.declaration && el('p', { class: 'err', id: 'dec-e' }, errors.declaration))],
  reviewPage,
];
function termsView() {
  return el('article', { class: 'terms' }, el('h2', {}, TERMS.title), TERMS.sections.map((s) => [el('h3', {}, s.heading), s.table && el('div', { class: 'tablewrap', tabIndex: 0, role: 'region', 'aria-label': s.heading }, el('table', {}, el('thead', {}, el('tr', {}, s.table.head.map((t) => el('th', { scope: 'col' }, t)))), el('tbody', {}, s.table.rows.map((r) => el('tr', {}, r.map((c) => el('td', {}, c))))))), s.items.map((t) => el('p', {}, t))]));
}

function docsPage() {
  const st = S.settings, applies = (r, i) => r === 'all' || (r === 'first' && i === 0);
  const box = (kind, cat, label, a, i) => {
    const key = a?.key || '', mine = files.filter((f) => f.kind === kind && f.applicantKey === key && (kind === 'photo' || f.category === cat)), path = `files.${kind === 'photo' ? 'photo' : cat}${a ? '.' + key : ''}`;
    const need = kind === 'photo' ? applies(st.photo, i) : a ? applies(st.documents.find((d) => d.key === cat).required, i) : st.documents.find((d) => d.key === cat).required !== 'none';
    const who = a ? ` for ${ORD[i].toLowerCase()}` : '', msg = el('p', { role: 'status', class: 'small' });
    const send = async (file) => {
      if (!file) return;
      msg.className = 'small'; msg.textContent = 'Uploading…';
      try {
        const blob = await shrink(file, kind);
        if (blob.size > st.maxFileMb * 1048576) throw { message: `This file is larger than ${st.maxFileMb} MB. Choose a smaller one.` };
        const { file: f } = await api('PUT', `/files?kind=${kind}&category=${encodeURIComponent(cat)}&applicant=${key}`, blob, { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name || 'photo.jpg'), ...(kind === 'photo' ? { 'X-Photo-Consent': photoOk ? 'yes' : '' } : {}) });
        if (kind === 'photo') { files = files.filter((x) => !(x.kind === 'photo' && x.applicantKey === key)); if (previews.has(key)) URL.revokeObjectURL(previews.get(key)); previews.set(key, URL.createObjectURL(blob)); }
        files.push(f); delete errors[path]; draw(false); toast(`${label} uploaded`);
      } catch (e) { if ([404, 409, 410].includes(e.status)) return stopped(e); msg.className = 'err'; msg.textContent = e.message || 'The upload failed. Please try again.'; }
    };
    const remove = async (f) => { try { await api('DELETE', `/files/${f.id}`); files = files.filter((x) => x.id !== f.id); if (kind === 'photo') previews.delete(key); draw(false); toast(`${label} removed`); } catch (e) { toast(e.message); } };
    const picker = (text, attrs) => { const inp = el('input', { type: 'file', class: 'vh', tabIndex: -1, 'aria-hidden': 'true', ...attrs, onchange: (e) => { send(e.target.files[0]); e.target.value = ''; } }); return [inp, el('button', { type: 'button', class: 'btn sm', disabled: kind === 'photo' && !photoOk, 'aria-label': `${text}: ${label}${who}`, onclick: () => inp.click() }, text)]; };
    const title = el('div', {}, el('h3', {}, label, ' ', need && el('span', { class: 'req' }, '(required)')));
    if (kind === 'photo') return el('div', { class: 'docrow' }, title, el('div', { class: 'rowx' }, previews.has(key) ? el('img', { class: 'photo', src: previews.get(key), alt: `Photo${who}` }) : el('div', { class: 'photo' }, mine.length ? 'Photo uploaded' : 'No photo yet'),
      el('div', { class: 'stack sm' }, el('div', { class: 'rowx' }, el('button', { type: 'button', class: 'btn sm primary', disabled: !photoOk, onclick: async () => send(await camera()) }, mine.length ? 'Retake photo' : 'Use camera'), picker(mine.length ? 'Choose another' : 'Choose a photo', { accept: 'image/jpeg,image/png,image/webp' }), mine.length > 0 && el('button', { type: 'button', class: 'linkbtn danger', onclick: () => remove(mine[0]) }, 'Remove')), el('p', { class: 'hint' }, 'A clear, recent, front-facing picture'), msg)), errAt(path));
    return el('div', { class: 'docrow' }, title, mine.length > 0 && el('ul', { class: 'filelist' }, mine.map((f) => el('li', {}, el('span', {}, f.name, ' ', el('span', { class: 'muted small' }, `${Math.max(1, Math.round(f.size / 1024))} KB`)), el('button', { type: 'button', class: 'linkbtn danger', 'aria-label': `Remove ${f.name}`, onclick: () => remove(f) }, 'Remove')))),
      el('div', { class: 'rowx' }, picker(mine.length ? 'Add another file' : 'Choose a file', { accept: '.pdf,image/jpeg,image/png,image/webp' }), picker('Take a picture', { accept: 'image/*', capture: 'environment' })), msg, errAt(path));
  };
  return [el('p', { class: 'muted' }, `PDF, JPG, PNG or WebP, up to ${st.maxFileMb} MB each. PDFs with a password cannot be accepted. Files are stored privately and only authorised MP Developers staff can open them.`), st.retentionNotice && el('p', { class: 'small muted' }, st.retentionNotice),
    el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: photoOk, onchange: (e) => { photoOk = e.target.checked; draw(false); } }), el('span', {}, 'I agree that MP Developers may store the applicants’ photos and print them on this booking form. Every applicant pictured has agreed.')),
    data.applicants.map((a, i) => el('fieldset', {}, el('legend', {}, a.name ? `${ORD[i]}: ${a.name}` : ORD[i]), box('photo', '', 'Photo', a, i), st.documents.filter((d) => d.scope === 'applicant').map((d) => box('document', d.key, d.label, a, i)))),
    st.documents.some((d) => d.scope === 'booking') && el('fieldset', {}, el('legend', {}, 'Other documents'), st.documents.filter((d) => d.scope === 'booking').map((d) => box('document', d.key, d.label)))];
}
// Large phone pictures are made smaller before upload to save mobile data.
async function shrink(file, kind) {
  if (!file.type.startsWith('image/') || (file.size < 1.5e6 && /jpeg|png|webp/.test(file.type))) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }), side = kind === 'photo' ? 1200 : 2600, k = Math.min(1, side / Math.max(bmp.width, bmp.height)), c = el('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob((b) => r(b || file), 'image/jpeg', 0.88));
  } catch { return file; }
}
function camera() {
  return new Promise((done) => {
    let stream, shot = null, facing = 'user';
    const area = el('div', {}), msg = el('p', { role: 'status', class: 'small' }), bar = el('div', { class: 'rowx' });
    const d = el('dialog', { 'aria-label': 'Take a photo', onclose: () => { stop(); d.remove(); } }, el('div', { class: 'stack' }, el('h2', {}, 'Take a photo'), area, msg, bar));
    const stop = () => stream?.getTracks().forEach((t) => t.stop()), end = (v) => { done(v); d.close(); }, b = (t, f, c = '') => el('button', { type: 'button', class: `btn ${c}`, onclick: f }, t);
    d.addEventListener('cancel', () => done(null));
    const fallback = (text) => {
      const inp = el('input', { type: 'file', accept: 'image/*', capture: 'user', class: 'vh', tabIndex: -1, onchange: (e) => end(e.target.files[0] || null) });
      area.replaceChildren(inp); msg.textContent = text; bar.replaceChildren(b('Open phone camera or choose a photo', () => inp.click(), 'primary'), b('Cancel', () => end(null)));
    };
    const live = async () => {
      stop(); shot = null; msg.textContent = 'Starting the camera…'; bar.replaceChildren(b('Cancel', () => end(null)));
      if (!navigator.mediaDevices?.getUserMedia) return fallback('This browser cannot open the camera inside the page.');
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false }); } catch (e) { return fallback(e.name === 'NotAllowedError' ? 'The camera is blocked for this page. Allow it in your browser settings, or use the button below.' : 'No camera was found.'); }
      if (!d.open) return stop();
      const v = el('video', { class: `cam ${facing === 'user' ? 'mirror' : ''}`, autoplay: true, muted: true, 'aria-label': 'Camera view' }); v.setAttribute('playsinline', ''); v.srcObject = stream; area.replaceChildren(v); await v.play().catch(() => {});
      msg.textContent = 'Look straight at the camera with your face in the middle.';
      bar.replaceChildren(b('Take photo', () => {
        // Keep the same 4:5 crop the person sees on screen.
        const w = Math.min(v.videoWidth, v.videoHeight * 0.8), h = w / 0.8, c = el('canvas', { width: Math.round(w), height: Math.round(h) }); c.getContext('2d').drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, w, h);
        c.toBlob((bl) => { shot = new File([bl], 'camera-photo.jpg', { type: 'image/jpeg' }); stop(); area.replaceChildren(el('img', { class: 'cam', src: URL.createObjectURL(bl), alt: 'Your photo' })); msg.textContent = 'Happy with this photo?'; const use = b('Use this photo', () => end(shot), 'primary'); bar.replaceChildren(use, b('Retake', live), b('Cancel', () => end(null))); use.focus(); }, 'image/jpeg', 0.9);
      }, 'primary'), b('Switch camera', () => { facing = facing === 'user' ? 'environment' : 'user'; live(); }), b('Cancel', () => end(null)));
      bar.firstChild.focus();
    };
    document.body.append(d); d.showModal(); live();
  });
}

function reviewPage() {
  const n = normalise(data), u = S.stock, m = S.meta, edit = (i) => el('button', { type: 'button', class: 'linkbtn', 'aria-label': `Change ${STEPS[i].toLowerCase()}`, onclick: () => go(i) }, 'Change');
  const sec = (title, i, ...k) => el('section', { class: 'panel stack' }, el('div', { class: 'rowx between' }, el('h2', {}, title), i > 0 && edit(i)), k);
  const names = (f) => (f.kind === 'photo' ? 'Photo' : S.settings.documents.find((d) => d.key === f.category)?.label) + (f.applicantKey && n.applicants.length > 1 ? ` (${n.applicants.find((a) => a.key === f.applicantKey)?.name || ''})` : '');
  return [el('p', {}, 'Check everything before you submit. You cannot change it afterwards.'),
    sec('Unit and cost', 0, facts([['Project', u.project], ['Sub-project', u.subProject], ['Unit/Flat', u.unitNo], ['Configuration', u.configuration], ['Total cost', u.costs && rupees(u.costs.total)], ['Booking ID', m.leadId], ['Source', m.source], ['Campaign', m.campaign], ['Referral customer', m.referral], ['Telecaller', m.telecaller], ['Sales executive', m.salesExecutive], ['Sales head', m.salesHead], ['Sales commits', m.salesCommits], ['CRM commits', m.crmCommits]])),
    n.applicants.map((a, i) => sec(ORD[i], 1, facts(fieldsOf('applicant').map((f) => [f.label, f.type === 'dob' ? dmy(a[f.name]) : a[f.name]])))),
    sec('Addresses', 2, facts([['Communication', fullAddress(n.communication)], ['Permanent', fullAddress(n.permanent) || 'Not given']])),
    sec('Payment and remarks', 3, Object.values(n.payment).some(Boolean) || n.remarks ? facts([['Mode', n.payment.mode], ['Date', dmy(n.payment.date)], ['Reference', n.payment.reference], ['Amount', n.payment.amount && rupees(n.payment.amount)], ['Remarks', n.remarks]]) : el('p', { class: 'muted' }, 'No payment details given')),
    sec('Documents', 4, files.length ? el('ul', { class: 'filelist' }, files.map((f) => el('li', {}, el('strong', {}, names(f)), el('span', {}, f.name)))) : el('p', { class: 'muted' }, 'No files uploaded')),
    sec('Terms and declaration', 5, el('p', {}, accepted ? 'Accepted' : 'Not accepted yet'))];
}

function draw(focusTop = true, focusPath) {
  const list = Object.entries(errors).filter(([p]) => step === 6 || stepOf(p) === step);
  shell(el('ol', { class: 'progress', 'aria-label': 'Progress' }, STEPS.map((s, i) => el('li', { class: i < step ? 'done' : '', 'aria-current': i === step ? 'step' : undefined }, el('span', {}, s)))),
    el('div', { class: 'stack sm' }, el('p', { class: 'muted small' }, `Step ${step + 1} of ${STEPS.length}`), el('h1', { tabIndex: -1 }, step === 0 ? 'Book your home' : step === 6 ? 'Review and submit' : STEPS[step])),
    list.length > 0 && el('div', { class: 'note bad', role: 'alert' }, el('p', {}, list.length === 1 ? 'One thing needs your attention' : `${list.length} things need your attention`), el('ul', {}, list.slice(0, 12).map(([p, t]) => el('li', {}, el('a', { href: '#', onclick: (e) => { e.preventDefault(); if (stepOf(p) !== step) { step = stepOf(p); draw(false); } const n = document.getElementById('x-' + p.replaceAll('.', '-')); n?.focus(); n?.scrollIntoView({ block: 'center' }); } }, t))))),
    ...[PAGES[step]()].flat(9).filter(Boolean),
    el('footer', { class: 'c-foot' }, el('div', {}, step > 0 ? el('button', { type: 'button', class: 'btn', onclick: () => go(step - 1) }, 'Back') : null, step < 6 ? el('button', { type: 'button', class: 'btn primary', onclick: next }, step === 0 ? 'Start' : 'Save and continue') : el('button', { type: 'button', class: 'btn primary', onclick: busy('Submitting…', submit) }, 'Submit booking form'))));
  if (focusPath) document.getElementById('x-' + focusPath.replaceAll('.', '-'))?.focus();
  else if (focusTop) { scrollTo(0, 0); document.querySelector('h1').focus({ preventScroll: true }); }
}
function go(i) { step = i; dirty = true; save(); draw(); }
function next() {
  const mine = Object.entries(check()).filter(([p]) => stepOf(p) === step);
  errors = Object.fromEntries(mine);
  if (mine.length && step > 0) { draw(false); scrollTo(0, 0); document.querySelector('.note.bad a')?.focus(); return; }
  errors = {}; go(step + 1);
}
async function submit() {
  errors = check();
  if (Object.keys(errors).length) { draw(false); scrollTo(0, 0); document.querySelector('.note.bad a')?.focus(); return; }
  clearTimeout(saveTimer); dirty = false; await saving;
  try { done(await api('POST', '/submit', { data, declaration: accepted, termsVersion: S.termsVersion })); } catch (e) {
    if (e.errors) { errors = e.errors; draw(false); scrollTo(0, 0); } else if ([404, 409, 410].includes(e.status) && e.error !== 'terms_changed') stopped(e);
    else toast(e.message);
  }
}
function done(r) {
  onbeforeunload = null; data = null; previews.clear();
  const c = r.receipt, st = { submitted: ['Received', ''], pending_signature: ['Waiting for signature', 'warn'], signed: ['Signed', 'good'], booked: ['Booking confirmed', 'good'], cancelled: ['Cancelled', 'bad'] }[c.status];
  const out = el('p', { class: 'err', role: 'alert' }), inp = el('input', { autocomplete: 'off', class: c.verifyWith === 'PAN' ? 'upper' : '' });
  shell(el('div', { class: 'stack sm' }, el('h1', { tabIndex: -1 }, c.status === 'cancelled' ? 'This booking was cancelled' : c.status === 'booked' ? 'Your booking is confirmed' : 'We have your booking form'), el('div', {}, tag(...st))),
    facts([['Booking ID', c.bookingNo], ['Project', c.project], ['Sub-project', c.subProject], ['Unit/Flat', c.unitNo], ['Submitted', dt(c.submittedAt)]]),
    c.status !== 'cancelled' && c.status !== 'booked' && note('', 'What happens next', el('ul', {}, c.status === 'pending_signature' ? el('li', {}, 'DocuSign has emailed the applicants. Open that email to sign. If there is more than one applicant, the next person may get theirs only after the first has signed.') : c.signaturePlanned && !c.signature && el('li', {}, 'You may get an email from DocuSign asking you to sign.'), el('li', {}, 'Our team checks your details and payment.'), el('li', {}, 'We will tell you when the booking is confirmed. Until then the unit is not allotted.'))),
    c.download ? el('section', { class: 'panel stack' }, el('h2', {}, c.download === 'signed' ? 'Download your signed copy' : 'Download your copy'), field({ label: `First applicant’s ${c.verifyWith}`, hint: 'We ask because the form contains personal details' }, inp, { required: true }), out, el('div', {}, el('button', { class: 'btn primary', onclick: busy('Preparing…', async () => { out.textContent = ''; try { const f = await api('POST', '/packet', { verify: inp.value }); saveBlob(await f.blob(), fileName(f, 'booking-form.pdf')); } catch (e) { out.textContent = e.message; } }) }, 'Download PDF'))) : c.status === 'submitted' && el('p', { class: 'muted' }, 'Your copy will be ready to download here in a moment. ', el('button', { class: 'linkbtn', onclick: boot }, 'Refresh')),
    contact(r.staff));
  document.querySelector('h1').focus();
}

async function boot() {
  if (!CONFIG.api) return stopped({ message: 'This website is not connected to its server yet.' });
  if (!token) return stopped({ error: 'bad_link', message: 'Open the full link that MP Developers sent you.' });
  try {
    const r = await api('GET', '/link');
    if (r.state === 'submitted') return done(r);
    S = r; files = r.files; const m = r.meta;
    data = r.draft?.data || { applicants: [{ key: newKey(), name: m.customerName, mobile: m.customerMobile, email: m.customerEmail }], communication: { country: 'India', state: 'Tamil Nadu' }, permanent: { country: 'India', state: 'Tamil Nadu' }, sameAddress: true, payment: {}, remarks: '' };
    // PAN is never saved, so a returning customer restarts at the applicants step.
    step = r.draft ? Math.min(r.draft.step, 1) : 0;
    onbeforeunload = (e) => { if (dirty) e.preventDefault(); };
    draw(); if (r.draft && step === 1) toast('Welcome back. Your answers are saved; please enter ID numbers again.');
  } catch (e) { stopped(e); }
}
addEventListener('hashchange', () => location.reload());
boot();
