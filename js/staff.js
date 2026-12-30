import { CONFIG } from './config.js';
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeApp, initializeAuth, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from './vendor/firebase-auth.js';
import { $app, busy, confirmBox, control, dialog, dt, el, facts, field, fileName, note, saveBlob, tag, toast } from './ui.js';
import { COST_FIELDS, FIELDS, LISTS, MASTERS, PARKING, PROPERTY_FIELDS, cleanLeadId, costLines, costs, dmy, fromStock, isExisting, otherOf, parking, readCosts, readProperty, sourceErrors, leadIdError, fieldsOf, fullAddress, rupees } from '../shared/form.js';

let me = null, info = null, main;
const auth = CONFIG.apiKey ? initializeAuth(initializeApp({ apiKey: CONFIG.apiKey, projectId: CONFIG.projectId, authDomain: `${CONFIG.projectId}.firebaseapp.com` }), { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }) : null;
if (auth && CONFIG.authEmulator) connectAuthEmulator(auth, CONFIG.authEmulator, { disableWarnings: true });
const authError = (e) => ({ 'auth/network-request-failed': 'No connection. Check your internet and try again.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes, or reset your password.', 'auth/user-disabled': 'This account is switched off. Ask your administrator.' }[e.code] || (e.code?.startsWith('auth/') ? 'The email or password is not right.' : e.message));
const here = () => location.hash.split('?')[0];
// Redraws after an action are skipped when the person has already left that page.
const left = (page) => here().replace('#/', '') !== page;
async function api(method, path, body, raw) {
  let r; const at = here();
  try { r = await fetch(`${CONFIG.api}/staff${path}`, { method, headers: { Authorization: `Bearer ${await auth.currentUser?.getIdToken()}`, ...(body && !raw ? { 'Content-Type': 'application/json' } : {}) }, body: raw ? body : body && JSON.stringify(body) }); } catch { throw { message: 'No connection to the server. Check your network and try again.' }; }
  if ((r.headers.get('content-type') || '').includes('json')) { const j = await r.json(); if (!r.ok) { if (j.error === 'signed_out' && me) { me = null; await signOut(auth); login('Please sign in again.'); } throw { ...j, status: r.status }; }
    // The person has moved to another page meanwhile: never let a late answer draw over it.
    if (method === 'GET' && !/^\/(alerts|me|settings)$/.test(path) && at !== here()) return new Promise(() => {});
    return j; }
  return r;
}
const UNIT = { available: ['Available', 'good'], blocked: ['Hold', 'warn'], link_issued: ['Link sent', 'warn'], pending_customer: ['Customer filling form', 'warn'], pending_confirmation: ['To be confirmed', 'warn'], pending_signature: ['Waiting for signature', 'warn'], booked: ['Booked', ''] };
const BOOK = { submitted: ['Submitted', 'warn'], pending_signature: ['Waiting for signature', 'warn'], signed: ['Signed', 'good'], booked: ['Booked', 'good'], cancelled: ['Cancelled', 'off'] };
const LINK = { issued: ['Not opened yet', ''], opened: ['Customer filling form', 'warn'], submitted: ['Submitted', 'good'], expired: ['Expired', 'bad'], revoked: ['Closed', 'off'] };
const ENV = { draft: ['Not sent yet', 'off'], sent: ['Sent', 'warn'], delivered: ['Opened by signer', 'warn'], completed: ['Completed', 'good'], declined: ['Declined', 'bad'], voided: ['Stopped', 'off'] };
const JOB = { pending: ['Waiting', 'warn'], running: ['Working', 'warn'], done: ['Done', 'good'], failed: ['Failed', 'bad'], not_configured: ['Not set up', 'off'] };
const ROLE = { admin: 'Administrator', manager: 'Manager', sales: 'Sales' };
const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const isLead = () => me.role !== 'sales';
const title = (t, ...right) => el('div', { class: 'rowx between' }, el('h1', { tabIndex: -1 }, t), el('div', { class: 'rowx' }, right));
const show = (...k) => main.replaceChildren(el('div', { class: 'stack lg' }, k));
const act = (label, fn, tone = '', busyText = 'Working…') => el('button', { type: 'button', class: `btn sm ${tone}`, onclick: busy(busyText, async () => { try { await fn(); } catch (e) { toast(e.message || 'That did not work'); } }) }, label);
async function download(path) { const r = await api('GET', path); saveBlob(await r.blob(), fileName(r, 'download')); }
const table = (heads, rows, cls = 'cards') => el('div', { class: 'tablewrap' }, el('table', { class: cls }, el('thead', {}, el('tr', {}, heads.map((x) => el('th', { scope: 'col' }, x)))), el('tbody', {}, rows.map((r) => el('tr', {}, r.map((c, i) => el('td', { 'data-l': heads[i] || undefined }, c)))))));

async function enter() { me = (await api('GET', '/me')).user; await start(); }
function login(message) {
  const err = el('p', { class: 'err', role: 'alert' }, message || ''), ok = el('p', { role: 'status', class: 'small' }), v = {}, go = el('button', { class: 'btn primary' }, 'Sign in');
  $app.replaceChildren(el('main', { class: 'login' }, el('form', { class: 'stack', onsubmit: async (e) => {
    e.preventDefault(); err.textContent = ''; ok.textContent = ''; go.disabled = true;
    try { await signInWithEmailAndPassword(auth, (v.email || '').trim(), v.password || ''); await enter(); } catch (x) { if (x.error) await signOut(auth); err.textContent = authError(x); }
    go.disabled = false;
  } }, el('img', { src: 'assets/logo.png', alt: 'MP Developers, Trust Forever', width: 719, height: 475 }), el('h1', {}, 'Booking desk'), field({ label: 'Work email' }, control({ type: 'email', auto: 'username' }, '', (x) => { v.email = x; })), field({ label: 'Password' }, control({ type: 'password' }, '', (x) => { v.password = x; })), err, go,
  el('div', {}, el('button', { type: 'button', class: 'linkbtn', onclick: async () => { err.textContent = ''; if (!v.email) { err.textContent = 'Enter your work email first'; return; } try { await sendPasswordResetEmail(auth, v.email.trim()); } catch (x) { if (!['auth/user-not-found', 'auth/invalid-email'].includes(x.code)) { err.textContent = authError(x); return; } } ok.textContent = 'If this email has an account, a reset link is on its way.'; } }, 'Forgot password?')), ok)));
}
function setPassword(first) {
  const v = {}, err = el('p', { class: 'err', role: 'alert' });
  const form = el('form', { class: 'stack', onsubmit: async (e) => {
    e.preventDefault(); err.textContent = '';
    try {
      if (v.next !== v.again) throw { message: 'The two new passwords do not match' };
      const email = auth.currentUser.email; await signInWithEmailAndPassword(auth, email, v.current || ''); // proves it is really them
      await api('POST', '/password', { next: v.next }); await signInWithEmailAndPassword(auth, email, v.next);
      toast('Password changed'); if (location.hash !== '#/bookings') history.replaceState(null, '', '#/bookings'); await enter();
    } catch (x) { err.textContent = x.code?.startsWith('auth/') ? (x.code === 'auth/network-request-failed' ? authError(x) : 'Your current password is not right') : x.message; }
  } },
    el('h1', { tabIndex: -1 }, first ? 'Choose your own password' : 'Change password'), field({ label: first ? 'Temporary password' : 'Current password' }, control({ type: 'password' }, '', (x) => { v.current = x; })), field({ label: 'New password', hint: 'At least 10 characters' }, control({ type: 'password', auto: 'new-password' }, '', (x) => { v.next = x; })), field({ label: 'New password again' }, control({ type: 'password', auto: 'new-password' }, '', (x) => { v.again = x; })), err, el('button', { class: 'btn primary' }, 'Save password'));
  if (first) $app.replaceChildren(el('main', { class: 'login' }, form)); else main.replaceChildren(el('div', { class: 'login' }, form));
}

async function bookings(params) {
  const q = Object.fromEntries(new URLSearchParams(params)), r = await api('GET', '/bookings?' + new URLSearchParams(q)), any = Object.values(q).some(Boolean);
  const set = (k) => (v) => { q[k] = v; clearTimeout(set.t); set.t = setTimeout(() => { location.hash = '#/bookings?' + new URLSearchParams(Object.entries(q).filter(([, x]) => x)); }, k === 'q' ? 350 : 0); };
  const search = control({}, q.q, set('q')); search.type = 'search';
  show(title('Bookings', el('a', { class: 'btn primary', href: '#/new' }, 'New booking link')),
    el('div', { class: 'filters' }, field({ label: 'Search', hint: '' }, Object.assign(search, { placeholder: 'Booking ID, customer, unit or staff' }), { id: 'q' }), field({ label: 'Status' }, control({ type: 'select', blank: 'All', options: Object.entries(BOOK).map(([k, x]) => [k, x[0]]) }, q.status, set('status'))), field({ label: 'Project' }, control({ type: 'select', blank: 'All', options: r.projects }, q.project, set('project'))), isLead() && field({ label: 'Link created by' }, control({ type: 'select', blank: 'All', options: r.staff.map((s) => [String(s.id), s.name]) }, q.staff, set('staff')))),
    r.bookings.length ? table(['Booking ID', 'Customer', 'Unit', 'Status', 'Created by', 'Submitted'], r.bookings.map((b) => [el('a', { href: `#/bookings/${b.id}` }, el('strong', {}, b.bookingNo)), b.customer, `${b.project}, ${b.subProject}, ${b.unitNo}`, el('span', { class: 'rowx' }, tag(...BOOK[b.status]), b.attention && tag('Check delivery', 'bad')), b.staff, dt(b.submittedAt)]))
      : el('div', { class: 'empty' }, el('h2', {}, any ? 'No bookings match' : 'No bookings yet'), el('p', { class: 'muted' }, any ? 'Try a different search or clear the filters.' : 'Create a link for a customer. Their form appears here once they submit it.'), any ? el('a', { class: 'btn', href: '#/bookings' }, 'Clear filters') : el('a', { class: 'btn primary', href: '#/new' }, 'New booking link')));
  if (q.q !== undefined || document.activeElement === document.body) { if (q.q) { search.focus(); search.setSelectionRange(99, 99); } }
}

async function booking(id) {
  if (left(`bookings/${id}`)) return;
  const r = await api('GET', `/bookings/${id}`), b = r.booking, d = r.details, base = `/bookings/${id}`, again = () => booking(id);
  const f = (kind) => r.files.find((x) => x.kind === kind), pk = f('packet'), sp = f('signed_packet'), env = r.envelopes[0], open = env && !['declined', 'voided'].includes(env.status);
  const canSign = r.signature.mode !== 'off' && b.status === 'submitted' && !open && d;
  const sendSign = async () => {
    const apps = d.data.applicants, seq = apps.map((_, i) => String(i + 1));
    const pick = apps.length > 1 && r.signature.order === 'sequential' ? el('div', { class: 'stack' }, el('p', {}, 'Each person gets the email only after the one before has signed.'), apps.map((_, i) => field({ label: `Signer ${i + 1}` }, control({ type: 'select', options: apps.map((a, j) => [String(j + 1), a.name]) }, seq[i], (v) => { seq[i] = v; })))) : el('p', {}, `DocuSign will email ${apps.map((a) => a.name).join(' and ')}. Only the applicants sign.`);
    if (await dialog('Send for signature?', pick, [{ label: 'Send for signature', value: true, tone: 'primary' }, { label: 'Go back', value: false }])) { await api('POST', `${base}/signature`, { order: seq }); toast('Sending to DocuSign'); setTimeout(again, 1500); }
  };
  show(el('div', { class: 'stack sm' }, el('a', { href: '#/bookings' }, 'All bookings'), title(b.bookingNo, tag(...BOOK[b.status])), el('p', { class: 'muted' }, `${b.project}, ${b.subProject}, ${b.unitNo}. Submitted ${dt(b.submittedAt)}. Link created by ${b.staff}.`)),
    b.erasedAt && note('', 'The personal data in this booking was erased', dt(b.erasedAt)), b.status === 'cancelled' && b.cancelReason && note('warn', 'Cancelled', b.cancelReason), b.intact === false && note('bad', 'This record does not match its original fingerprint', 'Tell your administrator before using it.'),
    el('div', { class: 'cols' }, el('div', { class: 'stack lg' },
      d && [el('section', { class: 'stack' }, el('h2', {}, 'Unit and cost'), facts([['Unit type', d.stock.configuration], ['Built-up area', d.stock.builtupArea && `${d.stock.builtupArea} sq.ft`], ['UDS', d.stock.uds && `${d.stock.uds} sq.ft`], ['Floor', d.stock.floor], ['Facing', d.stock.facing], ['Car park', parking(d.stock)], ['Flat cost in stock', d.listNet && d.stock.costs && d.listNet !== d.stock.costs.net ? `${rupees(d.listNet)} (different)` : ''], ...costLines(d.stock.costs).map(([k, v]) => [k, rupees(v)])])),
        d.data.applicants.map((a, i) => el('section', { class: 'stack' }, el('h2', {}, i ? `Co-applicant${i > 1 ? ' ' + i : ''}` : 'First applicant'), facts(fieldsOf('applicant').map((x) => [x.label, x.type === 'dob' ? dmy(a[x.name]) : a[x.name]])))),
        el('section', { class: 'stack' }, el('h2', {}, 'Addresses and payment'), facts([['Communication address', fullAddress(d.data.communication)], ['Permanent address', fullAddress(d.data.permanent)], ['Payment mode', d.data.payment.mode], ['Payment date', dmy(d.data.payment.date)], ['Reference', d.data.payment.reference], ['Amount', d.data.payment.amount && rupees(d.data.payment.amount)]])),
        (d.data.remarks || fieldsOf('other').some((x) => otherOf(d.meta, d.data, x.name))) && el('section', { class: 'stack' }, el('h2', {}, 'Requests and remarks'), fieldsOf('other').some((x) => d.data.other?.[x.name]) && el('p', { class: 'muted small' }, 'Written by the customer. Check any sales or CRM commits before you confirm the booking.'), facts([...fieldsOf('other').map((x) => [x.label, otherOf(d.meta, d.data, x.name)]), ['Remarks', d.data.remarks]])),
        el('section', { class: 'stack' }, el('h2', {}, 'Booking details'), facts([['Booking date', dmy(d.meta.bookingDate)], ['Telecaller', d.meta.telecaller], ['Sales executive', d.meta.salesExecutive], ['Sales head', d.meta.salesHead], ['Source', d.meta.source], ['Sub source', d.meta.subSource], ['Existing customer name', d.meta.existingCustomer]]))]),
    el('div', { class: 'stack' },
      el('section', { class: 'panel stack' }, el('h2', {}, 'Documents'), sp && act('Download signed copy', () => download(`${base}/files/${sp.id}`), 'primary', 'Downloading…'), pk ? act('Download booking form', () => download(`${base}/files/${pk.id}`), sp ? '' : 'primary', 'Downloading…') : !b.erasedAt && el('p', { class: 'muted' }, 'The booking PDF is not ready yet.'),
        el('ul', { class: 'filelist' }, r.files.filter((x) => ['photo', 'document', 'signature'].includes(x.kind)).map((x) => el('li', {}, el('span', {}, el('strong', {}, x.label), d?.data.applicants.length > 1 && x.applicantKey ? ` (${d.data.applicants.find((a) => a.key === x.applicantKey)?.name})` : ''), el('span', { class: 'rowx' }, el('a', { href: `#/file/${id}/${x.id}`, target: '_blank', rel: 'noopener', 'aria-label': `Open ${x.name}` }, 'Open'), el('button', { class: 'linkbtn', 'aria-label': `Download ${x.name}`, onclick: () => download(`${base}/files/${x.id}`).catch((e) => toast(e.message)) }, 'Download'))))), el('p', { class: 'small muted' }, 'Files are checked for type and content but not virus-scanned. Downloads are recorded.')),
      !b.erasedAt && r.signature.mode !== 'off' && el('section', { class: 'panel stack' }, el('div', { class: 'rowx between' }, el('h2', {}, 'DocuSign'), !r.signature.configured ? tag('Not set up', 'off') : env ? tag(...ENV[env.status]) : tag('Not sent', 'off')),
        !r.signature.configured ? el('p', { class: 'muted' }, 'DocuSign is not connected, so nothing can be sent for signature. An administrator can see what is missing in Settings.') : [env && el('ol', { class: 'steps' }, [...env.signers].sort((x, y) => x.order - y.order).map((s) => el('li', {}, `${r.signature.order === 'sequential' ? s.order + '. ' : ''}${s.name}`))), env?.events.length > 0 && el('p', { class: 'small muted' }, env.events.map((e) => `${ENV[e.status][0]} ${dt(e.at)}`).join('. ')),
          canSign && act(env ? 'Send again' : 'Send for signature', sendSign, 'primary'), open && env.status !== 'completed' && el('div', { class: 'rowx' }, env.envelopeId && act('Check status', async () => { await api('POST', `${base}/signature/sync`); again(); }), act('Stop request', async () => { if (await confirmBox('Stop the signature request?', 'The applicants will no longer be able to sign it. You can send it again later.', 'Stop request', 'danger')) { await api('POST', `${base}/signature/void`); again(); } }, 'danger'))]),
      isLead() && !['cancelled', 'booked'].includes(b.status) && el('section', { class: 'panel stack' }, el('h2', {}, 'Confirm booking'), el('p', { class: 'muted small' }, 'Confirm once the booking amount has been received in the bank. The unit is then marked as booked.'), act('Confirm booking', async () => { if (await confirmBox(`Confirm ${b.bookingNo}?`, `${b.unitNo} will be marked as booked.`, 'Confirm booking')) { await api('POST', `${base}/confirm`); toast('Booking confirmed'); again(); } }, 'primary')),
      r.jobs.length > 0 && !b.erasedAt && el('section', { class: 'panel stack sm' }, el('h2', {}, 'Delivery'), el('ul', { class: 'steps' }, r.jobs.map((j) => el('li', {}, el('div', { class: 'rowx between' }, el('span', {}, j.label), tag(...JOB[j.status])), j.error && el('p', { class: 'small muted' }, `${j.error}${j.status === 'pending' ? '. Trying again automatically.' : ''}`), ['failed', 'not_configured'].includes(j.status) && !(j.type === 'docusign_send' && !canSign && !(open && env.status === 'draft')) && el('div', {}, act('Try again', async () => { await api('POST', `${base}/retry`, { type: j.type }); setTimeout(again, 1500); })))))),
      isLead() && b.status !== 'cancelled' && el('div', {}, act('Cancel booking', async () => { let reason = ''; if (await dialog(`Cancel ${b.bookingNo}?`, el('div', { class: 'stack' }, el('p', {}, `${b.unitNo} becomes available for other customers. Any open signature request is stopped.`), field({ label: 'Reason' }, control({ type: 'textarea', max: 300 }, '', (v) => { reason = v; }), { required: true })), [{ label: 'Cancel booking', value: true, tone: 'danger' }, { label: 'Keep booking', value: false }])) { await api('POST', `${base}/cancel`, { reason }); toast('Booking cancelled'); again(); } }, 'danger')),
      me.role === 'admin' && b.status === 'cancelled' && !b.erasedAt && el('div', {}, act('Erase personal data', async () => { let c = ''; if (await dialog('Erase personal data?', el('div', { class: 'stack' }, el('p', {}, 'This permanently deletes the form, PDFs, photos and documents. It cannot be undone. Copies held by DocuSign are not affected.'), field({ label: `Type ${b.bookingNo} to confirm` }, control({}, '', (v) => { c = v; }))), [{ label: 'Erase permanently', value: true, tone: 'danger' }, { label: 'Keep data', value: false }])) { await api('POST', `${base}/erase`, { confirm: c }); again(); } }, 'danger')))));
  refreshAlerts();
}

const costBox = (c) => (c ? el('dl', { class: 'sum' }, costLines(c).map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, rupees(v))))) : el('p', { class: 'muted' }, 'The total appears here once the flat cost and GST are filled in.'));
const META = [['leadId', 'Booking ID (your Lead ID)'], ['customerName', 'Customer name'], ['customerMobile', 'Customer mobile', 'tel'], ['customerEmail', 'Customer email', 'email'], ['bookingDate', 'Booking date', 'pastdate'], ...MASTERS.map(([k, label]) => [k, label, 'select'])];
async function newLink() {
  const [{ projects }, { masters: names }] = await Promise.all([api('GET', '/projects'), api('GET', '/masters')]), v = { meta: { bookingDate: new Date().toLocaleDateString('en-CA') }, costs: {}, property: {}, hours: info.settings.linkHours };
  let unit = null;
  const open = projects.filter((p) => p.available > 0), noNames = LISTS.filter(([k]) => !names[k].length).map(([, label]) => label.toLowerCase());
  if (!projects.length) return show(title('New booking link'), el('div', { class: 'empty' }, el('h2', {}, 'No stock yet'), el('p', { class: 'muted' }, isLead() ? 'Import your unit list first.' : 'Ask a manager to import the unit list.'), isLead() && el('a', { class: 'btn primary', href: '#/stock' }, 'Go to stock')));
  const pickers = el('div', { class: 'grid' }), pickMsg = el('div'), side = el('div', { class: 'panel stack' }), err = el('p', { class: 'err', role: 'alert' }), metaBox = el('div', { class: 'grid' }), costBoxes = el('div', { class: 'grid' }), propBoxes = el('div', { class: 'stack' }), sums = el('div', { class: 'stack' });
  const drawSums = () => { const c = readCosts(v.costs), ok = !Object.keys(c.errors).length; sums.replaceChildren(costBox(ok ? costs(c.value) : null), unit?.netCost && c.value.netCost && c.value.netCost !== unit.netCost ? note('warn', `Flat cost in stock is ${rupees(unit.netCost)}`, 'Your managers will see this difference. The customer will not.') : ''); };
  // Details in the stock report are shown, not typed. Only the car park type and nos., and anything the report does not have, is a box.
  const drawProps = (errs = {}) => {
    if (!unit) return propBoxes.replaceChildren(el('p', { class: 'muted' }, 'Choose a unit first.'));
    const unitOf = (k, x) => (['builtupArea', 'uds'].includes(k) ? `${x} sq.ft` : x), gaps = PROPERTY_FIELDS.filter(([k]) => !PARKING.includes(k) && !fromStock(unit, k)), box = ([k, label, type]) => field({ label }, control(k === 'carPark' ? { type: 'select', options: names.carPark, blank: '[Select One]' } : { type, max: 60 }, v.property[k], (x) => { v.property[k] = x; }), { required: PARKING.includes(k), error: errs[k], id: `p-${k}` });
    propBoxes.replaceChildren(facts(PROPERTY_FIELDS.filter(([k]) => fromStock(unit, k)).map(([k, label]) => [label.replace(' (sq.ft)', ''), unitOf(k, unit[k])])), el('div', { class: 'grid' }, PROPERTY_FIELDS.filter(([k]) => PARKING.includes(k)).map(box)),
      gaps.length ? el('div', { class: 'stack' }, el('p', { class: 'muted small' }, 'Not in the stock report for this unit. Type it if you know it; an empty box stays blank on the booking form.'), el('div', { class: 'grid' }, gaps.map(box))) : '');
  };
  const drawCosts = (errs = {}) => costBoxes.replaceChildren(...COST_FIELDS.map(([k, label, must]) => field({ label, hint: k === 'gstPercent' ? 'The amount is worked out on the flat cost' : k === 'netCost' ? 'From the stock report. Check it is before GST' : 'Leave empty if there is none' }, control({ type: 'number' }, v.costs[k], (x) => { v.costs[k] = x; drawSums(); }), { required: must, error: errs[k], id: `c-${k}` })));
  const pickUnit = (u) => {
    v.unitId = u?.id; unit = u; v.costs = u?.netCost ? { netCost: String(u.netCost) } : {}; { const had = String(u?.carPark || ''), type = names.carPark.find((n) => n.toLowerCase() === had.toLowerCase()); v.property = { carPark: type || '', carParkNos: /^\d+$/.test(had) ? had : '' }; } drawCosts(); drawSums(); drawProps();
    side.replaceChildren(el('h2', {}, u ? `${u.project}, ${u.unitNo}` : 'Selected unit'), ...(u ? [el('p', { class: 'muted' }, [u.subProject, u.configuration].filter(Boolean).join(', ')), sums] : [el('p', { class: 'muted' }, 'Choose a project, sub-project and unit.')]));
  };
  const put = (id, node) => { const old = pickers.querySelector(`#${id}`)?.closest('.field'); if (old) old.replaceWith(node); else pickers.append(node); };
  const list = (id, label, options, value, on) => { const c = control({ type: 'select', blank: '[Select One]', options }, value, on); c.disabled = !options.length; put(id, field({ label }, c, { required: true, id })); return c; };
  const units = async (sid) => {
    pickUnit(null); pickMsg.replaceChildren(); list('u-unit', 'Unit No.', [], ''); if (!sid) return;
    const r = await api('GET', `/sub-projects/${sid}/units`); if (pickers.querySelector('#u-sub').value !== sid) return; // another one was chosen meanwhile
    list('u-unit', 'Unit No.', r.units.map((u) => [u.id, u.status === 'available' ? u.unitNo : `${u.unitNo} (${UNIT[u.status][0]})`, u.status !== 'available']), '', (id) => pickUnit(r.units.find((u) => u.id === id) || null));
    if (!r.units.some((u) => u.status === 'available')) pickMsg.replaceChildren(note('warn', 'No unit is available here'));
  };
  const subs = async (pid) => {
    pickUnit(null); pickMsg.replaceChildren(); list('u-sub', 'Sub-project', [], ''); list('u-unit', 'Unit No.', [], ''); if (!pid) return;
    const r = await api('GET', `/projects/${pid}/sub-projects`), some = r.subProjects.filter((s) => s.available > 0); if (pickers.querySelector('#u-project').value !== pid) return;
    if (!some.length) return pickMsg.replaceChildren(note('warn', 'No unit is available in this project'));
    const one = some.length === 1 ? some[0].id : ''; list('u-sub', 'Sub-project', some.map((s) => [s.id, `${s.name} (${s.available} available)`]), one, units); if (one) await units(one);
  };
  const safely = (fn) => (x) => fn(x).catch((e) => toast(e.message));
  // What is asked after Source depends on the source: its own sub sources, or the name of the existing customer.
  const afterSource = (errs) => {
    const src = v.meta.source; if (isExisting(src)) return field({ label: 'Existing customer name' }, control({ max: 150 }, v.meta.existingCustomer, (x) => { v.meta.existingCustomer = x; }), { required: true, error: errs.existingCustomer, id: 'm-existingCustomer' });
    const own = names.subSource[src] || [], c = control({ type: 'select', options: own, blank: !src ? 'Choose the source first' : own.length ? '[Select One]' : 'No sub source for this source' }, v.meta.subSource, (x) => { v.meta.subSource = x; }); c.disabled = !own.length;
    return field({ label: 'Sub source' }, c, { required: own.length > 0, error: errs.subSource, id: 'm-subSource' });
  };
  let metaErrs = {};
  const drawMeta = (errs = {}) => { metaErrs = errs; metaBox.replaceChildren(...META.map(([k, label, type]) => field({ label, wide: k === 'leadId', hint: k === 'leadId' ? 'Type your team’s own Lead ID. It is printed on the form, PDF and emails, and cannot be changed later.' : '' }, control({ type, options: type === 'select' ? names[k] : undefined, blank: '[Select One]', max: k === 'leadId' ? 26 : 150 }, v.meta[k], (x) => { v.meta[k] = x; if (k === 'source') { v.meta.subSource = ''; v.meta.existingCustomer = ''; const { source: a, subSource: b, existingCustomer: c, ...rest } = metaErrs; drawMeta(rest); document.getElementById('m-source').focus(); } }), { required: k === 'leadId' || type === 'select', error: errs[k], id: `m-${k}` })), afterSource(errs)); };
  list('u-project', 'Project', open.map((p) => [p.id, `${p.name} (${p.available})`]), '', safely(subs)); list('u-sub', 'Sub-project', [], ''); list('u-unit', 'Unit No.', [], '');
  drawMeta(); pickUnit(null);
  const create = async () => {
    err.textContent = ''; if (!v.unitId) { err.textContent = 'Choose an available unit first'; return; }
    const pe = readProperty(v.property, unit, names.carPark).errors, ce = readCosts(v.costs).errors, me = Object.fromEntries(MASTERS.filter(([k]) => !v.meta[k]).map(([k, label]) => [k, `Choose the ${label.toLowerCase()}`])), wrong = leadIdError(cleanLeadId(v.meta.leadId)); if (wrong) me.leadId = wrong; Object.assign(me, sourceErrors(v.meta, names));
    drawProps(pe); drawCosts(ce); drawMeta(me);
    const first = [...Object.keys(pe).map((k) => 'p-' + k), ...Object.keys(ce).map((k) => 'c-' + k), ...[...META.map(([k]) => k), 'subSource', 'existingCustomer'].filter((k) => me[k]).map((k) => 'm-' + k)];
    if (first.length) { err.textContent = `${count(first.length, 'detail is', 'details are')} still missing or not right`; document.getElementById(first[0]).focus(); return; }
    try { linkReady(await api('POST', '/links', v)); } catch (e) { err.textContent = e.message; drawMeta(e.fields); drawProps(e.fields); drawCosts(e.fields); if (e.error === 'unit_unavailable') await units(pickers.querySelector('#u-sub').value); }
  };
  show(title('New booking link'),
    noNames.length > 0 && note('warn', `Nothing saved yet in Masters for: ${noNames.join(', ')}`, isLead() ? el('p', {}, 'A link needs one from each list. ', el('a', { href: '#/masters' }, 'Add them in Masters')) : 'A link needs one from each list. Ask your manager to add them in Masters.'),
    el('div', { class: 'cols' }, el('div', { class: 'stack lg' },
      el('section', { class: 'stack' }, el('h2', {}, '1. Unit'), pickers, pickMsg),
      el('section', { class: 'stack' }, el('h2', {}, '2. Property details'), el('p', { class: 'muted small' }, 'Taken from the stock report. Choose the car park type and fill in the car park nos. before you create the link.'), propBoxes),
      el('section', { class: 'stack' }, el('h2', {}, '3. Cost'), el('p', { class: 'muted small' }, 'Flat cost is filled in from the stock report. The total adds flat cost, GST, corpus and maintenance. The customer cannot change any of these.'), costBoxes),
      el('section', { class: 'stack' }, el('h2', {}, '4. Booking details'), metaBox)),
    el('div', { class: 'stack' }, side, field({ label: 'Link stays open for' }, control({ type: 'select', options: [...new Set([24, 48, 72, 168, 336, info.settings.linkHours])].sort((a, b) => a - b).map((h) => [String(h), h % 24 ? `${h} hours` : `${h / 24} day${h > 24 ? 's' : ''}`]) }, String(v.hours), (x) => { v.hours = Number(x) || info.settings.linkHours; })), err, el('button', { class: 'btn primary', onclick: busy('Creating…', create) }, 'Create link'), el('p', { class: 'small muted' }, 'The unit is held for this customer until the link expires or you close it.'))));
}
const shareText = (l) => `Hello${l.meta.customerName ? ' ' + l.meta.customerName : ''}, please fill in your booking form for ${l.stock.project}, ${l.stock.unitNo}: ${l.url}`;
const shareRow = (l) => el('div', { class: 'rowx' }, act('Copy link', async () => { try { await navigator.clipboard.writeText(l.url); toast('Link copied'); } catch { await dialog('Copy this link', el('div', { class: 'linkbox' }, l.url), [{ label: 'Close', value: true }]); } }, 'primary'), el('a', { class: 'btn sm', target: '_blank', rel: 'noopener noreferrer', href: `https://wa.me/${/^\d{10}$/.test(l.meta.customerMobile) ? '91' + l.meta.customerMobile : (l.meta.customerMobile || '').replace('+', '')}?text=${encodeURIComponent(shareText(l))}` }, 'WhatsApp'), l.meta.customerEmail && act('Email to customer', async () => { await api('POST', `/links/${l.id}/email`); toast(`Email sent to ${l.meta.customerEmail}`); }, '', 'Sending…'));
function linkReady(l) {
  show(title('Link ready'), el('div', { class: 'panel stack' }, el('h2', {}, `${l.leadId}: ${l.stock.project}, ${l.stock.subProject}, ${l.stock.unitNo}`), el('p', {}, `Send this link only to your customer. It works until ${dt(l.expiresAt)}, and the form comes back to you.`), el('div', { class: 'linkbox' }, l.url), shareRow(l), !info.integrations.email.configured && el('p', { class: 'small muted' }, 'Email is not set up on this server yet, so use Copy or WhatsApp.')), el('div', { class: 'rowx' }, el('a', { class: 'btn', href: '#/links' }, 'See all links'), el('button', { class: 'btn', onclick: () => route() }, 'Create another')));
  document.querySelector('h1').focus();
}
async function links() {
  if (left('links')) return;
  const { links: list } = await api('GET', '/links');
  show(title('Links', el('a', { class: 'btn primary', href: '#/new' }, 'New booking link')), list.length ? table(['Booking ID', 'Unit', 'Customer', 'Status', 'Open until', isLead() ? 'Created by' : 'Created', ''], list.map((l) => {
    const live = ['issued', 'opened'].includes(l.status);
    const renew = (label) => act(label, async () => { const h = await dialog(label, el('p', {}, l.status === 'expired' ? 'The same link will work again with the answers already saved, and the unit is held again with the same cost details.' : 'Count from now.'), [{ label: '1 day', value: 24, tone: 'primary' }, { label: '3 days', value: 72 }, { label: '7 days', value: 168 }, { label: 'Go back', value: 0 }]); if (h) { await api('POST', `/links/${l.id}/renew`, { hours: h }); toast('Link is open'); links(); } });
    return [el('strong', {}, l.leadId), el('span', {}, el('strong', {}, l.stock.unitNo), ` ${l.stock.project}, ${l.stock.subProject}`), l.meta.customerName || '–', tag(...LINK[l.status]), live || l.status === 'expired' ? dt(l.expiresAt) : '–', isLead() ? l.staff : dt(l.createdAt),
      el('div', { class: 'rowx' }, live && [shareRow(l), renew('Give more time'), act('Close link', async () => { if (await confirmBox('Close this link?', 'The customer will not be able to submit the form, and the unit becomes available.', 'Close link', 'danger')) { await api('POST', `/links/${l.id}/revoke`); links(); } }, 'danger')], l.status === 'expired' && !l.purged && renew('Reopen'), l.bookingId && el('a', { class: 'btn sm', href: `#/bookings/${l.bookingId}` }, 'Open booking'))];
  })) : el('div', { class: 'empty' }, el('h2', {}, 'No links yet'), el('p', { class: 'muted' }, 'Links you create for customers are listed here.')));
}

async function stock(params) {
  if (left('stock')) return;
  const q = new URLSearchParams(params), { projects } = await api('GET', '/projects'), pid = projects.some((p) => p.id === q.get('p')) ? q.get('p') : projects[0]?.id, only = ['available', 'blocked'].includes(q.get('show')) ? q.get('show') : '', nav = (p, s, w = only) => { location.hash = `#/stock?p=${p}${s ? '&s=' + s : ''}${w ? '&show=' + w : ''}`; };
  const subs = pid ? (await api('GET', `/projects/${pid}/sub-projects`)).subProjects : [], sid = subs.some((s) => s.id === q.get('s')) ? q.get('s') : subs[0]?.id, list = (sid ? (await api('GET', `/sub-projects/${sid}/units`)).units : []).filter((u) => !only || u.status === only), tally = (x) => [x.available && `${x.available} available`, x.hold && `${x.hold} on hold`].filter(Boolean).join(', ');
  const F = [['project', 'Project'], ['subProject', 'Sub-project'], ['unitNo', 'Unit'], ['configuration', 'Unit type'], ['builtupArea', 'Built-up area (sq.ft)', 'number'], ['uds', 'UDS (sq.ft)', 'number'], ['floor', 'Floor'], ['facing', 'Facing'], ['carPark', 'Car park'], ['netCost', 'Flat cost (₹)', 'number']];
  const edit = async (u = {}) => { const v = { ...u }; delete v.status; for (;;) { const err = v.err; if (!(await dialog(u.id ? `Edit ${u.unitNo}` : 'Add a unit', el('div', { class: 'stack' }, err && note('bad', err), el('div', { class: 'grid' }, F.map(([k, label, type]) => { const c = control({ type }, v[k], (x) => { v[k] = x; }); if (u.id && ['project', 'subProject', 'unitNo'].includes(k)) c.disabled = true; return field({ label }, c); }))), [{ label: 'Save unit', value: true, tone: 'primary' }, { label: 'Cancel', value: false }]))) return; try { const r = await api('POST', '/units', v); toast(r.message || 'Unit saved'); return stock(params); } catch (e) { v.err = e.message; } } };
  const setStatus = (u) => async () => { const to = await dialog(`Status of ${u.unitNo}`, el('p', {}, 'Sold units disappear from this list. Importing the stock report again brings a unit back if the report says it is available.'), Object.entries({ available: 'Available', blocked: 'Hold', booked: 'Sold' }).filter(([k]) => k !== u.status).map(([value, label]) => ({ value, label })).concat({ label: 'Go back', value: null })); if (to) { await api('POST', `/units/${u.id}/status`, { status: to }); stock(params); } };
  show(title('Stock', isLead() && [act('Add unit', () => edit(subs.length ? { project: projects.find((p) => String(p.id) === pid).name, subProject: subs.find((s) => String(s.id) === sid)?.name } : {})), el('button', { class: 'btn sm primary', onclick: importBox }, 'Import file')]),
    projects.length ? [el('div', { class: 'grid' }, field({ label: 'Project' }, control({ type: 'select', options: projects.map((p) => [p.id, `${p.name} (${tally(p)})`]) }, pid, (v) => nav(v))), field({ label: 'Sub-project' }, control({ type: 'select', options: subs.map((s) => [s.id, `${s.name} (${tally(s)})`]) }, sid, (v) => nav(pid, v))), field({ label: 'Show' }, control({ type: 'select', blank: 'Available and Hold', options: [['available', 'Available only'], ['blocked', 'Hold only']] }, only, (v) => nav(pid, sid, v)))),
      list.length ? table(['Unit', 'Unit type', 'Built-up area', 'UDS', 'Floor', 'Facing', 'Car park', 'Flat cost', 'Status', ...(isLead() ? [''] : [])], list.map((u) => [el('strong', {}, u.unitNo), u.configuration || '–', u.builtupArea ? `${u.builtupArea} sq.ft` : '–', u.uds ? `${u.uds} sq.ft` : '–', u.floor || '–', u.facing || '–', u.carPark || '–', rupees(u.netCost) || '–', tag(...UNIT[u.status]), ...(isLead() ? [el('div', { class: 'rowx' }, act('Edit', () => edit(u)), ['available', 'blocked', 'booked'].includes(u.status) && act('Status', setStatus(u)))] : [])])) : el('div', { class: 'empty' }, el('h2', {}, only === 'available' ? 'No available units here' : only ? 'No units on hold here' : 'No available or hold units here'), el('p', { class: 'muted' }, 'Try another project or sub-project.'))]
      : el('div', { class: 'empty' }, el('h2', {}, 'No available or hold units'), el('p', { class: 'muted' }, isLead() ? 'Import your Sales & Stock Summary report (.xlsx or .csv).' : 'Ask a manager to import the unit list.'), isLead() && el('button', { class: 'btn primary', onclick: importBox }, 'Import file')));
}
async function importBox() {
  const out = el('div', { class: 'stack', role: 'status' }), inp = el('input', { type: 'file', accept: '.xlsx,.csv' });
  let file = null, okBtn = null;
  inp.onchange = async () => {
    file = inp.files[0]; if (!file) return; out.replaceChildren(el('p', {}, 'Checking the file…'));
    try { const r = await api('POST', '/stock/import', file, true); okBtn = r.valid > 0 && !r.errorCount;
      out.replaceChildren(note(r.errorCount ? 'bad' : 'good', r.errorCount ? `${count(r.errorCount, 'row needs', 'rows need')} fixing. Nothing has been imported.` : `${count(r.valid, 'unit is', 'units are')} ready to import`, r.errors.length ? el('ul', {}, r.errors.slice(0, 8).map((e) => el('li', {}, `Row ${e.line}: ${e.message}`))) : 'Sold units are read but not shown. Units held by a link or booking here keep their status.'), r.missing.length ? note('warn', `Not found in this file: ${r.missing.join(', ')}`, 'These will stay blank unless they are already saved. If your file has them, check the column names against the template.') : '', r.unknownStatus.length ? note('warn', `Status not recognised: ${r.unknownStatus.join(', ')}`, 'These units are imported as Hold, so they cannot be sold by mistake. A manager can change them.') : '', r.ignored.length ? el('p', { class: 'small muted' }, `Columns not used: ${r.ignored.join(', ')}`) : '', okBtn ? el('div', {}, el('button', { type: 'button', class: 'btn primary', onclick: busy('Importing…', async () => { try { const x = await api('POST', '/stock/import?commit=1', file, true); toast(`${x.added} added, ${x.updated} updated`); document.querySelector('dialog').close(); route(); } catch (e) { out.replaceChildren(note('bad', e.message)); } }) }, `Import ${count(r.valid, 'unit')}`)) : '');
    } catch (e) { out.replaceChildren(note('bad', e.message)); }
  };
  await dialog('Import stock', el('div', { class: 'stack' }, el('p', {}, 'Choose an .xlsx or .csv file. It is checked first, and nothing changes until you confirm. ', el('a', { href: 'samples/stock-template.csv' }, 'Download the template')), field({ label: 'Stock file' }, inp), out), [{ label: 'Close', value: null }]);
}

async function masters() {
  if (left('masters')) return;
  let { masters: all } = await api('GET', '/masters'), src = '', drawSub;
  const section = ([key, label]) => {
    const sub = key === 'subSource', box = el('section', { class: 'panel stack' });
    const draw = (focus) => {
      const sources = all.source.filter((s) => !isExisting(s)); if (sub && !sources.includes(src)) src = '';
      const names = sub ? all.subSource[src] || [] : all[key], ready = !sub || src;
      let text = ''; const err = el('p', { class: 'err', role: 'alert' }), input = control({ type: 'textarea', max: 20000 }, '', (x) => { text = x; });
      const change = async (path, body, done) => { err.textContent = ''; try { const r = await api('POST', `/masters/${key}${path}`, sub ? { ...body, source: src } : body); all = r.masters; draw(true); if (key === 'source') drawSub(); toast(done(r.changed)); } catch (e) { err.textContent = e.message; } };
      box.replaceChildren(...[el('div', { class: 'rowx between' }, el('h2', {}, label), ready && el('span', { class: 'muted small' }, count(names.length, 'name'))),
        key === 'source' && el('p', { class: 'small muted' }, 'If a source starts with “Existing Customer”, sales type that customer’s name instead of choosing a sub source.'),
        sub && (sources.length ? field({ label: 'For which source?' }, control({ type: 'select', options: sources.map((s) => [s, `${s} (${all.subSource[s]?.length || 0})`]) }, src, (x) => { src = x; draw(); document.getElementById('sub-for').focus(); }), { id: 'sub-for' }) : el('p', { class: 'muted' }, 'Add your sources first.')),
        ...(!ready ? [] : [names.length ? el('ul', { class: 'filelist names' }, names.map((n) => el('li', {}, el('span', {}, n), el('button', { type: 'button', class: 'linkbtn danger', 'aria-label': `Remove ${n} from ${label}`, onclick: async () => { if (await confirmBox(`Remove ${n}?`, `It can no longer be chosen for new links.${key === 'source' && all.subSource[n]?.length ? ' Its sub sources are removed too.' : ''} Links and bookings that already use it do not change.`, 'Remove', 'danger')) await change('/remove', { remove: n }, () => `${n} removed`); } }, 'Remove')))) : el('p', { class: 'muted' }, 'No names yet'),
          field({ label: sub ? `Add sub sources for ${src}` : `Add to ${label.toLowerCase()}`, hint: 'One name on each line. You can paste a column from Excel.' }, input), err,
          el('div', {}, el('button', { type: 'button', class: 'btn sm primary', onclick: busy('Adding…', () => change('', { add: text.split(/[\r\n\t]+/) }, (n) => (n ? `${count(n, 'name')} added` : 'Already in the list'))) }, 'Add'))])].filter(Boolean));
      if (focus) input.focus();
    };
    if (sub) drawSub = draw; draw(); return box;
  };
  show(title('Masters'), el('p', { class: 'muted' }, 'The lists your sales team can choose from when they create a booking link. Telecaller, sales executive, sales head, source and car park type each need at least one entry.'), el('div', { class: 'pair' }, [...MASTERS, ['subSource', 'Sub source'], ...LISTS.slice(MASTERS.length)].map(section)));
}

async function users() {
  if (left('users')) return;
  const { users: list } = await api('GET', '/users'), secret = (who, p) => dialog('Temporary password', el('div', { class: 'stack' }, el('p', {}, `Give this to ${who} privately. It is shown only once, and they must change it at first sign-in.`), el('div', { class: 'linkbox' }, p)), [{ label: 'Done', value: true, tone: 'primary' }]);
  const add = async () => { const v = { role: 'sales' }; for (;;) { if (!(await dialog('Add a staff member', el('div', { class: 'stack' }, v.err && note('bad', v.err), field({ label: 'Name' }, control({}, v.name, (x) => { v.name = x; })), field({ label: 'Work email', hint: 'Booking notifications go here' }, control({ type: 'email' }, v.email, (x) => { v.email = x; })), field({ label: 'Mobile', hint: 'Customers see this if their link has a problem' }, control({ type: 'tel' }, v.mobile, (x) => { v.mobile = x; })), field({ label: 'Role', hint: 'Sales sees only their own links and bookings' }, control({ type: 'select', options: Object.entries(ROLE) }, v.role, (x) => { v.role = x; }))), [{ label: 'Add', value: true, tone: 'primary' }, { label: 'Cancel', value: false }]))) return; try { const r = await api('POST', '/users', v); await secret(v.name, r.temporaryPassword); return users(); } catch (e) { v.err = e.message; } } };
  const role = async (u) => { let x = u.role; if (await dialog(`Role for ${u.name}`, field({ label: 'Role' }, control({ type: 'select', options: Object.entries(ROLE) }, x, (v) => { x = v; })), [{ label: 'Save', value: true, tone: 'primary' }, { label: 'Cancel', value: false }])) { await api('PATCH', `/users/${u.id}`, { role: x }); users(); } };
  show(title('Users', act('Add staff member', add, 'primary')), table(['Name', 'Email', 'Role', 'Status', ''], list.map((u) => [el('strong', {}, u.name), u.email, ROLE[u.role], u.active ? (u.mustChange ? tag('Not signed in yet', 'warn') : tag('Active', 'good')) : tag('Switched off', 'off'), u.id === me.id ? el('span', { class: 'muted' }, 'You') : el('div', { class: 'rowx' }, act('Role', () => role(u)), u.active ? act('Reset password', async () => { if (await confirmBox(`Reset ${u.name}'s password?`, 'They will be signed out and need the new temporary password.', 'Reset password')) { const r = await api('PATCH', `/users/${u.id}`, { resetPassword: true }); await secret(u.name, r.temporaryPassword); } }) : null, act(u.active ? 'Switch off' : 'Switch on', async () => { await api('PATCH', `/users/${u.id}`, { active: !u.active }); users(); }, u.active ? 'danger' : ''))])));
}

async function settings() {
  if (left('settings')) return;
  const at = here(); info = await api('GET', '/settings'); if (at !== here()) return; const s = structuredClone(info.settings), g = info.integrations, REQ = [['none', 'Optional'], ['first', 'Required for first applicant'], ['all', 'Required for every applicant']];
  const GROUP = { applicant: 'Applicant', communication: 'Communication address', permanent: 'Permanent address', payment: 'Payment', other: 'Other details', remarks: 'Remarks' }, docBox = el('div', { class: 'stack' }), err = el('p', { class: 'err', role: 'alert' });
  const drawDocs = () => docBox.replaceChildren(...s.documents.map((d, i) => el('div', { class: 'grid' }, field({ label: 'Document' }, control({}, d.label, (v) => { d.label = v; })), field({ label: 'Asked for' }, control({ type: 'select', options: [['applicant', 'Each applicant'], ['booking', 'The booking']] }, d.scope, (v) => { d.scope = v; })), field({ label: 'Requirement' }, control({ type: 'select', options: REQ }, d.required, (v) => { d.required = v; })), el('div', {}, el('button', { type: 'button', class: 'linkbtn danger', onclick: () => { s.documents.splice(i, 1); drawDocs(); } }, `Remove ${d.label || 'document'}`)))), el('div', {}, el('button', { type: 'button', class: 'btn sm', onclick: () => { s.documents.push({ label: '', scope: 'applicant', required: 'none' }); drawDocs(); } }, 'Add document type')));
  drawDocs();
  const pick = (k, label, options, hint) => field({ label, hint }, control({ type: 'select', options }, s[k], (v) => { s[k] = v; })), num = (k, label, hint) => field({ label, hint }, control({ type: 'number' }, s[k], (v) => { s[k] = v; }));
  const status = (name, on, text, ...more) => el('li', {}, el('div', { class: 'rowx between' }, el('strong', {}, name), on ? tag('Set up', 'good') : tag('Not set up', 'off')), el('p', { class: 'small muted' }, text), ...more), d = g.docusign;
  show(title('Settings'), el('section', { class: 'panel stack' }, el('h2', {}, 'Connections'), el('p', { class: 'small muted' }, 'These come from booking-config.json on the computer you deploy from. Passwords and keys are never shown here.'), el('ul', { class: 'steps' },
    status('Email', g.email.configured, g.email.configured ? 'Notifications are sent by email and shown in this site.' : 'Staff still see alerts in this site. Fill in the email section to send email.', g.email.configured && el('div', {}, act('Send me a test email', async () => { await api('POST', '/settings/test/email'); toast('Test email sent to you'); }))),
    status('DocuSign', d.configured, d.configured ? `Connected settings are for ${d.environment}. ${d.webhook ? 'Status updates arrive automatically.' : 'Status is checked every 15 minutes. Add a connectHmacKeys value for instant updates.'}` : `Missing: ${d.missing.join(', ')}`, d.configured && el('div', { class: 'rowx' }, act('Test connection', async () => { await api('POST', '/settings/test/docusign'); toast('DocuSign sign-in works'); }), el('a', { class: 'btn sm', href: d.consentUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Give one-time consent'))))),
  el('section', { class: 'stack' }, el('h2', {}, 'Required fields'), el('div', { class: 'grid' }, Object.entries(GROUP).map(([k, label]) => el('fieldset', {}, el('legend', { class: 'small' }, label), FIELDS.filter((f) => f.key === k || f.key.startsWith(k + '.')).map((f) => el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: f.locked || s.required.includes(f.key), disabled: f.locked, onchange: (e) => { s.required = e.target.checked ? [...s.required, f.key] : s.required.filter((x) => x !== f.key); } }), f.label + (f.locked ? ' (always)' : ''))))))),
  el('section', { class: 'stack' }, el('h2', {}, 'Photos and documents'), el('div', { class: 'grid' }, pick('photo', 'Customer photo', REQ), num('maxFileMb', 'Largest file (MB)', '1 to 15'), num('maxCoApplicants', 'Most co-applicants', '0 to 5')), docBox),
  el('section', { class: 'stack' }, el('h2', {}, 'Booking form'), el('div', { class: 'grid' }, num('linkHours', 'Links stay open for (hours)', 'Staff can change this for each link'), pick('aadhaarInPacket', 'Aadhaar in the PDF', [['masked', 'Last 4 digits only'], ['full', 'Full number']]), pick('drawnSignature', 'Sign on screen', [['all', 'Every applicant signs'], ['first', 'Only the first applicant signs'], ['none', 'Off']], 'Finger, pen or mouse, before submitting'), pick('signature', 'DocuSign', [['off', 'Off'], ['manual', 'Staff choose when to send'], ['auto', 'Send as soon as the form is submitted']]), pick('signingOrder', 'DocuSign signing order', [['sequential', 'One after another'], ['parallel', 'All at the same time']]))),
  el('section', { class: 'stack' }, el('h2', {}, 'Keeping and deleting data'), el('div', { class: 'grid' }, num('draftRetentionDays', 'Delete unfinished forms after (days)', 'Counted from when the link closed'), num('cancelledRetentionDays', 'Erase cancelled bookings after (days)', '0 keeps them until an administrator erases them')), field({ label: 'Privacy note shown on the upload page', type: 'textarea' }, control({ type: 'textarea', max: 500 }, s.retentionNotice, (v) => { s.retentionNotice = v; }))),
  err, el('div', {}, el('button', { class: 'btn primary', onclick: busy('Saving…', async () => { err.textContent = ''; try { await api('PUT', '/settings', s); toast('Settings saved'); settings(); } catch (e) { err.textContent = e.message; } }) }, 'Save settings')));
}
async function audit() { const { audit: a } = await api('GET', '/audit'); show(title('Activity log'), table(['When', 'Who', 'Action', 'Record', 'Detail'], a.map((x) => [dt(x.at), x.actorName, x.action.replace(/[._]/g, ' '), x.entity, x.detail]))); }

let alertBox;
async function refreshAlerts() {
  const r = await api('GET', '/alerts').catch(() => null); if (!r || !alertBox) return;
  const list = el('div', { hidden: true }, r.alerts.length ? r.alerts.map((a) => el('a', { href: `#/bookings/${a.bookingId}`, class: a.readAt ? '' : 'unread' }, a.text, el('span', { class: 'small muted', }, ` ${dt(a.at)}`))) : el('p', { class: 'muted' }, 'No alerts yet'));
  alertBox.replaceChildren(el('button', { class: 'btn sm', 'aria-expanded': 'false', onclick: (e) => { list.hidden = !list.hidden; e.currentTarget.setAttribute('aria-expanded', String(!list.hidden)); if (!list.hidden && r.unread) api('POST', '/alerts/read').then(() => { r.unread = 0; }); } }, r.unread ? `Alerts (${r.unread})` : 'Alerts'), list);
}
const NAV = [['bookings', 'Bookings'], ['links', 'Links'], ['stock', 'Stock'], ['masters', 'Masters', 'lead'], ['users', 'Users', 'admin'], ['settings', 'Settings', 'admin'], ['audit', 'Activity', 'admin']];
// Opened from a document row in the booking PDF. Works only for signed-in staff who may see that booking.
async function openFile(id, fileId) {
  show(title('Opening document…'));
  const r = await api('GET', `/bookings/${id}/files/${fileId}`), blob = await r.blob(), url = URL.createObjectURL(blob), name = fileName(r, 'document'), pdf = blob.type.startsWith('application/pdf');
  show(title(name, el('a', { class: 'btn primary', href: url, download: name }, 'Download'), el('a', { class: 'btn', href: `#/bookings/${id}` }, 'Open the booking')), pdf ? el('p', {}, 'If the document does not appear, use Download.') : el('img', { class: 'docview', src: url, alt: name }));
  if (pdf) location.assign(url);
}
const PAGES = { bookings, new: newLink, links, stock, masters, users, settings, audit, password: () => setPassword(false) };
async function route() {
  if (!me || me.mustChange) return;
  const [path, params] = location.hash.slice(2).split('?'), [name = 'bookings', id, fileId] = path.split('/'), page = name === 'file' && fileId ? () => openFile(id, fileId) : name === 'bookings' && id ? () => booking(id) : PAGES[name] || bookings;
  document.querySelectorAll('.s-head nav a').forEach((a) => (a.dataset.k === (name || 'bookings') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const list = alertBox?.querySelector('div'); if (list) list.hidden = true;
  const typing = document.activeElement?.id === 'q';
  try { await page(params); if (!typing) { scrollTo(0, 0); main.querySelector('h1')?.focus({ preventScroll: true }); } } catch (e) { if (me) show(note('bad', e.message || 'This page could not be opened'), el('div', {}, el('button', { class: 'btn', onclick: route }, 'Try again'))); if (!e.message) console.error(e); }
}
async function start() {
  if (me.mustChange) return setPassword(true);
  info = await api('GET', '/settings');
  main = el('main', { class: 's-main' }, el('p', { class: 'loading' }, 'Loading…')); alertBox = el('div', { class: 'alerts' });
  $app.replaceChildren(el('header', { class: 's-head' }, el('div', { class: 'top' }, el('img', { src: 'assets/logo.png', alt: 'MP Developers', width: 719, height: 475 }), el('nav', { 'aria-label': 'Main' }, NAV.filter(([, , r]) => !r || r === me.role || (r === 'lead' && isLead())).map(([k, t]) => el('a', { href: `#/${k}`, 'data-k': k }, t))), el('div', { class: 'rowx' }, alertBox, el('a', { class: 'btn sm', href: '#/password' }, me.name), el('button', { class: 'linkbtn', onclick: async () => { me = null; await signOut(auth); location.hash = ''; login(); } }, 'Sign out')))), main);
  refreshAlerts(); route();
}
setInterval(() => { if (me && !me.mustChange && !document.hidden && alertBox?.querySelector('div')?.hidden !== false) refreshAlerts(); }, 60000);
addEventListener('hashchange', route);
// An error goes away as soon as the person starts correcting that field.
addEventListener('input', (e) => { if (e.target.getAttribute?.('aria-invalid') === 'true') { e.target.removeAttribute('aria-invalid'); e.target.closest('.field')?.querySelector('.err')?.remove(); } });
if (!auth) $app.replaceChildren(el('main', { class: 'login stack' }, el('h1', {}, 'Not connected yet'), el('p', {}, 'Run firebase/setup.js, then upload the website folder again. The README has the steps.')));
else { const stop = onAuthStateChanged(auth, (u) => { stop(); if (u) enter().catch((e) => { if (e.error) signOut(auth); login(e.message); }); else login(); }); }
