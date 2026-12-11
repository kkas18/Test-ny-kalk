/* ============================================================
   CIFRA — calculation engine
   Lexer + Pratt parser + AST evaluation (no eval, no Function)
   and number formatting. Pure: no DOM access, no global state.
   Loaded as a classic script in the browser (window.CifraEngine)
   and as a CommonJS module by the test suite (node --test).
   ============================================================ */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CifraEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const THIN = ' ';
  const MINUS = '−';

  /* Errors carry a stable code; the UI translates it. */
  const ERR = Object.freeze({
    SYNTAX: 'syntax',
    DIV_ZERO: 'divZero',
    FACT_INT: 'factInt',
    FACT_BIG: 'factBig',
    TAN_UNDEF: 'tanUndef',
    DOMAIN_TRIG: 'domainTrig',
    LOG_DOMAIN: 'logDomain',
    SQRT_NEG: 'sqrtNeg',
    NOT_REAL: 'notReal',
    OVERFLOW: 'overflow'
  });

  function calcError(code) {
    const e = new Error(code);
    e.calc = true;
    e.code = code;
    return e;
  }

  /* ---------------- Lexer ---------------- */
  const FNS = new Set(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'ln', 'log', 'sqrt', 'cbrt']);
  const CONSTS = new Set(['pi', 'e', 'ans', 'mem']);

  function lex(src) {
    const toks = [];
    let i = 0;
    const isD = (c) => c >= '0' && c <= '9';
    while (i < src.length) {
      const c = src[i];
      if (c === ' ') { i++; continue; }
      if (isD(c) || c === '.') {
        let j = i, dot = false;
        while (j < src.length && (isD(src[j]) || src[j] === '.')) {
          if (src[j] === '.') { if (dot) throw calcError(ERR.SYNTAX); dot = true; }
          j++;
        }
        const raw = src.slice(i, j);
        const v = parseFloat(raw);
        if (Number.isNaN(v)) throw calcError(ERR.SYNTAX);
        toks.push({ t: 'num', v, raw });
        i = j;
        continue;
      }
      if (c >= 'a' && c <= 'z') {
        let j = i;
        while (j < src.length && src[j] >= 'a' && src[j] <= 'z') j++;
        const name = src.slice(i, j);
        i = j;
        if (src[i] === '(') {
          if (!FNS.has(name)) throw calcError(ERR.SYNTAX);
          toks.push({ t: 'fn', v: name });
        } else {
          if (!CONSTS.has(name)) throw calcError(ERR.SYNTAX);
          toks.push({ t: 'const', v: name });
        }
        continue;
      }
      if ('+-*/^%!()'.includes(c)) { toks.push({ t: c }); i++; continue; }
      throw calcError(ERR.SYNTAX);
    }
    return toks;
  }

  /* ---------------- Source helpers ---------------- */
  function openDepth(src) {
    let d = 0;
    for (const c of src) { if (c === '(') d++; else if (c === ')') d--; }
    return d;
  }
  function autoClose(src) {
    const d = openDepth(src);
    return d > 0 ? src + ')'.repeat(d) : src;
  }
  /* Drop a dangling operator or an empty function call at the end ("2+", "3*sin("). */
  function trimTail(src) {
    return src.replace(/(?:[+\-*/^]|[a-z]+\()+$/, '');
  }
  /* Index of the "(" that opens the group closing at the end of src, or -1. */
  function openIndexAtEnd(src) {
    let d = 0;
    for (let i = src.length - 1; i >= 0; i--) {
      if (src[i] === ')') d++;
      else if (src[i] === '(') { d--; if (d === 0) return i; }
    }
    return -1;
  }
  /*
   * Start index of the last complete operand in src: a number, a constant,
   * a parenthesised group, or a function call such as "sin(30)".
   * Returns -1 when src does not end with an operand.
   */
  function lastOperandStart(src) {
    if (src.endsWith(')')) {
      let i = openIndexAtEnd(src);
      if (i < 0) return -1;
      while (i > 0 && src[i - 1] >= 'a' && src[i - 1] <= 'z') i--;
      return i;
    }
    let m = /(\d+\.?\d*|\.\d+)$/.exec(src);
    if (m) return m.index;
    m = /(ans|mem|pi|e)$/.exec(src);
    if (m) return m.index;
    return -1;
  }

  /* ---------------- Pratt parser ---------------- */
  class Parser {
    constructor(toks) { this.toks = toks; this.pos = 0; }
    peek() { return this.toks[this.pos]; }
    next() { return this.toks[this.pos++]; }
    expect(t) {
      const tk = this.next();
      if (!tk || tk.t !== t) throw calcError(ERR.SYNTAX);
    }
    prefix() {
      const tk = this.next();
      if (!tk) throw calcError(ERR.SYNTAX);
      if (tk.t === 'num') return { ty: 'num', v: tk.v };
      if (tk.t === 'const') return { ty: 'const', v: tk.v };
      if (tk.t === '-') return { ty: 'neg', v: this.expr(2.5) };
      if (tk.t === '+') return this.expr(2.5);
      if (tk.t === '(') { const e = this.expr(1); this.expect(')'); return e; }
      if (tk.t === 'fn') {
        this.expect('(');
        const a = this.expr(1);
        this.expect(')');
        return { ty: 'fn', name: tk.v, arg: a };
      }
      throw calcError(ERR.SYNTAX);
    }
    expr(min) {
      let left = this.prefix();
      for (;;) {
        const tk = this.peek();
        if (!tk || tk.t === ')') break;
        if (tk.t === '+' || tk.t === '-') {
          if (min > 1) break;
          this.next();
          left = { ty: 'bin', op: tk.t, l: left, r: this.expr(2) };
          continue;
        }
        if (tk.t === '*' || tk.t === '/') {
          if (min > 2) break;
          this.next();
          left = { ty: 'bin', op: tk.t, l: left, r: this.expr(3) };
          continue;
        }
        if (tk.t === '^') {
          if (min > 3) break;
          this.next();
          left = { ty: 'bin', op: '^', l: left, r: this.expr(3) };
          continue;
        }
        if (tk.t === '%') { if (min > 4) break; this.next(); left = { ty: 'pct', v: left }; continue; }
        if (tk.t === '!') { if (min > 4) break; this.next(); left = { ty: 'fact', v: left }; continue; }
        if (tk.t === 'num' || tk.t === 'const' || tk.t === 'fn' || tk.t === '(') {
          if (min > 2) break;
          left = { ty: 'bin', op: '*', l: left, r: this.expr(3), implicit: true };
          continue;
        }
        break;
      }
      return left;
    }
  }

  /* ---------------- Evaluation ---------------- */
  function factorial(n) {
    if (n < 0 || Math.round(n) !== n) throw calcError(ERR.FACT_INT);
    if (n > 170) throw calcError(ERR.FACT_BIG);
    let p = 1;
    for (let k = 2; k <= n; k++) p *= k;
    return p;
  }

  /*
   * Floating-point trig leaves residue where the exact answer is 0
   * (sin 180° = 1.22e-16). Snap that residue to 0, but only when the
   * argument itself is not tiny, so sin(1e-13) still returns 1e-13.
   */
  const TRIG_EPS = 1e-12;
  const snapTrig = (res, radArg) => (Math.abs(res) < TRIG_EPS && Math.abs(radArg) > 1e-6 ? 0 : res);

  function ev(n, root, ctx) {
    switch (n.ty) {
      case 'num': return n.v;
      case 'const':
        if (n.v === 'pi') return Math.PI;
        if (n.v === 'e') return Math.E;
        if (n.v === 'ans') return ctx.ans ?? 0;
        if (n.v === 'mem') return ctx.mem ?? 0;
        throw calcError(ERR.SYNTAX);
      case 'neg': return -ev(n.v, root, ctx);
      case 'pct': return ev(n.v, root, ctx) / 100;
      case 'fact': return factorial(ev(n.v, root, ctx));
      case 'fn': {
        const a = ev(n.arg, root, ctx);
        const deg = ctx.angle === 'deg';
        const toRad = (x) => (deg ? x * Math.PI / 180 : x);
        const fromRad = (x) => (deg ? x * 180 / Math.PI : x);
        switch (n.name) {
          case 'sin': return snapTrig(Math.sin(toRad(a)), toRad(a));
          case 'cos': return snapTrig(Math.cos(toRad(a)), toRad(a));
          case 'tan': {
            if (deg && ((a % 180) + 180) % 180 === 90) throw calcError(ERR.TAN_UNDEF);
            const r = Math.tan(toRad(a));
            if (Math.abs(r) > 1e15) throw calcError(ERR.TAN_UNDEF);
            return snapTrig(r, toRad(a));
          }
          case 'asin':
            if (a < -1 || a > 1) throw calcError(ERR.DOMAIN_TRIG);
            return fromRad(Math.asin(a));
          case 'acos':
            if (a < -1 || a > 1) throw calcError(ERR.DOMAIN_TRIG);
            return fromRad(Math.acos(a));
          case 'atan': return fromRad(Math.atan(a));
          case 'ln':
            if (a <= 0) throw calcError(ERR.LOG_DOMAIN);
            return Math.log(a);
          case 'log':
            if (a <= 0) throw calcError(ERR.LOG_DOMAIN);
            return Math.log10(a);
          case 'sqrt':
            if (a < 0) throw calcError(ERR.SQRT_NEG);
            return Math.sqrt(a);
          case 'cbrt': return Math.cbrt(a);
        }
        throw calcError(ERR.SYNTAX);
      }
      case 'bin': {
        const l = ev(n.l, root, ctx);
        const rp = n.r.ty === 'pct';
        let r, res;
        if (n.op === '+' || n.op === '-') {
          /* Samsung-style percent: 200 + 10% = 220 */
          r = rp ? l * ev(n.r.v, root, ctx) / 100 : ev(n.r, root, ctx);
          res = n.op === '+' ? l + r : l - r;
        } else {
          r = rp ? ev(n.r.v, root, ctx) / 100 : ev(n.r, root, ctx);
          if (n.op === '*') res = l * r;
          else if (n.op === '/') {
            if (r === 0) throw calcError(ERR.DIV_ZERO);
            res = l / r;
          } else {
            res = Math.pow(l, r);
            if (Number.isNaN(res)) throw calcError(ERR.NOT_REAL);
          }
        }
        if (n === root && '+-*/'.includes(n.op)) ctx.repeat = { op: n.op, r };
        return res;
      }
    }
    throw calcError(ERR.SYNTAX);
  }

  /**
   * Evaluate an expression in the internal syntax.
   * @param {string} src
   * @param {{trim?: boolean, angle?: 'deg'|'rad', ans?: number|null, mem?: number|null}} [opts]
   * @returns {{value: number, repeat: {op: string, r: number}|null} | null} null when empty
   */
  function evaluate(src, opts = {}) {
    const body = opts.trim ? trimTail(src) : src;
    if (!body) return null;
    const toks = lex(autoClose(body));
    if (!toks.length) return null;
    const p = new Parser(toks);
    const ast = p.expr(1);
    if (p.pos < toks.length) throw calcError(ERR.SYNTAX);
    const ctx = {
      repeat: null,
      angle: opts.angle === 'rad' ? 'rad' : 'deg',
      ans: opts.ans ?? null,
      mem: opts.mem ?? null
    };
    const v = ev(ast, ast, ctx);
    if (Number.isNaN(v)) throw calcError(ERR.SYNTAX);
    if (!Number.isFinite(v)) throw calcError(ERR.OVERFLOW);
    return { value: v, repeat: ctx.repeat };
  }

  /* ---------------- Number formatting ---------------- */
  const round12 = (v) => {
    const r = Number(v.toPrecision(12));
    return Object.is(r, -0) ? 0 : r;
  };
  const groupInt = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, THIN);

  /**
   * Format a value for display.
   * @param {number} v
   * @param {{dec?: string}} [opts] dec: decimal separator shown to the user
   * @returns {{html: string, text: string, plain: string}}
   *   html: for innerHTML, text: readable, plain: machine-readable ("." decimal)
   */
  function format(v, opts = {}) {
    const dec = opts.dec || '.';
    const r = round12(v);
    const s = String(r);
    const a = Math.abs(r);
    if (a !== 0 && (a >= 1e15 || s.includes('e'))) {
      let [m, ex] = r.toExponential(8).split('e');
      m = m.replace(/\.?0+$/, '');
      const e = parseInt(ex, 10);
      const es = e < 0 ? MINUS + Math.abs(e) : String(e);
      const md = m.replace('-', MINUS).replace('.', dec);
      return { html: md + '×10<sup>' + es + '</sup>', text: md + '×10^' + e, plain: m + 'e' + e };
    }
    const neg = s[0] === '-';
    const body = neg ? s.slice(1) : s;
    const [ip, fp] = body.split('.');
    const t = (neg ? MINUS : '') + groupInt(ip) + (fp ? dec + fp : '');
    return { html: t, text: t, plain: s };
  }

  /* Format a number the user is still typing (keeps a trailing separator). */
  function formatTyped(src, opts = {}) {
    const dec = opts.dec || '.';
    const neg = src[0] === '-';
    const body = neg ? src.slice(1) : src;
    const [ip, fp] = body.split('.');
    return (neg ? MINUS : '') + groupInt(ip || '0') + (body.includes('.') ? dec + (fp || '') : '');
  }

  /* Full decimal string without exponent, for re-inserting a value into an expression. */
  function plainFull(v) {
    let s = String(round12(v));
    if (!s.includes('e')) return s;
    const neg = s[0] === '-';
    if (neg) s = s.slice(1);
    const [m, ex] = s.split('e');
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

  return {
    ERR, THIN, MINUS, FNS, CONSTS,
    lex, openDepth, autoClose, trimTail, openIndexAtEnd, lastOperandStart,
    evaluate, round12, format, formatTyped, plainFull
  };
});
