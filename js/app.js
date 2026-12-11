/* ============================================================
   CIFRA — Precision Calculator
   Engine: Pratt parser + AST evaluation (no eval, no Function).
   ============================================================ */
'use strict';

(() => {

/* ---------------- Utilities ---------------- */
const $ = (s) => document.querySelector(s);
const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
const THIN = '\u2009';
const MINUS = '\u2212';

const calcError = (m) => { const e = new Error(m); e.calc = true; return e; };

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
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({
      v: 1, expr: S.expr, justEq: S.justEq, ans: S.ans, repeat: S.repeat, lastEq: S.lastEq,
      mem: S.mem, angle: S.angle, sci: S.sci, sound: S.sound, theme: S.theme,
      history: S.history.slice(0, 100), seenCopyTip: S.seenCopyTip
    }));
  } catch (_) { /* storage unavailable */ }
}
function restore() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (!d || d.v !== 1) return;
    Object.assign(S, {
      expr: typeof d.expr === 'string' ? d.expr : '',
      justEq: !!d.justEq, ans: typeof d.ans === 'number' ? d.ans : null,
      repeat: d.repeat || null, lastEq: d.lastEq || null,
      mem: typeof d.mem === 'number' ? d.mem : null,
      angle: d.angle === 'rad' ? 'rad' : 'deg', sci: !!d.sci,
      sound: d.sound !== false, theme: ['auto','dark','light'].includes(d.theme) ? d.theme : 'auto',
      history: Array.isArray(d.history) ? d.history.filter(h => h && typeof h.r === 'number').slice(0, 100) : [],
      seenCopyTip: !!d.seenCopyTip
    });
  } catch (_) { /* corrupted storage ignored */ }
}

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
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (sweepTo) o.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    unlock() { if (S.sound) ensure(); },
    tick()      { blip(2100, 0.045, 0.05); },
    op()        { blip(1600, 0.05, 0.05); },
    equals()    { blip(660, 0.09, 0.055, 'sine'); blip(990, 0.11, 0.05, 'sine', 0.055); },
    clear()     { blip(520, 0.1, 0.045, 'sine', 0, 190); },
    error()     { blip(150, 0.13, 0.045, 'square'); },
    memory()    { blip(1180, 0.06, 0.045, 'sine'); blip(1560, 0.07, 0.04, 'sine', 0.05); }
  };
})();

function haptic(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (_) {}
}

/* ---------------- Engine: lexer ---------------- */
const FNS = new Set(['sin','cos','tan','asin','acos','atan','ln','log','sqrt','cbrt']);
const CONSTS = new Set(['pi','e','ans','mem']);

function lex(src) {
  const toks = []; let i = 0;
  const isD = (c) => c >= '0' && c <= '9';
  while (i < src.length) {
    const c = src[i];
    if (c === ' ') { i++; continue; }
    if (isD(c) || c === '.') {
      let j = i, dot = false;
      while (j < src.length && (isD(src[j]) || src[j] === '.')) {
        if (src[j] === '.') { if (dot) throw calcError('Invalid expression'); dot = true; }
        j++;
      }
      const raw = src.slice(i, j);
      const v = parseFloat(raw);
      if (Number.isNaN(v)) throw calcError('Invalid expression');
      toks.push({ t: 'num', v, raw }); i = j; continue;
    }
    if (c >= 'a' && c <= 'z') {
      let j = i;
      while (j < src.length && src[j] >= 'a' && src[j] <= 'z') j++;
      const name = src.slice(i, j); i = j;
      if (src[i] === '(') {
        if (!FNS.has(name)) throw calcError('Invalid expression');
        toks.push({ t: 'fn', v: name });
      } else {
        if (!CONSTS.has(name)) throw calcError('Invalid expression');
        toks.push({ t: 'const', v: name });
      }
      continue;
    }
    if ('+-*/^%!()'.includes(c)) { toks.push({ t: c }); i++; continue; }
    throw calcError('Invalid expression');
  }
  return toks;
}

function autoClose(src) {
  let d = 0;
  for (const c of src) { if (c === '(') d++; else if (c === ')') d--; }
  return d > 0 ? src + ')'.repeat(d) : src;
}
function trimTail(src) {
  return src.replace(/(?:[+\-*/^]|[a-z]+\()+$/, '');
}
function openDepth(src) {
  let d = 0;
  for (const c of src) { if (c === '(') d++; else if (c === ')') d--; }
  return d;
}

/* ---------------- Engine: Pratt parser ---------------- */
class Parser {
  constructor(toks) { this.toks = toks; this.pos = 0; }
  peek() { return this.toks[this.pos]; }
  next() { return this.toks[this.pos++]; }
  expect(t) {
    const tk = this.next();
    if (!tk || tk.t !== t) throw calcError('Invalid expression');
  }
  prefix() {
    const tk = this.next();
    if (!tk) throw calcError('Invalid expression');
    if (tk.t === 'num') return { ty: 'num', v: tk.v };
    if (tk.t === 'const') return { ty: 'const', v: tk.v };
    if (tk.t === '-') return { ty: 'neg', v: this.expr(2.5) };
    if (tk.t === '+') return this.expr(2.5);
    if (tk.t === '(') { const e = this.expr(1); this.expect(')'); return e; }
    if (tk.t === 'fn') {
      this.expect('(');
      const a = this.expr(1); this.expect(')');
      return { ty: 'fn', name: tk.v, arg: a };
    }
    throw calcError('Invalid expression');
  }
  expr(min) {
    let left = this.prefix();
    for (;;) {
      const tk = this.peek();
      if (!tk || tk.t === ')') break;
      if (tk.t === '+' || tk.t === '-') {
        if (1 < min) break;
        this.next();
        left = { ty: 'bin', op: tk.t, l: left, r: this.expr(2) }; continue;
      }
      if (tk.t === '*' || tk.t === '/') {
        if (2 < min) break;
        this.next();
        left = { ty: 'bin', op: tk.t, l: left, r: this.expr(3) }; continue;
      }
      if (tk.t === '^') {
        if (3 < min) break;
        this.next();
        left = { ty: 'bin', op: '^', l: left, r: this.expr(3) }; continue;
      }
      if (tk.t === '%') { if (4 < min) break; this.next(); left = { ty: 'pct', v: left }; continue; }
      if (tk.t === '!') { if (4 < min) break; this.next(); left = { ty: 'fact', v: left }; continue; }
      if (tk.t === 'num' || tk.t === 'const' || tk.t === 'fn' || tk.t === '(') {
        if (2 < min) break;
        left = { ty: 'bin', op: '*', l: left, r: this.expr(3), implicit: true }; continue;
      }
      break;
    }
    return left;
  }
}

/* ---------------- Engine: evaluation ---------------- */
function factorial(n) {
  if (n < 0 || Math.round(n) !== n) throw calcError('Factorial needs a whole number');
  if (n > 170) throw calcError('Factorial is too large');
  let p = 1;
  for (let k = 2; k <= n; k++) p *= k;
  return p;
}

function ev(n, root, ctx) {
  switch (n.ty) {
    case 'num': return n.v;
    case 'const':
      if (n.v === 'pi') return Math.PI;
      if (n.v === 'e') return Math.E;
      if (n.v === 'ans') return S.ans ?? 0;
      if (n.v === 'mem') return S.mem ?? 0;
      throw calcError('Invalid expression');
    case 'neg': return -ev(n.v, root, ctx);
    case 'pct': return ev(n.v, root, ctx) / 100;
    case 'fact': return factorial(ev(n.v, root, ctx));
    case 'fn': {
      const a = ev(n.arg, root, ctx);
      const toRad = (x) => S.angle === 'deg' ? x * Math.PI / 180 : x;
      const fromRad = (x) => S.angle === 'deg' ? x * 180 / Math.PI : x;
      switch (n.name) {
        case 'sin': return Math.sin(toRad(a));
        case 'cos': return Math.cos(toRad(a));
        case 'tan': {
          if (S.angle === 'deg' && ((a % 180) + 180) % 180 === 90) throw calcError('Undefined for this angle');
          return Math.tan(toRad(a));
        }
        case 'asin':
          if (a < -1 || a > 1) throw calcError('Value must be between ' + MINUS + '1 and 1');
          return fromRad(Math.asin(a));
        case 'acos':
          if (a < -1 || a > 1) throw calcError('Value must be between ' + MINUS + '1 and 1');
          return fromRad(Math.acos(a));
        case 'atan': return fromRad(Math.atan(a));
        case 'ln':
          if (a <= 0) throw calcError('Logarithm needs a positive number');
          return Math.log(a);
        case 'log':
          if (a <= 0) throw calcError('Logarithm needs a positive number');
          return Math.log10(a);
        case 'sqrt':
          if (a < 0) throw calcError('Root of a negative number');
          return Math.sqrt(a);
        case 'cbrt': return Math.cbrt(a);
      }
      throw calcError('Invalid expression');
    }
    case 'bin': {
      const l = ev(n.l, root, ctx);
      const rp = n.r.ty === 'pct';
      let r, res;
      if (n.op === '+' || n.op === '-') {
        r = rp ? l * ev(n.r.v, root, ctx) / 100 : ev(n.r, root, ctx);
        res = n.op === '+' ? l + r : l - r;
      } else {
        r = rp ? ev(n.r.v, root, ctx) / 100 : ev(n.r, root, ctx);
        if (n.op === '*') res = l * r;
        else if (n.op === '/') {
          if (r === 0) throw calcError('Cannot divide by zero');
          res = l / r;
        } else {
          res = Math.pow(l, r);
          if (Number.isNaN(res)) throw calcError('Result is not a real number');
        }
      }
      if (n === root && '+-*/'.includes(n.op)) ctx.repeat = { op: n.op, r };
      return res;
    }
  }
  throw calcError('Invalid expression');
}

function evaluate(src, { trim = false } = {}) {
  const body = trim ? trimTail(src) : src;
  if (!body) return null;
  const toks = lex(autoClose(body));
  if (!toks.length) return null;
  const p = new Parser(toks);
  const ast = p.expr(1);
  if (p.pos < toks.length) throw calcError('Invalid expression');
  const ctx = { repeat: null };
  const v = ev(ast, ast, ctx);
  if (Number.isNaN(v)) throw calcError('Invalid expression');
  if (!Number.isFinite(v)) throw calcError('Result is too large');
  return { value: v, repeat: ctx.repeat };
}

/* ---------------- Number formatting ---------------- */
const round12 = (v) => { const r = Number(v.toPrecision(12)); return Object.is(r, -0) ? 0 : r; };

function fmt(v) {
  const r = round12(v);
  const s = String(r);
  const a = Math.abs(r);
  if (a !== 0 && (a >= 1e15 || s.includes('e'))) {
    let [m, ex] = r.toExponential(8).split('e');
    m = m.replace(/\.?0+$/, '');
    const e = parseInt(ex, 10);
    const es = e < 0 ? MINUS + Math.abs(e) : String(e);
    return {
      html: m.replace('-', MINUS) + '\u00D710<sup>' + es + '</sup>',
      text: m.replace('-', MINUS) + '\u00D710^' + e,
      plain: m + 'e' + e
    };
  }
  const neg = s[0] === '-';
  const body = neg ? s.slice(1) : s;
  const [ip, fp] = body.split('.');
  const grouped = ip.replace(/\B(?=(\d{3})+(?!\d))/g, THIN);
  const t = (neg ? MINUS : '') + grouped + (fp ? '.' + fp : '');
  return { html: t, text: t, plain: s };
}

function groupTyped(src) {
  const neg = src[0] === '-';
  const body = neg ? src.slice(1) : src;
  const [ip, fp] = body.split('.');
  const grouped = (ip || '0').replace(/\B(?=(\d{3})+(?!\d))/g, THIN);
  return (neg ? MINUS : '') + grouped + (body.includes('.') ? '.' + (fp || '') : '');
}

function plainFull(v) {
  let s = String(round12(v));
  if (!s.includes('e')) return s;
  const neg = s[0] === '-';
  if (neg) s = s.slice(1);
  let [m, ex] = s.split('e');
  const e = parseInt(ex, 10);
  const dot = m.indexOf('.');
  const digits = m.replace('.', '');
  const intLen = (dot < 0 ? m.length : dot) + e;
  let out;
  if (intLen <= 0) out = '0.' + '0'.repeat(-intLen) + digits;
  else if (intLen >= digits.length) out = digits + '0'.repeat(intLen - digits.length);
  else out = digits.slice(0, intLen) + '.' + digits.slice(intLen);
  out = out.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  return (neg ? '-' : '') + out;
}

/* ---------------- Pretty expression rendering ---------------- */
const FN_PRETTY = {
  sin: 'sin', cos: 'cos', tan: 'tan',
  asin: 'sin<sup>\u22121</sup>', acos: 'cos<sup>\u22121</sup>', atan: 'tan<sup>\u22121</sup>',
  ln: 'ln', log: 'log', sqrt: '\u221A', cbrt: '\u221B'
};
const OP_PRETTY = { '+': '+', '-': MINUS, '*': '\u00D7', '/': '\u00F7' };

function prettyExpr(src) {
  let toks;
  try { toks = lex(src); } catch (_) { return escapeHtml(src); }
  let out = '', prev = null, prevPrev = null;
  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    if (tk.t === 'num') {
      if (prev && prev.t === '^' && /^\d+$/.test(tk.raw)) out += '<sup>' + tk.raw + '</sup>';
      else out += tk.raw.replace('-', MINUS);
    } else if ('+-*/'.includes(tk.t)) {
      const unary = !prev || prev.t === '(' || prev.t === '^' || prev.t === 'fn' || '+-*/'.includes(prev.t);
      const g = OP_PRETTY[tk.t];
      out += unary ? '<span class="op">' + g + '</span>'
                   : '<span class="op">' + THIN + g + THIN + '</span>';
    } else if (tk.t === '^') {
      out += '<span class="op">^</span>';
    } else if (tk.t === '(') {
      out += '<span class="par">(</span>';
    } else if (tk.t === ')') {
      out += '<span class="par">)</span>';
    } else if (tk.t === '%' || tk.t === '!') {
      out += '<span class="post">' + tk.t + '</span>';
    } else if (tk.t === 'fn') {
      out += '<span class="fn">' + FN_PRETTY[tk.v] + '</span><span class="par">(</span>';
    } else if (tk.t === 'const') {
      const map = { pi: '\u03C0', e: 'e', ans: 'Ans', mem: 'M' };
      out += '<span class="cst">' + map[tk.v] + '</span>';
    }
    prevPrev = prev; prev = tk;
  }
  const d = openDepth(src);
  if (d > 0) out += '<span class="ghost">' + ')'.repeat(d) + '</span>';
  return out;
}
function escapeHtml(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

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
  toasts: $('#toasts'), netDot: $('#netDot'), netLabel: $('#netLabel'), metaTheme: $('#metaTheme')
};

const mqLandscape = matchMedia('(orientation: landscape) and (max-height: 560px)');
const mqDark = matchMedia('(prefers-color-scheme: dark)');
const isLandscape = () => mqLandscape.matches;

/* ---------------- Key definitions ---------------- */
const BASIC_KEYS = [
  { k: 'ac',   lbl: 'AC', cls: 'util danger', aria: 'All clear' },
  { k: 'back', icon: 'i-back', cls: 'util', aria: 'Backspace' },
  { k: 'pct',  lbl: '%', cls: 'util', aria: 'Percent' },
  { k: 'div',  lbl: '\u00F7', cls: 'op', aria: 'Divide' },
  { k: '7', lbl: '7' }, { k: '8', lbl: '8' }, { k: '9', lbl: '9' },
  { k: 'mul', lbl: '\u00D7', cls: 'op', aria: 'Multiply' },
  { k: '4', lbl: '4' }, { k: '5', lbl: '5' }, { k: '6', lbl: '6' },
  { k: 'sub', lbl: MINUS, cls: 'op', aria: 'Subtract' },
  { k: '1', lbl: '1' }, { k: '2', lbl: '2' }, { k: '3', lbl: '3' },
  { k: 'add', lbl: '+', cls: 'op', aria: 'Add' },
  { k: 'neg', lbl: '\u00B1', cls: 'util', aria: 'Toggle sign' },
  { k: '0', lbl: '0' },
  { k: 'dot', lbl: '.', aria: 'Decimal point' },
  { k: 'eq', lbl: '=', cls: 'eq', aria: 'Equals' }
];

const SCI_KEYS = [
  { k: 'inv',    lbl: 'INV',            invLbl: 'INV',              aria: 'Inverse functions' },
  { k: 'sin',    lbl: 'sin',            invLbl: 'sin<sup>\u22121</sup>', aria: 'Sine' },
  { k: 'cos',    lbl: 'cos',            invLbl: 'cos<sup>\u22121</sup>', aria: 'Cosine' },
  { k: 'tan',    lbl: 'tan',            invLbl: 'tan<sup>\u22121</sup>', aria: 'Tangent' },
  { k: 'sqrt',   lbl: '\u221A',         invLbl: '\u221B',           aria: 'Square root' },
  { k: 'pow2',   lbl: 'x<sup>2</sup>',  invLbl: 'x<sup>3</sup>',    aria: 'Square' },
  { k: 'pow',    lbl: 'x<sup>y</sup>',  invLbl: 'x<sup>y</sup>',    aria: 'Power' },
  { k: 'ln',     lbl: 'ln',             invLbl: 'e<sup>x</sup>',    aria: 'Natural logarithm' },
  { k: 'log',    lbl: 'log',            invLbl: '10<sup>x</sup>',   aria: 'Logarithm base 10' },
  { k: 'fact',   lbl: 'n!',             invLbl: 'n!',               aria: 'Factorial' },
  { k: 'lparen', lbl: '(',              invLbl: '(',                aria: 'Open parenthesis' },
  { k: 'rparen', lbl: ')',              invLbl: ')',                aria: 'Close parenthesis' },
  { k: 'pi',     lbl: '\u03C0',         invLbl: '\u03C0',           aria: 'Pi' },
  { k: 'euler',  lbl: 'e',              invLbl: 'e',                aria: 'Euler number' },
  { k: 'recip',  lbl: '1/x',            invLbl: '1/x',              aria: 'Reciprocal' }
];

function buildKeys() {
  let idx = 0;
  const make = (def, sci) => {
    const b = document.createElement('button');
    b.className = 'key' + (sci ? ' sci' : '') + (def.cls ? ' ' + def.cls : '');
    b.dataset.k = def.k;
    if (sci) b.dataset.sci = '1';
    b.setAttribute('aria-label', def.aria || def.lbl);
    b.title = def.aria || def.lbl;
    b.style.setProperty('--i', idx++);
    b.innerHTML = def.icon
      ? '<svg class="ic"><use href="#' + def.icon + '"/></svg>'
      : '<span class="lbl">' + def.lbl + '</span>';
    return b;
  };
  SCI_KEYS.forEach(d => el.sciGrid.appendChild(make(d, true)));
  BASIC_KEYS.forEach(d => el.basicGrid.appendChild(make(d, false)));
}

function refreshSciLabels() {
  el.sciGrid.querySelectorAll('button').forEach(b => {
    const def = SCI_KEYS.find(d => d.k === b.dataset.k);
    if (!def) return;
    b.querySelector('.lbl').innerHTML = S.inv ? def.invLbl : def.lbl;
    if (def.k === 'inv') b.classList.toggle('inv-on', S.inv);
  });
}

/* ---------------- Input handling ---------------- */
const VE = /(?:ans|mem|pi|e|[0-9.)!%])$/;          /* expression ends with a value */
const NUM_TAIL = /(\d+\.?\d*|\.\d+)$/;
const TOKEN_TAIL = /(asin\(|acos\(|atan\(|sin\(|cos\(|tan\(|sqrt\(|cbrt\(|ln\(|log\(|ans|mem|pi|\^2|\^3|e|.)$/;
const MAX_LEN = 120;

let nudgePending = false;
const nudge = () => { nudgePending = true; };

function openIndexAtEnd(src) {
  let d = 0;
  for (let i = src.length - 1; i >= 0; i--) {
    if (src[i] === ')') d++;
    else if (src[i] === '(') { d--; if (d === 0) return i; }
  }
  return -1;
}

function appendLiteral(lit) {
  if (S.justEq || !S.expr) { S.expr = lit; S.justEq = false; }
  else {
    if (VE.test(S.expr) && !/[0-9.]$/.test(S.expr)) S.expr += '*';
    S.expr += lit;
  }
}

function insertValue(v) {
  const s = plainFull(v);
  appendLiteral(s[0] === '-' ? '(' + s + ')' : s);
}

function handleKey(k) {
  const before = S.expr + '|' + S.justEq + '|' + S.error;
  if (S.error && k !== 'eq') S.error = null;
  if (k !== 'eq' && k !== 'back' && k !== 'ac') { /* editing continues */ }

  const fresh = () => { S.expr = ''; S.justEq = false; };
  const cap = () => { if (S.expr.length >= MAX_LEN) { nudge(); return true; } return false; };

  if (/^[0-9]$/.test(k)) {
    if (S.justEq) fresh();
    if (cap()) return changed(before);
    const wm = /\(-(\d+\.?\d*|\.\d+)\)$/.exec(S.expr);
    if (wm) {
      const inner = wm[1];
      const base = S.expr.slice(0, S.expr.length - wm[0].length);
      const next = inner === '0' ? k : inner + k;
      if (next.replace('.', '').length <= 15) S.expr = base + '(-' + next + ')';
      else nudge();
      return changed(before);
    }
    if (VE.test(S.expr) && !/[0-9.]$/.test(S.expr)) S.expr += '*';
    const seg = (S.expr.match(/[\d.]+$/) || [''])[0];
    if (seg === '0') S.expr = S.expr.slice(0, -1) + k;
    else if (seg.replace('.', '').length >= 15) nudge();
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
    case 'pct':
      if (S.justEq) { S.expr = 'ans%'; S.justEq = false; return changed(before); }
      if (cap()) return changed(before);
      if (VE.test(S.expr)) S.expr += '%'; else nudge();
      return changed(before);
    case 'neg': {
      if (S.justEq) { S.expr = '(-ans)'; S.justEq = false; return changed(before); }
      if (!S.expr) { S.expr = '(-'; return changed(before); }
      const m = NUM_TAIL.exec(S.expr);
      if (m) {
        const w = '(-' + m[0] + ')';
        if (S.expr.endsWith(w)) S.expr = S.expr.slice(0, -w.length) + m[0];
        else S.expr = S.expr.slice(0, m.index) + w;
        return changed(before);
      }
      if (S.expr.endsWith(')')) {
        const i = openIndexAtEnd(S.expr);
        if (i >= 0) {
          const g = S.expr.slice(i);
          const w = '(-' + g + ')';
          if (S.expr.endsWith(w)) {
            const inner = S.expr.slice(2, -1);
            S.expr = inner;
          } else S.expr = S.expr.slice(0, i) + w;
          return changed(before);
        }
      }
      const cm = /(ans|mem|pi|e)$/.exec(S.expr);
      if (cm) {
        const w = '(-' + cm[0] + ')';
        if (S.expr.endsWith(w)) S.expr = S.expr.slice(0, -w.length) + cm[0];
        else S.expr = S.expr.slice(0, cm.index) + w;
        return changed(before);
      }
      nudge();
      return changed(before);
    }
    case 'back': {
      if (S.justEq) {
        const s = plainFull(S.ans ?? 0);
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
    case 'sin': case 'cos': case 'tan': {
      const name = S.inv ? 'a' + k : k;
      if (S.justEq) { S.expr = name + '(ans'; S.justEq = false; }
      else { if (cap()) return changed(before); if (VE.test(S.expr)) S.expr += '*'; S.expr += name + '('; }
      return changed(before);
    }
    case 'sqrt': {
      const name = S.inv ? 'cbrt' : 'sqrt';
      if (S.justEq) { S.expr = name + '(ans'; S.justEq = false; }
      else { if (cap()) return changed(before); if (VE.test(S.expr)) S.expr += '*'; S.expr += name + '('; }
      return changed(before);
    }
    case 'ln': case 'log': {
      if (S.inv) {
        const base = k === 'ln' ? 'e' : '10';
        if (S.justEq) { S.expr = base + '^(ans'; S.justEq = false; }
        else { if (cap()) return changed(before); if (VE.test(S.expr)) S.expr += '*'; S.expr += base + '^('; }
      } else {
        if (S.justEq) { S.expr = k + '(ans'; S.justEq = false; }
        else { if (cap()) return changed(before); if (VE.test(S.expr)) S.expr += '*'; S.expr += k + '('; }
      }
      return changed(before);
    }
    case 'pow2': {
      const p = S.inv ? '^3' : '^2';
      if (S.justEq) { S.expr = 'ans' + p; S.justEq = false; return changed(before); }
      if (cap()) return changed(before);
      if (VE.test(S.expr)) S.expr += p; else nudge();
      return changed(before);
    }
    case 'pow':
      if (S.justEq) { S.expr = 'ans^'; S.justEq = false; return changed(before); }
      if (cap()) return changed(before);
      if (VE.test(S.expr)) S.expr += '^'; else nudge();
      return changed(before);
    case 'fact':
      if (S.justEq) { S.expr = 'ans!'; S.justEq = false; return changed(before); }
      if (cap()) return changed(before);
      if (VE.test(S.expr)) S.expr += '!'; else nudge();
      return changed(before);
    case 'lparen':
      if (S.justEq) fresh();
      if (cap()) return changed(before);
      if (VE.test(S.expr)) S.expr += '*('; else S.expr += '(';
      return changed(before);
    case 'rparen':
      if (openDepth(S.expr) > 0 && VE.test(S.expr)) S.expr += ')'; else nudge();
      return changed(before);
    case 'pi': case 'euler': {
      const c = k === 'pi' ? 'pi' : 'e';
      if (S.justEq) { S.expr = c; S.justEq = false; return changed(before); }
      if (cap()) return changed(before);
      if (VE.test(S.expr)) S.expr += '*' + c; else S.expr += c;
      return changed(before);
    }
    case 'recip': {
      if (S.justEq) { S.expr = '1/(ans)'; S.justEq = false; return changed(before); }
      if (!S.expr) { S.expr = '1/('; return changed(before); }
      const m = NUM_TAIL.exec(S.expr);
      if (m) { S.expr = S.expr.slice(0, m.index) + '1/(' + m[0] + ')'; return changed(before); }
      if (S.expr.endsWith(')')) {
        const i = openIndexAtEnd(S.expr);
        if (i >= 0) { S.expr = S.expr.slice(0, i) + '1/(' + S.expr.slice(i) + ')'; return changed(before); }
      }
      const cm = /(ans|mem|pi|e)$/.exec(S.expr);
      if (cm) { S.expr = S.expr.slice(0, cm.index) + '1/(' + cm[0] + ')'; return changed(before); }
      nudge();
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
      toast('Memory cleared', { icon: 'i-check' });
      Sound.memory(); haptic(10);
      persist();
      return changed(before);
    case 'mplus': case 'mminus': {
      const v = currentValue();
      if (v == null) { nudge(); toast('Nothing to store yet', { icon: 'i-alert', warn: true }); return changed(before); }
      S.mem = round12((S.mem ?? 0) + (k === 'mplus' ? v : -v));
      el.chipMem.classList.remove('flash');
      void el.chipMem.offsetWidth;
      el.chipMem.classList.add('flash');
      toast('Memory: ' + fmt(S.mem).text, { icon: 'i-check' });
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
  if (S.justEq) return S.ans;
  if (!S.expr) return S.ans;
  if (/^(?:\d+\.?\d*|\.\d+)$/.test(S.expr)) return parseFloat(S.expr);
  try { const r = evaluate(S.expr, { trim: true }); return r ? r.value : S.ans; }
  catch (_) { return S.ans; }
}

function doEquals() {
  /* Repeat previous operation */
  if ((S.justEq || !S.expr) && S.repeat && S.ans != null) {
    const prev = S.ans;
    const src = 'ans' + S.repeat.op + '(' + plainFull(S.repeat.r) + ')';
    try {
      const r = evaluate(src);
      const glyph = OP_PRETTY[S.repeat.op];
      pushHistory(src, r.value, fmt(prev).text + ' ' + glyph + ' ' + fmt(S.repeat.r).text);
      S.ans = r.value; S.repeat = r.repeat; S.justEq = true; S.error = null;
      S.lastEq = fmt(prev).text + ' ' + glyph + ' ' + fmt(r.repeat ? r.repeat.r : 0).text;
      eqFeedback();
    } catch (err) { eqError(err); }
    persist();
    return;
  }
  if (!S.expr) return;
  try {
    const r = evaluate(S.expr, { trim: true });
    if (!r) return;
    const pretty = prettyExpr(autoClose(trimTail(S.expr))) + ' =';
    pushHistory(S.expr, r.value, pretty);
    S.ans = r.value; S.repeat = r.repeat; S.justEq = true; S.error = null;
    S.lastEq = pretty;
    eqFeedback();
  } catch (err) { eqError(err); }
  persist();
}

function eqFeedback() {
  Sound.equals(); haptic(14);
  const eqBtn = el.basicGrid.querySelector('[data-k="eq"]');
  eqBtn.classList.remove('glow'); void eqBtn.offsetWidth; eqBtn.classList.add('glow');
  el.lineMain.classList.remove('pop'); void el.lineMain.offsetWidth; el.lineMain.classList.add('pop');
  el.announcer.textContent = 'Result: ' + fmt(S.ans).text;
}
function eqError(err) {
  S.error = err.calc ? err.message : 'Invalid expression';
  S.justEq = false;
  Sound.error(); haptic([30, 40, 30]);
  el.lineMain.classList.remove('shake'); void el.lineMain.offsetWidth; el.lineMain.classList.add('shake');
}

/* ---------------- History ---------------- */
function pushHistory(e, r, pretty) {
  S.history.unshift({ e, r, p: pretty || null, t: Date.now() });
  if (S.history.length > 100) S.history.length = 100;
}

function dayLabel(t) {
  const d = new Date(t), now = new Date();
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = (startOf(now) - startOf(d)) / 86400000;
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
const timeLabel = (t) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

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
      '<h3>No calculations yet</h3><p>Results will appear here as you calculate, ready to reuse with a tap.</p></div>';
    return;
  }
  let html = '', lastDay = null;
  S.history.forEach((h, i) => {
    const day = dayLabel(h.t);
    if (day !== lastDay) { html += '<div class="hist-day">' + day + '</div>'; lastDay = day; }
    const pretty = h.p || (prettyExpr(autoClose(h.e)) + ' =');
    html +=
      '<div class="hist-row" data-i="' + i + '">' +
        '<button class="hist-main hist-expr-btn" data-act="expr" aria-label="Edit expression">' +
          '<span class="hist-expr">' + pretty + '</span>' +
          '<span class="hist-time">' + timeLabel(h.t) + '</span>' +
        '</button>' +
        '<button class="hist-res-btn" data-act="result" aria-label="Insert result">' +
          '<span class="hist-result">' + fmt(h.r).html + '</span>' +
        '</button>' +
        '<button class="hist-copy" data-act="copy" aria-label="Copy result"><svg class="ic"><use href="#i-copy"/></svg></button>' +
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
  const d = S.expr && !S.justEq ? openDepth(S.expr) : 0;
  el.chipParen.hidden = d <= 0;
  if (d > 0) el.chipParen.textContent = '( ' + d;

  /* Preview */
  S.previewVal = null;
  if (!S.justEq && S.expr && !/^(?:\d+\.?\d*|\.\d+)$/.test(S.expr)) {
    try { const r = evaluate(S.expr, { trim: true }); if (r) S.previewVal = r.value; }
    catch (_) { /* silent while typing */ }
  }

  /* Top line */
  if (S.lastEq) {
    el.lineTop.innerHTML = S.lastEq;
    el.lineTop.classList.toggle('dim', !S.justEq);
  } else el.lineTop.innerHTML = '';

  /* Main line */
  if (S.justEq && S.ans != null) el.lineMain.innerHTML = fmt(S.ans).html;
  else if (!S.expr) el.lineMain.innerHTML = '0';
  else if (/^(?:\d+\.?\d*|\.\d+)$/.test(S.expr)) el.lineMain.innerHTML = groupTyped(S.expr);
  else el.lineMain.innerHTML = prettyExpr(S.expr);
  el.lineMain.classList.toggle('err', !!S.error);

  /* Sub line */
  if (S.error) {
    el.lineSub.className = 'line-sub error';
    el.lineSub.innerHTML = '<svg class="ic"><use href="#i-alert"/></svg><span>' + escapeHtml(S.error) + '</span>';
  } else {
    el.lineSub.className = 'line-sub';
    el.lineSub.innerHTML = (!S.justEq && S.previewVal != null) ? '= ' + fmt(S.previewVal).html : '';
  }

  /* Toolbar */
  const sciVisible = S.sci || isLandscape();
  el.sciWrap.classList.toggle('open', S.sci);
  el.btnSci.setAttribute('aria-pressed', String(S.sci));
  el.angleSeg.hidden = !sciVisible;
  el.memKeys.hidden = !(sciVisible || S.mem != null);
  el.memKeys.classList.toggle('live', S.mem != null);
  el.btnMC.disabled = el.btnMR.disabled = S.mem == null;
  el.modeLabel.hidden = sciVisible;
  el.modeLabel.textContent = 'Standard';
  el.angleSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.angle === S.angle));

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
const OP_KEYS = new Set(['add','sub','mul','div','pct','pow','pow2','fact','lparen','rparen']);

function press(btn) {
  const k = btn.dataset.k;
  nudgePending = false;
  const did = handleKey(k);
  if (did && !nudgePending) {
    if (k === 'eq') { /* handled in doEquals */ }
    else if (k === 'ac') { Sound.clear(); haptic(10); }
    else if (k === 'mc' || k === 'mr' || k === 'mplus' || k === 'mminus') { /* own feedback */ }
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
    if (!btn) return;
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
  /* Keyboard / assistive-tech activation */
  el.pad.addEventListener('click', (e) => {
    const btn = e.target.closest('button.key');
    if (btn && e.detail === 0) { Sound.unlock(); press(btn); }
  });
  el.pad.addEventListener('contextmenu', (e) => e.preventDefault());

  el.memKeys.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    e.preventDefault();
    Sound.unlock();
    nudgePending = false;
    handleKey(btn.dataset.k);
    render(); persist();
  });
  el.memKeys.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (btn && !btn.disabled && e.detail === 0) { handleKey(btn.dataset.k); render(); persist(); }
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
  const t = document.createElement('div');
  t.className = 'toast' + (warn ? ' warn' : '');
  t.innerHTML = '<svg class="ic"><use href="#' + icon + '"/></svg><span>' + escapeHtml(msg) + '</span>';
  let actionBtn = null;
  if (action) {
    actionBtn = document.createElement('button');
    actionBtn.textContent = action.label;
    t.appendChild(actionBtn);
  }
  el.toasts.appendChild(t);
  const dismiss = () => {
    t.classList.add('out');
    t.addEventListener('animationend', () => t.remove(), { once: true });
  };
  if (action) actionBtn.addEventListener('click', () => { clearTimeout(toastTimer); action.fn(); dismiss(); });
  if (duration > 0) toastTimer = setTimeout(dismiss, duration);
}

/* ---------------- Clipboard ---------------- */
async function copyText(text, label = 'Result copied') {
  try {
    await navigator.clipboard.writeText(text);
    toast(label, { icon: 'i-copy' });
    haptic(10);
  } catch (_) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
      toast(label, { icon: 'i-copy' });
    } catch (__) { toast('Copy is not available', { icon: 'i-alert', warn: true }); }
  }
}

function bindDisplay() {
  const doCopy = () => {
    const v = S.justEq ? S.ans
      : (S.previewVal != null ? S.previewVal
      : (/^(?:\d+\.?\d*|\.\d+)$/.test(S.expr) ? parseFloat(S.expr) : S.ans));
    if (v == null) return;
    copyText(fmt(v).plain);
  };
  el.lineMain.addEventListener('click', doCopy);
  el.lineMain.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); doCopy(); }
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
  renderHistory();
  sheetOpen = true;
  lastFocus = document.activeElement;
  el.scrim.classList.add('show');
  el.sheet.classList.add('open');
  el.app.setAttribute('aria-hidden', 'false');
  el.sheet.querySelector('.clear-btn').focus({ preventScroll: true });
}
function closeSheet() {
  if (!sheetOpen) return;
  sheetOpen = false;
  el.scrim.classList.remove('show');
  el.sheet.classList.remove('open');
  el.sheet.style.transform = '';
  el.scrim.style.opacity = '';
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}

function bindSheet() {
  el.btnHistory.addEventListener('click', () => { Sound.unlock(); Sound.tick(); openSheet(); });
  el.scrim.addEventListener('click', closeSheet);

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
    if (dy > 110 || vel > 0.55) { el.sheet.style.transform = ''; closeSheet(); }
    else el.sheet.style.transform = '';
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
      toast('Result inserted', { icon: 'i-check' });
    } else if (act === 'expr') {
      S.expr = h.e; S.justEq = false; S.error = null;
      closeSheet(); Sound.tick(); render(); persist();
      toast('Expression restored', { icon: 'i-check' });
    } else if (act === 'copy') {
      copyText(fmt(h.r).plain);
    }
  });

  /* Clear all with undo */
  el.btnClearHist.addEventListener('click', () => {
    if (!S.history.length) return;
    const snapshot = S.history.slice();
    S.history = [];
    renderHistory(); persist();
    Sound.clear(); haptic(10);
    toast('History cleared', {
      icon: 'i-trash', duration: 6000,
      action: { label: 'Undo', fn: () => { S.history = snapshot; renderHistory(); persist(); } }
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
        try { el.histList.setPointerCapture(e.pointerId); } catch (_) {}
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
        toast('Entry deleted', {
          icon: 'i-trash', duration: 5000,
          action: { label: 'Undo', fn: () => { S.history.splice(Math.min(i, S.history.length), 0, entry); renderHistory(); persist(); } }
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
  const t = resolvedTheme();
  document.documentElement.dataset.theme = t;
  el.metaTheme.content = t === 'dark' ? '#05070D' : '#F3F5FB';
  const icon = S.theme === 'auto' ? 'i-auto' : (S.theme === 'dark' ? 'i-moon' : 'i-sun');
  el.themeUse.setAttribute('href', '#' + icon);
  const label = 'Theme: ' + S.theme + (S.theme === 'auto' ? ' (system)' : '');
  el.btnTheme.setAttribute('aria-label', label);
  el.btnTheme.title = label;
}
function bindTheme() {
  el.btnTheme.addEventListener('click', () => {
    S.theme = S.theme === 'auto' ? 'dark' : (S.theme === 'dark' ? 'light' : 'auto');
    applyTheme(); persist();
    Sound.tick(); haptic(8);
    toast('Theme: ' + (S.theme === 'auto' ? 'Auto (system)' : S.theme === 'dark' ? 'Dark' : 'Light'), { icon: 'i-check', duration: 1800 });
  });
  mqDark.addEventListener('change', () => { if (S.theme === 'auto') applyTheme(); });
}

/* ---------------- Sound toggle ---------------- */
function applySound() {
  el.soundUse.setAttribute('href', S.sound ? '#i-sound' : '#i-mute');
  el.btnSound.setAttribute('aria-pressed', String(S.sound));
  el.btnSound.setAttribute('aria-label', S.sound ? 'Sound on' : 'Sound off');
}
function bindSound() {
  el.btnSound.addEventListener('click', () => {
    S.sound = !S.sound;
    applySound(); persist();
    if (S.sound) { Sound.unlock(); Sound.tick(); }
    haptic(8);
    toast(S.sound ? 'Key sounds on' : 'Key sounds off', { icon: S.sound ? 'i-sound' : 'i-mute', duration: 1600 });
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
  '0':'0','1':'1','2':'2','3':'3','4':'4','5':'5','6':'6','7':'7','8':'8','9':'9',
  '.':'dot', ',':'dot', '+':'add', '-':'sub', '*':'mul', 'x':'mul', '/':'div',
  '%':'pct', '(':'lparen', ')':'rparen', '^':'pow', '!':'fact',
  'Enter':'eq', '=':'eq', 'Backspace':'back', 'Escape':'ac', 'Delete':'ac',
  'p':'pi', 'e':'euler'
};
function bindKeyboard() {
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (sheetOpen) { if (e.key === 'Escape') { e.preventDefault(); closeSheet(); } return; }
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
    if (choice.outcome === 'accepted') toast('Installing Cifra', { icon: 'i-install' });
    deferredPrompt = null;
    el.btnInstall.hidden = true;
  });
  window.addEventListener('appinstalled', () => {
    el.btnInstall.hidden = true;
    toast('Cifra installed', { icon: 'i-check' });
  });
}

let swRegistration = null, refreshing = false;
function bindServiceWorker() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) {
    el.netLabel.textContent = 'Local mode';
    return;
  }
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).then((reg) => {
      swRegistration = reg;
      el.netLabel.textContent = navigator.onLine ? 'Offline ready' : 'Working offline';
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            toast('Update ready', {
              icon: 'i-refresh', duration: 0,
              action: { label: 'Refresh', fn: () => { nw.postMessage({ type: 'SKIP_WAITING' }); } }
            });
          }
        });
      });
    }).catch(() => { el.netLabel.textContent = 'Online mode'; });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      location.reload();
    });
  });
  const netUpdate = () => {
    const off = !navigator.onLine;
    el.netDot.classList.toggle('off', off);
    el.netLabel.textContent = off ? 'Working offline' : 'Offline ready';
  };
  window.addEventListener('online', () => { netUpdate(); toast('Back online', { icon: 'i-check', duration: 1600 }); });
  window.addEventListener('offline', () => { netUpdate(); toast('You are offline. Everything still works.', { icon: 'i-alert', warn: true, duration: 3000 }); });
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
  window.addEventListener('resize', () => { fitMain(); });
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });

  if (!S.seenCopyTip) {
    S.seenCopyTip = true; persist();
    setTimeout(() => toast('Tip: tap the result to copy it', { icon: 'i-copy', duration: 4200 }), 1400);
  }
}

init();

})();