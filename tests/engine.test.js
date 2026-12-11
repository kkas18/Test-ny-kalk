'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');

const val = (src, opts) => E.evaluate(src, opts).value;
const near = (actual, expected, eps = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual}`);
const throwsCode = (src, code, opts) =>
  assert.throws(() => E.evaluate(src, opts), (e) => e.calc === true && e.code === code);

test('basic arithmetic and precedence', () => {
  assert.equal(val('1+2*3'), 7);
  assert.equal(val('(1+2)*3'), 9);
  assert.equal(val('10-4-3'), 3);
  assert.equal(val('100/10/2'), 5);
  assert.equal(val('2^3^2'), 512, 'power is right-associative');
  assert.equal(val('-2^2'), -4, 'unary minus binds looser than power');
  assert.equal(val('2*-3'), -6);
});

test('implicit multiplication', () => {
  assert.equal(val('2(3+4)'), 14);
  near(val('2pi'), 2 * Math.PI);
  assert.equal(val('(1+1)(2+2)'), 8);
});

test('Samsung-style percent', () => {
  assert.equal(val('200+10%'), 220);
  assert.equal(val('200-10%'), 180);
  assert.equal(val('50*10%'), 5);
  assert.equal(val('50%'), 0.5);
});

test('trigonometry in degrees and radians', () => {
  near(val('sin(30)'), 0.5);
  near(val('cos(60)'), 0.5);
  near(val('tan(45)'), 1);
  near(val('asin(1)'), 90);
  near(val('sin(pi/2)', { angle: 'rad' }), 1);
});

test('trig residue snaps to exact zero', () => {
  assert.equal(val('sin(180)'), 0);
  assert.equal(val('cos(90)'), 0);
  assert.equal(val('tan(180)'), 0);
  assert.equal(val('sin(pi)', { angle: 'rad' }), 0);
  assert.equal(val('sin(0.0000000000001)', { angle: 'rad' }), 1e-13, 'tiny arguments are not snapped');
});

test('functions, constants, factorial', () => {
  assert.equal(val('sqrt(16)'), 4);
  assert.equal(val('cbrt(27)'), 3);
  near(val('ln(e)'), 1);
  assert.equal(val('log(1000)'), 3);
  assert.equal(val('5!'), 120);
  assert.equal(val('0!'), 1);
  assert.equal(val('ans+1', { ans: 41 }), 42);
  assert.equal(val('mem*2', { mem: 4 }), 8);
});

test('unclosed parentheses are auto-closed', () => {
  assert.equal(val('sqrt(16'), 4);
  assert.equal(val('2*(3+4'), 14);
});

test('trim option drops a dangling operator or empty call', () => {
  assert.equal(E.evaluate('2+3*', { trim: true }).value, 5);
  assert.equal(E.evaluate('9+sin(', { trim: true }).value, 9);
  assert.equal(E.evaluate('', { trim: true }), null);
});

test('errors carry stable codes', () => {
  throwsCode('1/0', E.ERR.DIV_ZERO);
  throwsCode('sqrt(-1)', E.ERR.SQRT_NEG);
  throwsCode('ln(0)', E.ERR.LOG_DOMAIN);
  throwsCode('asin(2)', E.ERR.DOMAIN_TRIG);
  throwsCode('tan(90)', E.ERR.TAN_UNDEF);
  throwsCode('tan(270)', E.ERR.TAN_UNDEF);
  throwsCode('2.5!', E.ERR.FACT_INT);
  throwsCode('171!', E.ERR.FACT_BIG);
  throwsCode('(-8)^0.5', E.ERR.NOT_REAL);
  throwsCode('10^400', E.ERR.OVERFLOW);
  throwsCode('1..2', E.ERR.SYNTAX);
  throwsCode('foo(2)', E.ERR.SYNTAX);
  throwsCode('2+*3', E.ERR.SYNTAX);
  throwsCode('alert(1)', E.ERR.SYNTAX);
});

test('repeat-equals information', () => {
  assert.deepEqual(E.evaluate('5+3').repeat, { op: '+', r: 3 });
  assert.deepEqual(E.evaluate('2*4').repeat, { op: '*', r: 4 });
  assert.equal(E.evaluate('2^4').repeat, null);
});

test('format: grouping, decimal separator, scientific notation', () => {
  assert.equal(E.format(1234567.5).text, '1 234 567.5');
  assert.equal(E.format(1234567.5, { dec: ',' }).text, '1 234 567,5');
  assert.equal(E.format(1234567.5, { dec: ',' }).plain, '1234567.5', 'plain stays machine-readable');
  assert.equal(E.format(-3).text, '−3');
  assert.equal(E.format(0.1 + 0.2).text, '0.3');
  assert.equal(E.format(-0).text, '0');
  assert.equal(E.format(1e20).plain, '1e20');
  assert.equal(E.format(1.5e-9, { dec: ',' }).text, '1,5×10^-9');
});

test('formatTyped keeps a trailing separator while typing', () => {
  assert.equal(E.formatTyped('1234.'), '1 234.');
  assert.equal(E.formatTyped('1234.5', { dec: ',' }), '1 234,5');
  assert.equal(E.formatTyped('.5'), '0.5');
});

test('plainFull expands exponents', () => {
  assert.equal(E.plainFull(1e20), '100000000000000000000');
  assert.equal(E.plainFull(1.5e-9), '0.0000000015');
  assert.equal(E.plainFull(-2.5e-7), '-0.00000025');
  assert.equal(E.plainFull(42), '42');
});

test('lastOperandStart finds numbers, constants, groups and calls', () => {
  assert.equal(E.lastOperandStart('12+345'), 3);
  assert.equal(E.lastOperandStart('2*pi'), 2);
  assert.equal(E.lastOperandStart('3+(1+2)'), 2);
  assert.equal(E.lastOperandStart('3+sin(30)'), 2, 'includes the function name');
  assert.equal(E.lastOperandStart('3+asin(1)'), 2);
  assert.equal(E.lastOperandStart('(-5)'), 0);
  assert.equal(E.lastOperandStart('3+'), -1);
  assert.equal(E.lastOperandStart(''), -1);
});

test('helpers', () => {
  assert.equal(E.openDepth('((1+2)'), 1);
  assert.equal(E.autoClose('sin(cos(1'), 'sin(cos(1))');
  assert.equal(E.trimTail('2+3*'), '2+3');
  assert.equal(E.trimTail('2+sqrt('), '2');
});
