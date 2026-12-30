// Field list and validation, used by BOTH the browser and the server.
export const OCCUPATIONS = ['Salaried', 'Self-employed', 'Business', 'Professional', 'Retired', 'Homemaker', 'Student', 'Other'];
const WORKING = ['Salaried', 'Self-employed', 'Business', 'Professional', 'Other'];
export const PAYMENT_MODES = ['UPI', 'NEFT', 'RTGS', 'IMPS', 'Cheque', 'Demand draft', 'Credit card', 'Debit card'];

// `locked` fields are always required because the booking cannot work without them.
export const FIELDS = [
  { key: 'applicant.name', label: 'Full name', max: 100, locked: true, hint: 'Exactly as on your identity proof', auto: 'name' },
  { key: 'applicant.careOf', label: 'C/o', max: 100, hint: 'Father, mother, spouse or guardian' },
  { key: 'applicant.mobile', label: 'Mobile number', type: 'tel', max: 20, locked: true, auto: 'tel' },
  { key: 'applicant.altMobile', label: 'Alternate mobile number', type: 'tel', max: 20 },
  { key: 'applicant.email', label: 'Email', type: 'email', max: 150, locked: true, auto: 'email' },
  { key: 'applicant.pan', label: 'PAN', type: 'pan', max: 10, hint: '10 characters, like ABCDE1234F' },
  { key: 'applicant.aadhaar', label: 'Aadhaar number', type: 'aadhaar', max: 14, hint: '12 digits' },
  { key: 'applicant.dob', label: 'Date of birth', type: 'dob', auto: 'bday' },
  { key: 'applicant.occupation', label: 'Occupation', type: 'select', options: OCCUPATIONS },
  { key: 'applicant.company', label: 'Company name', max: 120, when: (a) => WORKING.includes(a.occupation) },
  { key: 'applicant.designation', label: 'Designation', max: 100, when: (a) => WORKING.includes(a.occupation) },
  { key: 'applicant.location', label: 'Location', max: 100, hint: 'Where you live or work now' },
  ...['communication', 'permanent'].flatMap((g) => [
    { key: `${g}.line`, label: 'Door no., street and area', type: 'textarea', max: 250 },
    { key: `${g}.city`, label: 'City or town', max: 80 },
    { key: `${g}.state`, label: 'State', max: 80 },
    { key: `${g}.country`, label: 'Country', max: 60 },
    { key: `${g}.pincode`, label: 'PIN code', type: 'pincode', max: 12 },
  ]),
  { key: 'payment.mode', label: 'Mode of payment', type: 'select', options: PAYMENT_MODES },
  { key: 'payment.date', label: 'Date of payment', type: 'pastdate' },
  { key: 'payment.reference', label: 'Reference number', max: 60, hint: 'UTR, cheque number or transaction ID' },
  { key: 'payment.amount', label: 'Amount paid (₹)', type: 'money', max: 15 },
  { key: 'other.campaign', label: 'Campaign', max: 150, hint: 'The advertisement or offer that brought you to us' },
  { key: 'other.referral', label: 'Referral customer', max: 150, hint: 'The MP Developers customer who referred you' },
  { key: 'other.customRequest', label: 'Customisation request', type: 'textarea', max: 1000, hint: 'Any change you have asked for in your unit' },
  { key: 'other.salesCommits', label: 'Sales commits', type: 'textarea', max: 500, hint: 'Anything our sales team has promised you' },
  { key: 'other.crmCommits', label: 'CRM commits', type: 'textarea', max: 500, hint: 'Anything our customer care (CRM) team has promised you' },
  { key: 'remarks', label: 'Remarks', type: 'textarea', max: 1000 },
];
export const fieldsOf = (group) => FIELDS.filter((f) => f.key.startsWith(group + '.')).map((f) => ({ ...f, name: f.key.slice(group.length + 1) }));

export const DEFAULT_SETTINGS = {
  required: ['applicant.name', 'applicant.mobile', 'applicant.email', 'applicant.pan',
    'communication.line', 'communication.city', 'communication.state', 'communication.country', 'communication.pincode'],
  maxCoApplicants: 2,
  photo: 'none', // none | first | all
  documents: [ // the KYC categories on the reference form
    { key: 'identity', label: 'Aadhaar', scope: 'applicant', required: 'none' },
    { key: 'pan', label: 'PAN card', scope: 'applicant', required: 'first' },
    { key: 'others', label: 'Others', scope: 'booking', required: 'none' },
    { key: 'additional', label: 'Additional uploads', scope: 'booking', required: 'none' },
  ],
  maxFileMb: 8,
  linkHours: 72,
  aadhaarInPacket: 'masked', // masked | full
  drawnSignature: 'all', // none | first | all: signed on screen with a finger, pen or mouse
  signature: 'manual', // DocuSign: off | manual | auto
  signingOrder: 'sequential', // sequential | parallel
  draftRetentionDays: 30,
  cancelledRetentionDays: 0, // 0 = keep until an administrator erases
  contacts: [], // [{ name, phone }] printed under "For Future Queries, Please Contact"
  retentionNotice: '',
};

const D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
const P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
export const aadhaarOk = (s) => /^[2-9]\d{11}$/.test(s) && [...s].reverse().reduce((c, n, i) => D[c][P[i % 8][+n]], 0) === 0;

const isDate = (s) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const d = new Date(s + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === s && s >= '1900-01-01'; };
export const today = (tz = 'Asia/Kolkata') => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());

export function clean(type, v) {
  let s = typeof v === 'string' || typeof v === 'number' ? String(v).normalize('NFC') : '';
  s = type === 'textarea' ? s.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').trim() : s.replace(/\s+/g, ' ').trim();
  if (type === 'pan') return s.replace(/\s/g, '').toUpperCase();
  if (type === 'aadhaar' || type === 'pincode') return s.replace(/[\s-]/g, '');
  if (type === 'email') return s.toLowerCase();
  if (type === 'tel') { s = s.replace(/[\s()-]/g, ''); return /^(\+91|0091|91|0)([6-9]\d{9})$/.test(s) ? s.slice(-10) : s; }
  if (type === 'money') return s.replace(/[₹,\s]/g, '');
  return s;
}

const need = (f) => `Enter ${/^(PAN|PIN|Aadhaar)/.test(f.label) ? f.label : f.label[0].toLowerCase() + f.label.slice(1)}`;
export function checkValue(f, v, ctx = {}) {
  if (!v) return '';
  if (v.length > (f.max || 200)) return `Use ${f.max || 200} characters or fewer`;
  // The packet is printed in a Latin font, and names must match the English spelling on the ID.
  if (/[^\n\u0020-\u007e\u00a0-\u024f\u2010-\u2026\u20b9]/.test(v)) return 'Use English letters, numbers and common punctuation';
  switch (f.type) {
    case 'tel': return /^[6-9]\d{9}$/.test(v) || /^\+(?!91)\d{8,15}$/.test(v) ? '' : 'Enter a 10-digit Indian mobile number, or start with + and the country code';
    case 'email': return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(v) ? '' : 'Enter an email address like name@example.com';
    case 'pan': return /^[A-Z]{5}\d{4}[A-Z]$/.test(v) ? '' : 'PAN has 5 letters, 4 digits and 1 letter, like ABCDE1234F';
    case 'aadhaar': return !/^\d{12}$/.test(v) ? 'Aadhaar has 12 digits' : aadhaarOk(v) ? '' : 'This is not a valid Aadhaar number. One or more digits may be wrong, so compare it with the card';
    case 'dob': return isDate(v) && v < today() ? '' : 'Enter a valid date of birth';
    case 'pastdate': return isDate(v) && v <= today() ? '' : 'Enter a date that is not in the future';
    case 'pincode': return !/^(india)?$/i.test(ctx.country || '') || /^[1-9]\d{5}$/.test(v) ? '' : 'An Indian PIN code has 6 digits';
    case 'money': return /^\d{1,10}(\.\d{1,2})?$/.test(v) && Number(v) > 0 ? '' : 'Enter an amount in rupees, like 50000';
    case 'select': return f.options.includes(v) ? '' : 'Choose one of the options';
    default: return '';
  }
}

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// Returns only known fields, cleaned. Anything else a client sends (unit, price, status...) is dropped here.
export function normalise(input) {
  const src = obj(input);
  const pick = (group, from) => { const o = {}; for (const f of fieldsOf(group)) o[f.name] = clean(f.type, obj(from)[f.name]); for (const f of fieldsOf(group)) if (f.when && !f.when(o)) o[f.name] = ''; return o; };
  const list = Array.isArray(src.applicants) ? src.applicants.slice(0, 6) : [];
  const seen = new Set();
  const applicants = (list.length ? list : [{}]).map((a, i) => {
    let key = typeof obj(a).key === 'string' && /^[a-z0-9]{1,16}$/.test(a.key) ? a.key : `a${i + 1}`;
    while (seen.has(key)) key += 'x';
    seen.add(key);
    return { key, ...pick('applicant', a) };
  });
  const same = src.sameAddress === true;
  const communication = pick('communication', src.communication);
  return { applicants, communication, sameAddress: same, permanent: same ? { ...communication } : pick('permanent', src.permanent), payment: pick('payment', src.payment), other: pick('other', src.other), remarks: clean('textarea', src.remarks) };
}

// `files`: [{ kind, applicantKey, category }]. Returns { 'applicants.0.pan': 'message', ... }
export function validate(data, settings, files = [], ctx = {}) {
  const errors = {};
  const req = new Set([...settings.required, ...FIELDS.filter((f) => f.locked).map((f) => f.key)]);
  const run = (group, value, prefix, extra = {}) => {
    for (const f of fieldsOf(group)) {
      if (f.when && !f.when(value)) continue;
      const v = value[f.name];
      const msg = v ? checkValue(f, v, value) : (req.has(f.key) || extra[f.name]) ? need(f) : '';
      if (msg) errors[`${prefix}.${f.name}`] = msg;
    }
  };
  data.applicants.forEach((a, i) => run('applicant', a, `applicants.${i}`, ctx.signing ? { email: true } : {}));
  if (data.applicants.length - 1 > settings.maxCoApplicants) errors.applicants = `You can add up to ${settings.maxCoApplicants} co-applicants`;
  data.applicants.forEach((a, i) => {
    if (a.pan && !errors[`applicants.${i}.pan`] && data.applicants.findIndex((b) => b.pan === a.pan) < i) errors[`applicants.${i}.pan`] = 'This PAN is already used for another applicant';
  });
  run('communication', data.communication, 'communication');
  if (!data.sameAddress) run('permanent', data.permanent, 'permanent');
  const paying = Object.values(data.payment).some(Boolean);
  run('payment', data.payment, 'payment', paying ? { mode: true, date: true, amount: true } : {});
  run('other', data.other || {}, 'other');
  const rm = data.remarks ? checkValue(FIELDS.at(-1), data.remarks) : req.has('remarks') ? 'Enter remarks' : '';
  if (rm) errors.remarks = rm;
  const applies = (rule, i) => rule === 'all' || (rule === 'first' && i === 0);
  data.applicants.forEach((a, i) => {
    if (applies(settings.drawnSignature, i) && !files.some((f) => f.kind === 'signature' && f.applicantKey === a.key)) errors[`signature.${a.key}`] = `${a.name || 'This applicant'} needs to sign`;
    if (applies(settings.photo, i) && !files.some((f) => f.kind === 'photo' && f.applicantKey === a.key)) errors[`files.photo.${a.key}`] = 'Add a photo of this applicant';
    for (const d of settings.documents) if (d.scope === 'applicant' && applies(d.required, i) && !files.some((f) => f.kind === 'document' && f.category === d.key && f.applicantKey === a.key)) errors[`files.${d.key}.${a.key}`] = `Upload ${d.label} for this applicant`;
  });
  for (const d of settings.documents) if (d.scope === 'booking' && d.required !== 'none' && !files.some((f) => f.kind === 'document' && f.category === d.key)) errors[`files.${d.key}`] = `Upload ${d.label}`;
  return errors;
}

// The team's own Lead ID doubles as the Booking ID.
export const cleanLeadId = (v) => String(v ?? '').trim().replace(/\s+/g, '').toUpperCase();
export const leadIdError = (v) => (!v ? 'Enter the Booking ID (your Lead ID)' : /^[A-Z0-9][A-Z0-9_-]{0,29}$/.test(v) ? '' : 'Use letters, numbers, - and _ only, up to 30 characters');

// Property details come from the stock report and cannot be changed on a link. Sales choose the car park
// type from Masters and type how many. Any other detail is typed only when the report has nothing for that unit.
export const PROPERTY_FIELDS = [['configuration', 'Unit type'], ['builtupArea', 'Built-up area (sq.ft)', 'number'], ['uds', 'UDS (sq.ft)', 'number'], ['floor', 'Floor'], ['facing', 'Facing'], ['carPark', 'Car park type'], ['carParkNos', 'Car park nos.']];
export const PARKING = ['carPark', 'carParkNos']; // always asked on the link
export const fromStock = (unit, k) => !PARKING.includes(k) && Boolean(unit?.[k]); // 0 and empty mean "not in the report"
export function readProperty(input, unit, types = []) { // types: the car park types saved in Masters
  const v = {}, errors = {}, src = input && typeof input === 'object' ? input : {};
  for (const [k, , type] of PROPERTY_FIELDS) {
    if (fromStock(unit, k)) { v[k] = unit[k]; continue; }
    const t = clean('text', src[k]);
    if (!t) { v[k] = type ? null : ''; if (k === 'carPark') errors[k] = 'Choose the car park type'; if (k === 'carParkNos') errors[k] = 'Enter the car park nos., or 0 if there is none'; }
    else if (k === 'carPark' && !types.includes(t)) errors[k] = 'This type is not in the list any more. Choose again.';
    else if (type) { const n = Number(t.replace(/[,\s]/g, '')); if (!Number.isFinite(n) || n < 0 || n > 1e7) errors[k] = 'Enter a number, like 940'; else v[k] = n || null; }
    else { const e = checkValue({ max: 60 }, t); if (e) errors[k] = e; else v[k] = t; }
  }
  return { value: v, errors };
}
// Name lists kept by managers on the Masters page. Sales choose one name from each before creating a link.
export const MASTERS = [['telecaller', 'Telecaller'], ['salesExecutive', 'Sales executive'], ['salesHead', 'Sales head'], ['source', 'Source']];
export const LISTS = [...MASTERS, ['carPark', 'Car park type']]; // every simple list on the Masters page
// "Covered - 1". Links made before the nos. field have only the text that was typed.
export const parking = (stock) => [stock.carPark, stock.carParkNos === '0' ? '' : stock.carParkNos].filter(Boolean).join(' - ');
// Each source has its own sub sources, also kept in Masters. A source whose name starts with "Existing Customer" asks for that customer's name instead.
export const isExisting = (source) => /^existing\s*customer/i.test(source || '');
export function sourceErrors(meta, names) {
  if (!meta.source) return {};
  if (isExisting(meta.source)) return meta.existingCustomer?.trim() ? {} : { existingCustomer: 'Enter the existing customer’s name' };
  const list = names.subSource?.[meta.source] || [];
  return !list.length || list.includes(meta.subSource) ? {} : { subSource: meta.subSource ? 'This name is not in the list any more. Choose again.' : 'Choose the sub source' };
}

// The cost of a unit: typed or confirmed by the sales team when they create a link. GST is worked out on the flat cost.
export const COST_FIELDS = [['netCost', 'Flat cost (₹)', true], ['gstPercent', 'GST (%)', true], ['corpus', 'Corpus (₹)'], ['maintenance', 'Maintenance (₹)']];
export function readCosts(input) {
  const src = input && typeof input === 'object' ? input : {}, value = {}, errors = {};
  for (const [k] of COST_FIELDS) {
    const t = String(src[k] ?? '').replace(/[₹%,\s]/g, ''), n = Number(t);
    if (k === 'netCost' && (!t || n === 0)) errors[k] = 'Enter the flat cost';
    else if (k === 'gstPercent' && !t) errors[k] = 'Enter the GST percentage, or 0 if there is none';
    else if (t && !/^\d{1,11}(\.\d{1,2})?$/.test(t)) errors[k] = k === 'gstPercent' ? 'Enter a percentage, like 5' : 'Enter a number, like 50000';
    else if (k === 'gstPercent' && n > 40) errors[k] = 'Enter the percentage, like 5, not the amount';
    else value[k] = n; // an empty corpus or maintenance is 0
  }
  return { value, errors };
}

export const maskPan = (s) => (s ? s.slice(0, 2) + 'XXXXXX' + s.slice(-2) : '');
export const maskAadhaar = (s) => (s ? 'XXXX XXXX ' + s.slice(-4) : '');
export const rupees = (n) => (n === null || n === undefined || n === '' ? '' : '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 }));
export const dmy = (s) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '');
export const fullAddress = (a) => [a.line, a.city, a.state, a.pincode, a.country].filter(Boolean).join(', ');
const paise = (n) => Math.round(n * 100) / 100;
export function costs(u) {
  if (u.netCost === null || u.netCost === undefined) return null;
  const net = Number(u.netCost);
  if (u.gstPercent === undefined) return { net, total: net, salesPrice: net }; // a stock price on its own
  const gst = paise(net * u.gstPercent / 100), withGst = paise(net + gst);
  return { net, gstPercent: u.gstPercent, gst, withGst, corpus: u.corpus, maintenance: u.maintenance, total: paise(withGst + u.corpus + u.maintenance), salesPrice: net };
}
// Rows to show, the total last. Maintenance is left out when it is 0. Links made before the split have only a total.
export const costLines = (c) => (!c ? [] : c.gst === undefined ? [['Total cost of the unit', c.total]] : [['Flat cost', c.net], [`GST (${c.gstPercent}%)`, c.gst], ['Corpus', c.corpus], ...(c.maintenance ? [['Maintenance', c.maintenance]] : []), ['Total cost', c.total]]);
// Campaign, referral, customisation request and commits: from the customer's form, or from the link if it was made before they moved.
export const otherOf = (meta, data, k) => meta?.[k] || data?.other?.[k] || '';
