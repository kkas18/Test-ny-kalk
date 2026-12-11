/* ============================================================
   CIFRA — Precision Calculator
   UI layer. The calculation engine lives in js/engine.js.
   ============================================================ */
'use strict';

(() => {

const APP_VERSION = '1.1.0';
const E = window.CifraEngine;
const { MINUS, THIN } = E;

/* ---------------- Utilities ---------------- */
const $ = (s) => document.querySelector(s);
const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const PLAIN_NUM = /^(?:\d+\.?\d*|\.\d+)$/;

/* ---------------- Localization ---------------- */
const STRINGS = {
  en: {
    'err.syntax': 'Invalid expression',
    'err.divZero': 'Cannot divide by zero',
    'err.factInt': 'Factorial needs a whole number',
    'err.factBig': 'Factorial is too large',
    'err.tanUndef': 'Undefined for this angle',
    'err.domainTrig': 'Value must be between ' + MINUS + '1 and 1',
    'err.logDomain': 'Logarithm needs a positive number',
    'err.sqrtNeg': 'Root of a negative number',
    'err.notReal': 'Result is not a real number',
    'err.overflow': 'Result is too large',
    'toast.memCleared': 'Memory cleared',
    'toast.nothingToStore': 'Nothing to store yet',
    'toast.memory': 'Memory: {v}',
    'toast.copied': 'Result copied',
    'toast.copyUnavailable': 'Copy is not available',
    'toast.inserted': 'Result inserted',
    'toast.restored': 'Expression restored',
    'toast.histCleared': 'History cleared',
    'toast.entryDeleted': 'Entry deleted',
    'toast.undo': 'Undo',
    'toast.theme': 'Theme: {v}',
    'toast.soundOn': 'Key sounds on',
    'toast.soundOff': 'Key sounds off',
    'toast.installing': 'Installing Cifra',
    'toast.installed': 'Cifra installed',
    'toast.update': 'Update ready',
    'toast.refresh': 'Refresh',
    'toast.online': 'Back online',
    'toast.offline': 'You are offline. Everything still works.',
    'toast.tip': 'Tip: tap the result to copy it',
    'theme.auto': 'Auto (system)', 'theme.dark': 'Dark', 'theme.light': 'Light',
    'day.today': 'Today', 'day.yesterday': 'Yesterday',
    'mode.standard': 'Standard',
    'net.ready': 'Offline ready', 'net.offline': 'Working offline',
    'net.local': 'Local mode', 'net.online': 'Online mode',
    'hist.title': 'History', 'hist.clear': 'Clear all',
    'hist.emptyTitle': 'No calculations yet',
    'hist.emptyBody': 'Results will appear here as you calculate, ready to reuse with a tap.',
    'hist.foot': 'Tap a result to insert it · Tap an expression to edit · Swipe a row left to delete',
    'hist.dialog': 'Calculation history',
    'aria.editExpr': 'Edit expression', 'aria.insertResult': 'Insert result', 'aria.copyResult': 'Copy result',
    'aria.install': 'Install Cifra', 'aria.soundOn': 'Sound on', 'aria.soundOff': 'Sound off',
    'aria.history': 'Open history', 'aria.display': 'Calculator display',
    'aria.current': 'Current value. Tap to copy.', 'aria.sci': 'Toggle scientific keys',
    'aria.angle': 'Angle unit', 'aria.memory': 'Memory', 'aria.keypad': 'Keypad',
    'aria.mc': 'Memory clear', 'aria.mr': 'Memory recall', 'aria.mplus': 'Memory add', 'aria.mminus': 'Memory subtract',
    'aria.memChip': 'Insert memory value', 'aria.result': 'Result: {v}',
    'title.install': 'Install app', 'title.sound': 'Key sounds', 'title.theme': 'Theme', 'title.history': 'History',
    'key.ac': 'All clear', 'key.back': 'Backspace', 'key.pct': 'Percent', 'key.div': 'Divide',
    'key.mul': 'Multiply', 'key.sub': 'Subtract', 'key.add': 'Add', 'key.neg': 'Toggle sign',
    'key.dot': 'Decimal point', 'key.eq': 'Equals',
    'key.inv': 'Inverse functions', 'key.sin': 'Sine', 'key.cos': 'Cosine', 'key.tan': 'Tangent',
    'key.sqrt': 'Square root', 'key.pow2': 'Square', 'key.pow': 'Power', 'key.ln': 'Natural logarithm',
    'key.log': 'Logarithm base 10', 'key.fact': 'Factorial', 'key.lparen': 'Open parenthesis',
    'key.rparen': 'Close parenthesis', 'key.pi': 'Pi', 'key.euler': 'Euler number', 'key.recip': 'Reciprocal',
    'noscript': 'Cifra requires JavaScript to run. Please enable it in your browser settings.'
  },
  nb: {
    'err.syntax': 'Ugyldig uttrykk',
    'err.divZero': 'Kan ikke dele på null',
    'err.factInt': 'Fakultet krever et heltall',
    'err.factBig': 'Fakultetet er for stort',
    'err.tanUndef': 'Udefinert for denne vinkelen',
    'err.domainTrig': 'Verdien må være mellom ' + MINUS + '1 og 1',
    'err.logDomain': 'Logaritme krever et positivt tall',
    'err.sqrtNeg': 'Rot av et negativt tall',
    'err.notReal': 'Resultatet er ikke et reelt tall',
    'err.overflow': 'Resultatet er for stort',
    'toast.memCleared': 'Minnet er tømt',
    'toast.nothingToStore': 'Ingenting å lagre ennå',
    'toast.memory': 'Minne: {v}',
    'toast.copied': 'Resultat kopiert',
    'toast.copyUnavailable': 'Kopiering er ikke tilgjengelig',
    'toast.inserted': 'Resultat satt inn',
    'toast.restored': 'Uttrykk hentet tilbake',
    'toast.histCleared': 'Historikken er tømt',
    'toast.entryDeleted': 'Oppføring slettet',
    'toast.undo': 'Angre',
    'toast.theme': 'Tema: {v}',
    'toast.soundOn': 'Tastelyd på',
    'toast.soundOff': 'Tastelyd av',
    'toast.installing': 'Installerer Cifra',
    'toast.installed': 'Cifra er installert',
    'toast.update': 'Ny versjon klar',
    'toast.refresh': 'Oppdater',
    'toast.online': 'Tilkoblet igjen',
    'toast.offline': 'Du er frakoblet. Alt fungerer fortsatt.',
    'toast.tip': 'Tips: trykk på resultatet for å kopiere det',
    'theme.auto': 'Auto (system)', 'theme.dark': 'Mørkt', 'theme.light': 'Lyst',
    'day.today': 'I dag', 'day.yesterday': 'I går',
    'mode.standard': 'Standard',
    'net.ready': 'Klar for bruk uten nett', 'net.offline': 'Jobber uten nett',
    'net.local': 'Lokal modus', 'net.online': 'Nettmodus',
    'hist.title': 'Historikk', 'hist.clear': 'Tøm alt',
    'hist.emptyTitle': 'Ingen utregninger ennå',
    'hist.emptyBody': 'Resultatene dine dukker opp her, klare til gjenbruk med ett trykk.',
    'hist.foot': 'Trykk på et resultat for å sette det inn · Trykk på et uttrykk for å redigere · Sveip til venstre for å slette',
    'hist.dialog': 'Utregningshistorikk',
    'aria.editExpr': 'Rediger uttrykk', 'aria.insertResult': 'Sett inn resultat', 'aria.copyResult': 'Kopier resultat',
    'aria.install': 'Installer Cifra', 'aria.soundOn': 'Lyd på', 'aria.soundOff': 'Lyd av',
    'aria.history': 'Åpne historikk', 'aria.display': 'Kalkulatorvisning',
    'aria.current': 'Gjeldende verdi. Trykk for å kopiere.', 'aria.sci': 'Vis eller skjul vitenskapelige taster',
    'aria.angle': 'Vinkelenhet', 'aria.memory': 'Minne', 'aria.keypad': 'Tastatur',
    'aria.mc': 'Tøm minne', 'aria.mr': 'Hent fra minne', 'aria.mplus': 'Legg til i minne', 'aria.mminus': 'Trekk fra i minne',
    'aria.memChip': 'Sett inn minneverdi', 'aria.result': 'Resultat: {v}',
    'title.install': 'Installer app', 'title.sound': 'Tastelyd', 'title.theme': 'Tema', 'title.history': 'Historikk',
    'key.ac': 'Slett alt', 'key.back': 'Slett tegn', 'key.pct': 'Prosent', 'key.div': 'Del',
    'key.mul': 'Gange', 'key.sub': 'Minus', 'key.add': 'Pluss', 'key.neg': 'Bytt fortegn',
    'key.dot': 'Desimaltegn', 'key.eq': 'Er lik',
    'key.inv': 'Inverse funksjoner', 'key.sin': 'Sinus', 'key.cos': 'Cosinus', 'key.tan': 'Tangens',
    'key.sqrt': 'Kvadratrot', 'key.pow2': 'Kvadrat', 'key.pow': 'Potens', 'key.ln': 'Naturlig logaritme',
    'key.log': 'Logaritme med grunntall 10', 'key.fact': 'Fakultet', 'key.lparen': 'Venstreparentes',
    'key.rparen': 'Høyreparentes', 'key.pi': 'Pi', 'key.euler': 'Eulers tall', 'key.recip': 'Resiprok (1/x)',
    'noscript': 'Cifra trenger JavaScript. Slå det på i nettleserinnstillingene.'
  }
};

function detectLang() {
  const forced = new URLSearchParams(location.search).get('lang');
  if (forced && STRINGS[forced]) return forced;
  const prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
  for (const l of prefs) {
    const base = String(l).toLowerCase().split('-')[0];
    if (base === 'nb' || base === 'no' || base === 'nn') return 'nb';
    if (base === 'en') return 'en';
  }
  return 'en';
}
const LANG = detectLang();
const LOCALE = LANG === 'nb' ? 'nb-NO' : undefined;
/* Norwegian convention: decimal comma, thin-space digit grouping. */
const DEC = LANG === 'nb' ? ',' : '.';

function t(key, vars) {
  let s = (STRINGS[LANG] && STRINGS[LANG][key]) ?? STRINGS.en[key] ?? key;
  if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
  return s;
}

function applyStaticI18n() {
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = t(n.dataset.i18n); });
  document.querySelectorAll('[data-i18n-aria]').forEach((n) => { n.setAttribute('aria-label', t(n.dataset.i18nAria)); });
  document.querySelectorAll('[data-i18n-title]').forEach((n) => { n.title = t(n.dataset.i18nTitle); });
}

const fmt = (v) => E.format(v, { dec: DEC });
const copyString = (v) => fmt(v).plain.replace('.', DEC);
const errorText = (err) => t('err.' + (err && err.calc ? err.code : 'syntax'));

/* ---------------- Persistent state ---------------- */
const STORE_KEY = 'cifra:v1';
const S = {
  expr: '', justEq: false, ans: null, repeat: null, lastEq: null,
  error: null, previewVal: null,
  mem: null, angle: 'deg', sci: false, inv: false,
  sound: true, theme: 'auto',
  history: [], seenCopyTip: false
};

let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 140);
}
function saveNow() {
  clearTimeout(saveTimer);
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({
      v: 1, expr: S.expr, justEq: S.justEq, ans: S.ans, repeat: S.repeat, lastEq: S.lastEq,
      mem: S.mem, angle: S.angle, sci: S.sci, sound: S.sound, theme: S.theme,
      history: S.history.slice(0, 100), seenCopyTip: S.seenCopyTip
    }));
  } catch (_) { /* storage full or unavailable (private mode): app keeps working in memory */ }
}
function restore() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (!d || d.v !== 1) return;
    const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
    Object.assign(S, {
      expr: typeof d.expr === 'string' && d.expr.length <= 200 ? d.expr : '',
      justEq: !!d.justEq, ans: isNum(d.ans) ? d.ans : null,
      repeat: d.repeat && isNum(d.repeat.r) && '+-*/'.includes(d.repeat.op) ? d.repeat : null,
      lastEq: typeof d.lastEq === 'string' ? d.lastEq : null,
      mem: isNum(d.mem) ? d.mem : null,
      angle: d.angle === 'rad' ? 'rad' : 'deg', sci: !!d.sci,
      sound: d.sound !== false, theme: ['auto', 'dark', 'light'].includes(d.theme) ? d.theme : 'auto',
      history: Array.isArray(d.history)
        ? d.history.filter((h) => h && isNum(h.r) && typeof h.e === 'string' && isNum(h.t)).slice(0, 100)
        : [],
      seenCopyTip: !!d.seenCopyTip
    });
  } catch (_) { /* corrupted storage: start fresh */ }
}

/* Evaluate with the current angle mode, Ans and memory. */
const calc = (src, opts = {}) => E.evaluate(src, { ...opts, angle: S.angle, ans: S.ans, mem: S.mem });

/* ---------------- Audio (synthesized key feedback) ---------------- */
const Sound = (() => {
  let ctx = null, master = null;
  function ensure() {
    if (!S.sound) return false;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx.state !== 'closed';
  }
  function blip(freq, dur, gain, type = 'triangle', when = 0, sweepTo = null) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (sweepTo) o.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  return {
    unlock() { if (S.sound) ensure(); },
    tick()   { blip(2100, 0.045, 0.05); },
    op()     { blip(1600, 0.05, 0.05); },
    equals() { blip(660, 0.09, 0.055, 'sine'); blip(990, 0.11, 0.05, 'sine', 0.055); },
    clear()  { blip(520, 0.1, 0.045, 'sine', 0, 190); },
    error()  { blip(150, 0.13, 0.045, 'square'); },
    memory() { blip(1180, 0.06, 0.045, 'sine'); blip(1560, 0.07, 0.04, 'sine', 0.05); }
  };
})();

function haptic(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (_) { /* unsupported */ }
}

/* ---------------- Pretty expression rendering ---------------- */
const FN_PRETTY = {
  sin: 'sin', cos: 'cos', tan: 'tan',
  asin: 'sin<sup>−1</sup>', acos: 'cos<sup>−1</sup>', atan: 'tan<sup>−1</sup>',
  ln: 'ln', log: 'log', sqrt: '√', cbrt: '∛'
};
const OP_PRETTY = { '+': '+', '-': MINUS, '*': '×', '/': '÷' };
const CONST_PRETTY = { pi: 'π', e: 'e', ans: 'Ans', mem: 'M' };

function prettyExpr(src) {
  let toks;
  try { toks = E.lex(src); } catch (_) { return escapeHtml(src); }
  let out = '', prev = null;
  for (const tk of toks) {
    if (tk.t === 'num') {
      if (prev && prev.t === '^' && /^\d+$/.test(tk.raw)) out += '<sup>' + tk.raw + '</sup>';
      else out += tk.raw.replace('.', DEC);
    } else if ('+-*/'.includes(tk.t)) {
      const unary = !prev || prev.t === '(' || prev.t === '^' || prev.t === 'fn' || '+-*/'.includes(prev.t);
      const g = OP_PRETTY[tk.t];
      out += '<span class="op">' + (unary ? g : THIN + g + THIN) + '</span>';
    } else if (tk.t === '^') {
      out += '<span class="op">^</span>';
    } else if (tk.t === '(' || tk.t === ')') {
      out += '<span class="par">' + tk.t + '</span>';
    } else if (tk.t === '%' || tk.t === '!') {
      out += '<span class="post">' + tk.t + '</span>';
    } else if (tk.t === 'fn') {
      /* The lexer emits the "(" after a function name as its own token. */
      out += '<span class="fn">' + FN_PRETTY[tk.v] + '</span>';
    } else if (tk.t === 'const') {
      out += '<span class="cst">' + CONST_PRETTY[tk.v] + '</span>';
    }
    prev = tk;
  }
  const d = E.openDepth(src);
  if (d > 0) out += '<span class="ghost">' + ')'.repeat(d) + '</span>';
  return out;
}

/* ---------------- DOM refs ---------------- */
const el = {
  app: $('#app'), lineTop: $('#lineTop'), lineMain: $('#lineMain'), lineSub: $('#lineSub'),
  exprWrap: $('#exprWrap'), announcer: $('#announcer'),
  chipMem: $('#chipMem'), chipParen: $('#chipParen'),
  btnSci: $('#btnSci'), angleSeg: $('#angleSeg'), modeLabel: $('#modeLabel'),
  memKeys: $('#memKeys'), btnMC: $('#btnMC'), btnMR: $('#btnMR'),
  sciWrap: $('#sciWrap'), sciGrid: $('#sciGrid'), basicGrid: $('#basicGrid'), pad: $('#pad'),
  btnSound: $('#btnSound'), soundUse: $('#soundUse'), btnTheme: $('#btnTheme'), themeUse: $('#themeUse'),
  btnHistory: $('#btnHistory'), btnInstall: $('#btnInstall'),
  scrim: $('#scrim'), sheet: $('#sheet'), grabZone: $('#grabZone'),
  histList: $('#histList'), btnClearHist: $('#btnClearHist'),
  toasts: $('#toasts'), netDot: $('#netDot'), netLabel: $('#netLabel'), metaTheme: $('#metaTheme'),
  version: $('#appVersion')
};
/* Everything behind the history sheet; made inert while it is open. */
const BEHIND_SHEET = ['.topbar', '.display', '.toolbar', '.pad', '.statusline'].map((s) => $(s)).filter(Boolean);

const mqLandscape = matchMedia('(orientation: landscape) and (max-height: 560px)');
const mqDark = matchMedia('(prefers-color-scheme: dark)');
const isLandscape = () => mqLandscape.matches;

/* ---------------- Key definitions ---------------- */
const BASIC_KEYS = [
  { k: 'ac',   lbl: 'AC', cls: 'util danger' },
  { k: 'back', icon: 'i-back', cls: 'util' },
  { k: 'pct',  lbl: '%', cls: 'util' },
  { k: 'div',  lbl: '÷', cls: 'op' },
  { k: '7', lbl: '7' }, { k: '8', lbl: '8' }, { k: '9', lbl: '9' },
  { k: 'mul',  lbl: '×', cls: 'op' },
  { k: '4', lbl: '4' }, { k: '5', lbl: '5' }, { k: '6', lbl: '6' },
  { k: 'sub',  lbl: MINUS, cls: 'op' },
  { k: '1', lbl: '1' }, { k: '2', lbl: '2' }, { k: '3', lbl: '3' },
  { k: 'add',  lbl: '+', cls: 'op' },
  { k: 'neg',  lbl: '±', cls: 'util' },
  { k: '0', lbl: '0' },
  { k: 'dot',  lbl: DEC },
  { k: 'eq',   lbl: '=', cls: 'eq' }
];

const SCI_KEYS = [
  { k: 'inv',    lbl: 'INV',           invLbl: 'INV' },
  { k: 'sin',    lbl: 'sin',           invLbl: 'sin<sup>−1</sup>' },
  { k: 'cos',    lbl: 'cos',           invLbl: 'cos<sup>−1</sup>' },
  { k: 'tan',    lbl: 'tan',           invLbl: 'tan<sup>−1</sup>' },
  { k: 'sqrt',   lbl: '√',        invLbl: '∛' },
  { k: 'pow2',   lbl: 'x<sup>2</sup>', invLbl: 'x<sup>3</sup>' },
  { k: 'pow',    lbl: 'x<sup>y</sup>', invLbl: 'x<sup>y</sup>' },
  { k: 'ln',     lbl: 'ln',            invLbl: 'e<sup>x</sup>' },
  { k: 'log',    lbl: 'log',           invLbl: '10<sup>x</sup>' },
  { k: 'fact',   lbl: 'n!',            invLbl: 'n!' },
  { k: 'lparen', lbl: '(',             invLbl: '(' },
  { k: 'rparen', lbl: ')',             invLbl: ')' },
  { k: 'pi',     lbl: 'π',        invLbl: 'π' },
  { k: 'euler',  lbl: 'e',             invLbl: 'e' },
  { k: 'recip',  lbl: '1/x',           invLbl: '1/x' }
];

function buildKeys() {
  let idx = 0;
  const make = (def, sci) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'key' + (sci ? ' sci' : '') + (def.cls ? ' ' + def.cls : '');
    b.dataset.k = def.k;
    if (sci) b.dataset.sci = '1';
    const label = /^\d$/.test(def.k) ? def.k : t('key.' + def.k);
    b.setAttribute('aria-label', label);
    b.title = label;
    b.style.setProperty('--i', idx++);
    b.innerHTML = def.icon
      ? '<svg class="ic" aria-hidden="true"><use href="#' + def.icon + '"/></svg>'
      : '<span class="lbl">' + def.lbl + '</span>';
    return b;
  };
  SCI_KEYS.forEach((d) => el.sciGrid.appendChild(make(d, true)));
  BASIC_KEYS.forEach((d) => el.basicGrid.appendChild(make(d, false)));
}

function refreshSciLabels() {
  el.sciGrid.querySelectorAll('button').forEach((b) => {
    const def = SCI_KEYS.find((d) => d.k === b.dataset.k);
    if (!def) return;
    b.querySelector('.lbl').innerHTML = S.inv ? def.invLbl : def.lbl;
    if (def.k === 'inv') {
      b.classList.toggle('inv-on', S.inv);
      b.setAttribute('aria-pressed', String(S.inv));
    }
  });
}

/* ---------------- Input handling ---------------- */
const VE = /(?:ans|mem|pi|e|[0-9.)!%])$/;          /* expression ends with a value */
const TOKEN_TAIL = /(asin\(|acos\(|atan\(|sin\(|cos\(|tan\(|sqrt\(|cbrt\(|ln\(|log\(|ans|mem|pi|\^2|\^3|e|.)$/;
const MAX_LEN = 120;
const MAX_DIGITS = 15;

let nudgePending = false;
const nudge = () => { nudgePending = true; };

function appendLiteral(lit) {
  if (S.justEq || !S.expr) { S.expr = lit; S.justEq = false; }
  else {
    if (VE.test(S.expr) && !/[0-9.]$/.test(S.expr)) S.expr += '*';
    S.expr += lit;
  }
}

function insertValue(v) {
  const s = E.plainFull(v);
  appendLiteral(s[0] === '-' ? '(' + s + ')' : s);
}

/* ± : wrap the last operand as (-x), or unwrap it if it already is. */
function toggleSign() {
  const i = E.lastOperandStart(S.expr);
  if (i < 0) return false;
  const operand = S.expr.slice(i);
  const head = S.expr.slice(0, i);
  const inner = /^\(-(.+)\)$/.exec(operand);
  if (inner && E.lastOperandStart(inner[1]) === 0) S.expr = head + inner[1];
  else S.expr = head + '(-' + operand + ')';
  return true;
}

/* 1/x : wrap the last operand as 1/(x). */
function reciprocal() {
  const i = E.lastOperandStart(S.expr);
  if (i < 0) return false;
  S.expr = S.expr.slice(0, i) + '1/(' + S.expr.slice(i) + ')';
  return true;
}

/* Start a function call such as "sin(" — or apply it to Ans right after "=". */
function startCall(prefix) {
  if (S.justEq) { S.expr = prefix + 'ans'; S.justEq = false; return; }
  if (S.expr.length >= MAX_LEN) { nudge(); return; }
  if (VE.test(S.expr)) S.expr += '*';
  S.expr += prefix;
}

/* Append a postfix operator ("%", "!", "^2", "^") to the current value. */
function appendPostfix(p) {
  if (S.justEq) { S.expr = 'ans' + p; S.justEq = false; return; }
  if (S.expr.length >= MAX_LEN) { nudge(); return; }
  if (VE.test(S.expr)) S.expr += p; else nudge();
}

function handleKey(k) {
  const before = S.expr + '|' + S.justEq + '|' + S.error;
  if (S.error && k !== 'eq') S.error = null;

  const fresh = () => { S.expr = ''; S.justEq = false; };
  const cap = () => { if (S.expr.length >= MAX_LEN) { nudge(); return true; } return false; };

  if (/^[0-9]$/.test(k)) {
    if (S.justEq) fresh();
    if (cap()) return changed(before);
    const wm = /\(-(\d+\.?\d*|\.\d+)\)$/.exec(S.expr);
    if (wm) {
      const innerNum = wm[1];
      const base = S.expr.slice(0, S.expr.length - wm[0].length);
      const next = innerNum === '0' ? k : innerNum + k;
      if (next.replace('.', '').length <= MAX_DIGITS) S.expr = base + '(-' + next + ')';
      else nudge();
      return changed(before);
    }
    if (VE.test(S.expr) && !/[0-9.]$/.test(S.expr)) S.expr += '*';
    const seg = (S.expr.match(/[\d.]+$/) || [''])[0];
    if (seg === '0') S.expr = S.expr.slice(0, -1) + k;
    else if (seg.replace('.', '').length >= MAX_DIGITS) nudge();
    else S.expr += k;
    return changed(before);
  }

  switch (k) {
    case 'dot': {
      if (S.justEq) { S.expr = '0.'; S.justEq = false; return changed(before); }
      if (cap()) return changed(before);
      const wm = /\(-(\d+\.?\d*|\.\d+)\)$/.exec(S.expr);
      if (wm) {
        if (!wm[1].includes('.')) S.expr = S.expr.slice(0, -1) + '.)';
        else nudge();
        return changed(before);
      }
      const seg = (S.expr.match(/[\d.]+$/) || [''])[0];
      if (seg.includes('.')) nudge();
      else if (seg) S.expr += '.';
      else { if (VE.test(S.expr)) S.expr += '*'; S.expr += '0.'; }
      return changed(before);
    }
    case 'add': case 'sub': case 'mul': case 'div': {
      const o = { add: '+', sub: '-', mul: '*', div: '/' }[k];
      if (S.justEq) { S.expr = 'ans'; S.justEq = false; }
      if (!S.expr) {
        if (o === '-') S.expr = '-';
        else if (S.ans != null) S.expr = 'ans' + o;
        else nudge();
        return changed(before);
      }
      if (cap()) return changed(before);
      if (/\^$/.test(S.expr)) { S.expr = S.expr.slice(0, -1) + o; return changed(before); }
      if (/[*/]$/.test(S.expr) && o === '-') { S.expr += '-'; return changed(before); }
      if (/[+\-*/]$/.test(S.expr)) { S.expr = S.expr.replace(/[+\-*/]+$/, '') + o; return changed(before); }
      if (/\($/.test(S.expr)) { if (o === '-') S.expr += '-'; else nudge(); return changed(before); }
      if (VE.test(S.expr)) S.expr += o; else nudge();
      return changed(before);
    }
    case 'pct':  appendPostfix('%'); return changed(before);
    case 'fact': appendPostfix('!'); return changed(before);
    case 'pow':  appendPostfix('^'); return changed(before);
    case 'pow2': appendPostfix(S.inv ? '^3' : '^2'); return changed(before);
    case 'neg':
      if (S.justEq) { S.expr = '(-ans)'; S.justEq = false; return changed(before); }
      if (!S.expr) { S.expr = '(-'; return changed(before); }
      if (!toggleSign()) nudge();
      return changed(before);
    case 'recip':
      if (S.justEq) { S.expr = '1/(ans)'; S.justEq = false; return changed(before); }
      if (!S.expr) { S.expr = '1/('; return changed(before); }
      if (!reciprocal()) nudge();
      return changed(before);
    case 'back': {
      if (S.justEq) {
        const s = E.plainFull(S.ans ?? 0);
        S.expr = s.length <= 18 ? (s[0] === '-' ? '(' + s + ')' : s) : 'ans';
        S.justEq = false;
      }
      S.expr = S.expr.replace(TOKEN_TAIL, '');
      S.error = null;
      return changed(before);
    }
    case 'ac':
      S.expr = ''; S.justEq = false; S.error = null; S.repeat = null; S.lastEq = null;
      return changed(before);
    case 'eq':
      doEquals();
      return changed(before);
    case 'sin': case 'cos': case 'tan':
      startCall((S.inv ? 'a' + k : k) + '(');
      return changed(before);
    case 'sqrt':
      startCall((S.inv ? 'cbrt' : 'sqrt') + '(');
      return changed(before);
    case 'ln': case 'log':
      startCall(S.inv ? (k === 'ln' ? 'e' : '10') + '^(' : k + '(');
      return changed(before);
    case 'lparen':
      if (S.justEq) fresh();
      if (cap()) return changed(before);
      S.expr += VE.test(S.expr) ? '*(' : '(';
      return changed(before);
    case 'rparen':
      if (E.openDepth(S.expr) > 0 && VE.test(S.expr)) S.expr += ')'; else nudge();
      return changed(before);
    case 'pi': case 'euler': {
      const c = k === 'pi' ? 'pi' : 'e';
      if (S.justEq) { S.expr = c; S.justEq = false; return changed(before); }
      if (cap()) return changed(before);
      S.expr += VE.test(S.expr) ? '*' + c : c;
      return changed(before);
    }
    case 'inv':
      S.inv = !S.inv;
      refreshSciLabels();
      return true;
    case 'mr':
      if (S.mem == null) { nudge(); return changed(before); }
      insertValue(S.mem);
      return changed(before);
    case 'mc':
      if (S.mem == null) { nudge(); return changed(before); }
      S.mem = null;
      toast(t('toast.memCleared'), { icon: 'i-check' });
      Sound.memory(); haptic(10);
      persist();
      return changed(before);
    case 'mplus': case 'mminus': {
      const v = currentValue();
      if (v == null) { nudge(); toast(t('toast.nothingToStore'), { icon: 'i-alert', warn: true }); return changed(before); }
      S.mem = E.round12((S.mem ?? 0) + (k === 'mplus' ? v : -v));
      restartAnim(el.chipMem, 'flash');
      toast(t('toast.memory', { v: fmt(S.mem).text }), { icon: 'i-check' });
      Sound.memory(); haptic(12);
      persist();
      return changed(before);
    }
  }
  return changed(before);
}

function changed(before) {
  return (S.expr + '|' + S.justEq + '|' + S.error) !== before || nudgePending;
}

function currentValue() {
  if (S.justEq || !S.expr) return S.ans;
  if (PLAIN_NUM.test(S.expr)) return parseFloat(S.expr);
  try { const r = calc(S.expr, { trim: true }); return r ? r.value : S.ans; }
  catch (_) { return S.ans; }
}

function doEquals() {
  /* Repeat previous operation (5 + 3 = = = → 8, 11, 14) */
  if ((S.justEq || !S.expr) && S.repeat && S.ans != null) {
    const prev = S.ans;
    const src = 'ans' + S.repeat.op + '(' + E.plainFull(S.repeat.r) + ')';
    try {
      const r = calc(src);
      const label = fmt(prev).text + ' ' + OP_PRETTY[S.repeat.op] + ' ' + fmt(S.repeat.r).text + ' =';
      /* Store a self-contained expression: "ans" would change meaning later. */
      const stored = '(' + E.plainFull(prev) + ')' + S.repeat.op + '(' + E.plainFull(S.repeat.r) + ')';
      pushHistory(stored, r.value, escapeHtml(label));
      S.ans = r.value; S.repeat = r.repeat; S.justEq = true; S.error = null;
      S.lastEq = escapeHtml(label);
      eqFeedback();
    } catch (err) { eqError(err); }
    persist();
    return;
  }
  if (!S.expr) return;
  try {
    const r = calc(S.expr, { trim: true });
    if (!r) return;
    const pretty = prettyExpr(E.autoClose(E.trimTail(S.expr))) + ' =';
    pushHistory(S.expr, r.value, pretty);
    S.ans = r.value; S.repeat = r.repeat; S.justEq = true; S.error = null;
    S.lastEq = pretty;
    eqFeedback();
  } catch (err) { eqError(err); }
  persist();
}

function restartAnim(node, cls) {
  node.classList.remove(cls);
  void node.offsetWidth; /* force reflow so the animation restarts */
  node.classList.add(cls);
}

function eqFeedback() {
  Sound.equals(); haptic(14);
  restartAnim(el.basicGrid.querySelector('[data-k="eq"]'), 'glow');
  restartAnim(el.lineMain, 'pop');
  el.announcer.textContent = t('aria.result', { v: fmt(S.ans).text });
}
function eqError(err) {
  S.error = errorText(err);
  S.justEq = false;
  Sound.error(); haptic([30, 40, 30]);
  restartAnim(el.lineMain, 'shake');
  el.announcer.textContent = S.error;
}

/* ---------------- History ---------------- */
function pushHistory(e, r, pretty) {
  S.history.unshift({ e, r, p: pretty || null, t: Date.now() });
  if (S.history.length > 100) S.history.length = 100;
}

function dayLabel(ts) {
  const d = new Date(ts), now = new Date();
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / 86400000);
  if (diff === 0) return t('day.today');
  if (diff === 1) return t('day.yesterday');
  return d.toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' });
}
const timeLabel = (ts) => new Date(ts).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

function renderHistory() {
  el.btnClearHist.disabled = !S.history.length;
  if (!S.history.length) {
    el.histList.innerHTML =
      '<div class="hist-empty">' +
      '<svg viewBox="0 0 96 96" fill="none" aria-hidden="true">' +
      '<rect x="18" y="12" width="60" height="72" rx="10" stroke="var(--line-strong)" stroke-width="2"/>' +
      '<line x1="28" y1="28" x2="58" y2="28" stroke="var(--faint)" stroke-width="2.5" stroke-linecap="round"/>' +
      '<line x1="28" y1="40" x2="68" y2="40" stroke="var(--line-strong)" stroke-width="2.5" stroke-linecap="round"/>' +
      '<line x1="28" y1="52" x2="62" y2="52" stroke="var(--line-strong)" stroke-width="2.5" stroke-linecap="round"/>' +
      '<circle cx="68" cy="68" r="16" fill="var(--op-bg)" stroke="var(--blue)" stroke-width="2"/>' +
      '<line x1="62" y1="65" x2="74" y2="65" stroke="var(--blue-text)" stroke-width="2.5" stroke-linecap="round"/>' +
      '<line x1="62" y1="71" x2="74" y2="71" stroke="var(--blue-text)" stroke-width="2.5" stroke-linecap="round"/>' +
      '</svg>' +
      '<h3>' + escapeHtml(t('hist.emptyTitle')) + '</h3><p>' + escapeHtml(t('hist.emptyBody')) + '</p></div>';
    return;
  }
  let html = '', lastDay = null;
  S.history.forEach((h, i) => {
    const day = dayLabel(h.t);
    if (day !== lastDay) { html += '<div class="hist-day">' + escapeHtml(day) + '</div>'; lastDay = day; }
    const pretty = h.p || (prettyExpr(E.autoClose(h.e)) + ' =');
    html +=
      '<div class="hist-row" data-i="' + i + '">' +
        '<button type="button" class="hist-main hist-expr-btn" data-act="expr" aria-label="' + escapeHtml(t('aria.editExpr')) + '">' +
          '<span class="hist-expr">' + pretty + '</span>' +
          '<span class="hist-time">' + escapeHtml(timeLabel(h.t)) + '</span>' +
        '</button>' +
        '<button type="button" class="hist-res-btn" data-act="result" aria-label="' + escapeHtml(t('aria.insertResult')) + '">' +
          '<span class="hist-result">' + fmt(h.r).html + '</span>' +
        '</button>' +
        '<button type="button" class="hist-copy" data-act="copy" aria-label="' + escapeHtml(t('aria.copyResult')) + '"><svg class="ic" aria-hidden="true"><use href="#i-copy"/></svg></button>' +
      '</div>';
  });
  el.histList.innerHTML = html;
}

/* ---------------- Rendering ---------------- */
let lastRenderedExpr = null;
let fitQueued = false;

function render() {
  /* Chips */
  el.chipMem.hidden = S.mem == null;
  const d = S.expr && !S.justEq ? E.openDepth(S.expr) : 0;
  el.chipParen.hidden = d <= 0;
  if (d > 0) el.chipParen.textContent = '( ' + d;

  /* Live preview */
  S.previewVal = null;
  if (!S.justEq && S.expr && !PLAIN_NUM.test(S.expr)) {
    try { const r = calc(S.expr, { trim: true }); if (r) S.previewVal = r.value; }
    catch (_) { /* incomplete expression while typing: no preview */ }
  }

  /* Top line */
  if (S.lastEq) {
    el.lineTop.innerHTML = S.lastEq;
    el.lineTop.classList.toggle('dim', !S.justEq);
  } else el.lineTop.innerHTML = '';

  /* Main line */
  if (S.justEq && S.ans != null) el.lineMain.innerHTML = fmt(S.ans).html;
  else if (!S.expr) el.lineMain.innerHTML = '0';
  else if (PLAIN_NUM.test(S.expr)) el.lineMain.innerHTML = E.formatTyped(S.expr, { dec: DEC });
  else el.lineMain.innerHTML = prettyExpr(S.expr);
  el.lineMain.classList.toggle('err', !!S.error);

  /* Sub line */
  if (S.error) {
    el.lineSub.className = 'line-sub error';
    el.lineSub.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-alert"/></svg><span>' + escapeHtml(S.error) + '</span>';
  } else {
    el.lineSub.className = 'line-sub';
    el.lineSub.innerHTML = (!S.justEq && S.previewVal != null) ? '= ' + fmt(S.previewVal).html : '';
  }

  /* Toolbar */
  const sciVisible = S.sci || isLandscape();
  el.sciWrap.classList.toggle('open', S.sci);
  el.sciWrap.inert = !sciVisible;
  el.btnSci.setAttribute('aria-pressed', String(S.sci));
  el.angleSeg.hidden = !sciVisible;
  el.memKeys.hidden = !(sciVisible || S.mem != null);
  el.memKeys.classList.toggle('live', S.mem != null);
  el.btnMC.disabled = el.btnMR.disabled = S.mem == null;
  el.modeLabel.hidden = sciVisible;
  el.angleSeg.querySelectorAll('button').forEach((b) => {
    const on = b.dataset.angle === S.angle;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });

  /* Fit + scroll */
  if (!fitQueued) {
    fitQueued = true;
    requestAnimationFrame(() => {
      fitQueued = false;
      fitMain();
      if (S.expr !== lastRenderedExpr) {
        el.exprWrap.scrollLeft = el.exprWrap.scrollWidth;
        lastRenderedExpr = S.expr;
      }
    });
  }
}

function fitMain() {
  const m = el.lineMain;
  m.style.fontSize = '';
  let size = parseFloat(getComputedStyle(m).fontSize);
  const avail = el.exprWrap.clientWidth;
  let guard = 0;
  while (m.scrollWidth > avail + 1 && size > 21 && guard++ < 30) {
    size -= 2;
    m.style.fontSize = size + 'px';
  }
}

/* ---------------- Feedback / press plumbing ---------------- */
const OP_KEYS = new Set(['add', 'sub', 'mul', 'div', 'pct', 'pow', 'pow2', 'fact', 'lparen', 'rparen']);
const MEM_KEYS = new Set(['mc', 'mr', 'mplus', 'mminus']);

function press(btn) {
  const k = btn.dataset.k;
  nudgePending = false;
  const did = handleKey(k);
  if (did && !nudgePending) {
    if (k === 'eq' || MEM_KEYS.has(k)) { /* own feedback */ }
    else if (k === 'ac') { Sound.clear(); haptic(10); }
    else if (OP_KEYS.has(k)) { Sound.op(); haptic(8); }
    else { Sound.tick(); haptic(8); }
  }
  render();
  persist();
}

let backHoldTimer = null, backRepeatTimer = null;

function bindPad() {
  const down = (e) => {
    const btn = e.target.closest('button.key');
    if (!btn || e.button > 0) return;
    e.preventDefault();
    Sound.unlock();
    btn.classList.add('pressed');
    spawnRipple(btn, e);
    press(btn);
    if (btn.dataset.k === 'back') {
      backHoldTimer = setTimeout(() => {
        backRepeatTimer = setInterval(() => {
          if (!S.expr) { clearInterval(backRepeatTimer); return; }
          handleKey('back'); render(); persist();
          haptic(5);
        }, 110);
      }, 420);
    }
    const release = () => {
      btn.classList.remove('pressed');
      clearTimeout(backHoldTimer); clearInterval(backRepeatTimer);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  };
  el.pad.addEventListener('pointerdown', down);
  /* Keyboard / assistive-tech activation (no pointer involved: detail === 0) */
  el.pad.addEventListener('click', (e) => {
    const btn = e.target.closest('button.key');
    if (btn && e.detail === 0) { Sound.unlock(); press(btn); }
  });
  el.pad.addEventListener('contextmenu', (e) => e.preventDefault());

  const memPress = (btn) => {
    Sound.unlock();
    nudgePending = false;
    handleKey(btn.dataset.k);
    render(); persist();
  };
  el.memKeys.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled || e.button > 0) return;
    e.preventDefault();
    memPress(btn);
  });
  el.memKeys.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (btn && !btn.disabled && e.detail === 0) memPress(btn);
  });
}

function spawnRipple(btn, e) {
  const r = btn.getBoundingClientRect();
  const s = document.createElement('span');
  s.className = 'ripple';
  s.style.left = (e.clientX - r.left) + 'px';
  s.style.top = (e.clientY - r.top) + 'px';
  btn.appendChild(s);
  s.addEventListener('animationend', () => s.remove(), { once: true });
}

/* ---------------- Toasts ---------------- */
let toastTimer = null;
function toast(msg, { icon = 'i-check', warn = false, action = null, duration = 3200 } = {}) {
  clearTimeout(toastTimer);
  el.toasts.innerHTML = '';
  const node = document.createElement('div');
  node.className = 'toast' + (warn ? ' warn' : '');
  node.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#' + icon + '"/></svg><span>' + escapeHtml(msg) + '</span>';
  let actionBtn = null;
  if (action) {
    actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.textContent = action.label;
    node.appendChild(actionBtn);
  }
  el.toasts.appendChild(node);
  const dismiss = () => {
    node.classList.add('out');
    node.addEventListener('animationend', () => node.remove(), { once: true });
  };
  if (action) actionBtn.addEventListener('click', () => { clearTimeout(toastTimer); action.fn(); dismiss(); });
  if (duration > 0) toastTimer = setTimeout(dismiss, duration);
}

/* ---------------- Clipboard ---------------- */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast(t('toast.copied'), { icon: 'i-copy' });
    haptic(10);
  } catch (_) {
    /* Fallback for browsers without async clipboard permission */
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (!ok) throw new Error('copy failed');
      toast(t('toast.copied'), { icon: 'i-copy' });
    } catch (__) { toast(t('toast.copyUnavailable'), { icon: 'i-alert', warn: true }); }
  }
}

function bindDisplay() {
  const doCopy = () => {
    const v = S.justEq ? S.ans
      : (S.previewVal != null ? S.previewVal
      : (PLAIN_NUM.test(S.expr) ? parseFloat(S.expr) : S.ans));
    if (v == null) return;
    copyText(copyString(v));
  };
  el.lineMain.addEventListener('click', doCopy);
  el.lineMain.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); doCopy(); }
  });
  el.chipMem.addEventListener('click', () => {
    if (S.mem == null) return;
    insertValue(S.mem); Sound.tick(); haptic(8); render(); persist();
  });
  /* Swipe left on the display = backspace */
  let sx = null, sy = null;
  el.exprWrap.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  el.exprWrap.addEventListener('pointerup', (e) => {
    if (sx == null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (dx < -46 && Math.abs(dx) > Math.abs(dy) * 1.6) {
      handleKey('back'); Sound.tick(); haptic(8); render(); persist();
    }
    sx = sy = null;
  });
}

/* ---------------- History sheet ---------------- */
let sheetOpen = false, lastFocus = null;

function openSheet() {
  if (sheetOpen) return;
  renderHistory();
  sheetOpen = true;
  lastFocus = document.activeElement;
  el.scrim.classList.add('show');
  el.sheet.classList.add('open');
  el.sheet.setAttribute('aria-hidden', 'false');
  BEHIND_SHEET.forEach((n) => { n.inert = true; });
  /* Let the Android back button / gesture close the sheet instead of the app. */
  if (!(history.state && history.state.cifraSheet)) history.pushState({ cifraSheet: true }, '');
  el.sheet.querySelector('.clear-btn').focus({ preventScroll: true });
}
function closeSheet({ fromPopState = false } = {}) {
  if (!sheetOpen) return;
  sheetOpen = false;
  el.scrim.classList.remove('show');
  el.sheet.classList.remove('open');
  el.sheet.setAttribute('aria-hidden', 'true');
  el.sheet.style.transform = '';
  el.scrim.style.opacity = '';
  BEHIND_SHEET.forEach((n) => { n.inert = false; });
  if (!fromPopState && history.state && history.state.cifraSheet) history.back();
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}

function bindSheet() {
  el.btnHistory.addEventListener('click', () => { Sound.unlock(); Sound.tick(); openSheet(); });
  el.scrim.addEventListener('click', () => closeSheet());
  window.addEventListener('popstate', () => { if (sheetOpen) closeSheet({ fromPopState: true }); });
  /* A reload while the sheet was open leaves a stale history entry behind. */
  if (history.state && history.state.cifraSheet) history.replaceState(null, '');

  /* Drag to dismiss */
  let dragY = null, dragT = 0, lastY = 0, vel = 0;
  el.grabZone.addEventListener('pointerdown', (e) => {
    dragY = e.clientY; lastY = e.clientY; dragT = performance.now(); vel = 0;
    el.sheet.classList.add('dragging');
    el.grabZone.setPointerCapture(e.pointerId);
  });
  el.grabZone.addEventListener('pointermove', (e) => {
    if (dragY == null) return;
    const dy = Math.max(0, e.clientY - dragY);
    const now = performance.now();
    vel = (e.clientY - lastY) / Math.max(1, now - dragT);
    lastY = e.clientY; dragT = now;
    el.sheet.style.transform = 'translateY(' + dy + 'px)';
    el.scrim.style.opacity = String(clampN(1 - dy / 420, 0, 1));
  });
  const endDrag = (e) => {
    if (dragY == null) return;
    const dy = Math.max(0, e.clientY - dragY);
    el.sheet.classList.remove('dragging');
    el.scrim.style.opacity = '';
    el.sheet.style.transform = '';
    if (dy > 110 || vel > 0.55) closeSheet();
    dragY = null;
  };
  el.grabZone.addEventListener('pointerup', endDrag);
  el.grabZone.addEventListener('pointercancel', endDrag);

  /* Row actions */
  el.histList.addEventListener('click', (e) => {
    if (swipeState.suppressClick) { swipeState.suppressClick = false; e.preventDefault(); return; }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const row = btn.closest('.hist-row');
    const h = S.history[Number(row.dataset.i)];
    if (!h) return;
    const act = btn.dataset.act;
    if (act === 'result') {
      insertValue(h.r);
      closeSheet(); Sound.tick(); haptic(8); render(); persist();
      toast(t('toast.inserted'), { icon: 'i-check' });
    } else if (act === 'expr') {
      S.expr = h.e; S.justEq = false; S.error = null;
      closeSheet(); Sound.tick(); render(); persist();
      toast(t('toast.restored'), { icon: 'i-check' });
    } else if (act === 'copy') {
      copyText(copyString(h.r));
    }
  });

  /* Clear all with undo */
  el.btnClearHist.addEventListener('click', () => {
    if (!S.history.length) return;
    const snapshot = S.history.slice();
    S.history = [];
    renderHistory(); persist();
    Sound.clear(); haptic(10);
    toast(t('toast.histCleared'), {
      icon: 'i-trash', duration: 6000,
      action: { label: t('toast.undo'), fn: () => { S.history = snapshot; renderHistory(); persist(); } }
    });
  });

  bindRowSwipe();
}

/* Swipe a row left to delete */
const swipeState = { row: null, sx: 0, sy: 0, dx: 0, decided: false, horizontal: false, suppressClick: false };

function bindRowSwipe() {
  el.histList.addEventListener('pointerdown', (e) => {
    const row = e.target.closest('.hist-row');
    if (!row) return;
    Object.assign(swipeState, { row, sx: e.clientX, sy: e.clientY, dx: 0, decided: false, horizontal: false });
  });
  el.histList.addEventListener('pointermove', (e) => {
    const st = swipeState;
    if (!st.row) return;
    const dx = e.clientX - st.sx, dy = e.clientY - st.sy;
    if (!st.decided) {
      if (Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) + 4) {
        st.decided = true; st.horizontal = true;
        st.row.classList.add('dragging');
        try { el.histList.setPointerCapture(e.pointerId); } catch (_) { /* pointer already released */ }
      } else if (Math.abs(dy) > 9) { st.decided = true; st.horizontal = false; }
      return;
    }
    if (!st.horizontal) return;
    st.dx = Math.min(0, dx);
    st.row.style.transform = 'translateX(' + st.dx + 'px)';
    st.row.style.opacity = String(clampN(1 + st.dx / 220, 0.25, 1));
  });
  const finish = () => {
    const st = swipeState;
    if (!st.row) return;
    const row = st.row;
    row.classList.remove('dragging');
    if (st.horizontal && st.dx < -80) {
      st.suppressClick = true;
      const i = Number(row.dataset.i);
      const entry = S.history[i];
      row.classList.add('snap');
      row.style.transform = 'translateX(-110%)';
      row.style.opacity = '0';
      setTimeout(() => {
        S.history.splice(i, 1);
        renderHistory(); persist();
        haptic(8);
        toast(t('toast.entryDeleted'), {
          icon: 'i-trash', duration: 5000,
          action: { label: t('toast.undo'), fn: () => { S.history.splice(Math.min(i, S.history.length), 0, entry); renderHistory(); persist(); } }
        });
      }, 210);
    } else if (st.horizontal) {
      row.classList.add('snap');
      row.style.transform = ''; row.style.opacity = '';
      setTimeout(() => row.classList.remove('snap'), 260);
      if (Math.abs(st.dx) > 9) st.suppressClick = true;
    }
    Object.assign(swipeState, { row: null, decided: false, horizontal: false, dx: 0 });
  };
  el.histList.addEventListener('pointerup', finish);
  el.histList.addEventListener('pointercancel', finish);
}

/* ---------------- Theme ---------------- */
function resolvedTheme() {
  return S.theme === 'auto' ? (mqDark.matches ? 'dark' : 'light') : S.theme;
}
function applyTheme() {
  const th = resolvedTheme();
  document.documentElement.dataset.theme = th;
  el.metaTheme.content = th === 'dark' ? '#05070D' : '#F3F5FB';
  const icon = S.theme === 'auto' ? 'i-auto' : (S.theme === 'dark' ? 'i-moon' : 'i-sun');
  el.themeUse.setAttribute('href', '#' + icon);
  const label = t('title.theme') + ': ' + t('theme.' + S.theme);
  el.btnTheme.setAttribute('aria-label', label);
  el.btnTheme.title = label;
}
function bindTheme() {
  el.btnTheme.addEventListener('click', () => {
    S.theme = S.theme === 'auto' ? 'dark' : (S.theme === 'dark' ? 'light' : 'auto');
    applyTheme(); persist();
    Sound.tick(); haptic(8);
    toast(t('toast.theme', { v: t('theme.' + S.theme) }), { icon: 'i-check', duration: 1800 });
  });
  mqDark.addEventListener('change', () => { if (S.theme === 'auto') applyTheme(); });
}

/* ---------------- Sound toggle ---------------- */
function applySound() {
  el.soundUse.setAttribute('href', S.sound ? '#i-sound' : '#i-mute');
  el.btnSound.setAttribute('aria-pressed', String(S.sound));
  el.btnSound.setAttribute('aria-label', t(S.sound ? 'aria.soundOn' : 'aria.soundOff'));
}
function bindSound() {
  el.btnSound.addEventListener('click', () => {
    S.sound = !S.sound;
    applySound(); persist();
    if (S.sound) { Sound.unlock(); Sound.tick(); }
    haptic(8);
    toast(t(S.sound ? 'toast.soundOn' : 'toast.soundOff'), { icon: S.sound ? 'i-sound' : 'i-mute', duration: 1600 });
  });
}

/* ---------------- Toolbar ---------------- */
function bindToolbar() {
  el.btnSci.addEventListener('click', () => {
    S.sci = !S.sci;
    Sound.op(); haptic(8);
    render(); persist();
    setTimeout(fitMain, 400);
  });
  el.angleSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-angle]');
    if (!b) return;
    S.angle = b.dataset.angle;
    Sound.tick(); haptic(8);
    render(); persist();
  });
}

/* ---------------- Keyboard (physical / DeX) ---------------- */
const KEYMAP = {
  '0': '0', '1': '1', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
  '.': 'dot', ',': 'dot', '+': 'add', '-': 'sub', '*': 'mul', 'x': 'mul', '/': 'div',
  '%': 'pct', '(': 'lparen', ')': 'rparen', '^': 'pow', '!': 'fact',
  'Enter': 'eq', '=': 'eq', 'Backspace': 'back', 'Escape': 'ac', 'Delete': 'ac',
  'p': 'pi', 'e': 'euler'
};
function bindKeyboard() {
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (sheetOpen) { if (e.key === 'Escape') { e.preventDefault(); closeSheet(); } return; }
    /* Let Enter/Space activate a focused toolbar or top-bar button normally. */
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('button') &&
        !e.target.closest('#pad')) return;
    const k = KEYMAP[e.key];
    if (!k) return;
    e.preventDefault();
    Sound.unlock();
    const btn = el.pad.querySelector('[data-k="' + k + '"]') ||
                el.memKeys.querySelector('[data-k="' + k + '"]');
    if (btn && btn.offsetParent !== null) {
      btn.classList.add('kb');
      setTimeout(() => btn.classList.remove('kb'), 130);
      press(btn);
    } else {
      nudgePending = false;
      handleKey(k); render(); persist();
    }
  });
}

/* ---------------- PWA: install + service worker ---------------- */
let deferredPrompt = null;
function bindInstall() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!standalone) el.btnInstall.hidden = false;
  });
  el.btnInstall.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    Sound.tick();
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') toast(t('toast.installing'), { icon: 'i-install' });
    deferredPrompt = null;
    el.btnInstall.hidden = true;
  });
  window.addEventListener('appinstalled', () => {
    el.btnInstall.hidden = true;
    toast(t('toast.installed'), { icon: 'i-check' });
  });
}

let refreshing = false;
function bindServiceWorker() {
  const netUpdate = () => {
    const off = !navigator.onLine;
    el.netDot.classList.toggle('off', off);
    el.netLabel.textContent = t(off ? 'net.offline' : 'net.ready');
  };
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) {
    el.netLabel.textContent = t('net.local');
    return;
  }
  const showUpdate = (worker) => {
    toast(t('toast.update'), {
      icon: 'i-refresh', duration: 0,
      action: { label: t('toast.refresh'), fn: () => worker.postMessage({ type: 'SKIP_WAITING' }) }
    });
  };
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).then((reg) => {
      netUpdate();
      /* An update may already be waiting from an earlier visit. */
      if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdate(nw);
        });
      });
      /* Installed apps can stay open for days: check for updates when brought back. */
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) reg.update().catch(() => { /* offline: try again later */ });
      });
    }).catch(() => { el.netLabel.textContent = t('net.online'); });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      saveNow();
      location.reload();
    });
  });
  window.addEventListener('online', () => { netUpdate(); toast(t('toast.online'), { icon: 'i-check', duration: 1600 }); });
  window.addEventListener('offline', () => { netUpdate(); toast(t('toast.offline'), { icon: 'i-alert', warn: true, duration: 3000 }); });
  netUpdate();
}

/* ---------------- Shortcuts (?mode=sci, ?panel=history) ---------------- */
function applyUrlParams() {
  const q = new URLSearchParams(location.search);
  if (q.get('mode') === 'sci') S.sci = true;
  if (q.get('panel') === 'history') setTimeout(openSheet, 450);
}

/* ---------------- Init ---------------- */
function init() {
  applyStaticI18n();
  if (el.version) el.version.textContent = 'Cifra ' + APP_VERSION;
  restore();
  buildKeys();
  refreshSciLabels();
  applyTheme();
  applySound();
  applyUrlParams();
  bindPad();
  bindDisplay();
  bindSheet();
  bindTheme();
  bindSound();
  bindToolbar();
  bindKeyboard();
  bindInstall();
  bindServiceWorker();
  render();

  mqLandscape.addEventListener('change', () => { render(); setTimeout(fitMain, 60); });
  window.addEventListener('resize', fitMain);
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });

  if (!S.seenCopyTip) {
    S.seenCopyTip = true; persist();
    setTimeout(() => toast(t('toast.tip'), { icon: 'i-copy', duration: 4200 }), 1400);
  }
}

init();

})();
