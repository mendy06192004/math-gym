/* 數學健身房：自動出題產生器 */
(function (g) {
  var M = g.MathLib;
  function uid() { return 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function rng(seed) { var s = seed || Math.floor(Math.random() * 2147483646) + 1; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function R(rnd, a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
  function NZ(rnd, a, b) { var v; do { v = R(rnd, a, b); } while (v === 0); return v; }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a || 1; }
  function lcm(a, b) { return a / gcd(a, b) * b; }
  function fmt(n) { return n < 0 ? '(' + n + ')' : String(n); }
  function frac(n, d) { if (d < 0) { n = -n; d = -d; } var k = gcd(n, d); n /= k; d /= k; return d === 1 ? String(n) : n + '/' + d; }
  function ftex(n, d) { var s = frac(n, d); return M.vtex(s); }
  // 多項式：coef 由高次到低次，例如 [1,6,9] → x^2+6x+9
  function poly(c, v) {
    v = v || 'x';
    var deg = c.length - 1, out = '';
    c.forEach(function (k, i) {
      if (!k) return;
      var p = deg - i, a = Math.abs(k), term = (p === 0 ? String(a) : (a === 1 ? '' : a) + v + (p > 1 ? '^' + p : ''));
      out += (k < 0 ? '-' : (out ? '+' : '')) + term;
    });
    return out || '0';
  }
  function near(ans, n) {
    var out = [], r = M.rat(ans);
    var cand = r !== null ? [-r, r + 1, r - 1, r + 2, r - 2, r * 2, r + 3].map(function (x) { return Number.isInteger(x) ? String(x) : String(+x.toFixed(4)); }) : [];
    if (/^-?\d+\/\d+$/.test(ans)) { var p = ans.replace('-', '').split('/'), neg = ans[0] === '-'; cand = [(neg ? '' : '-') + p[0] + '/' + p[1], (neg ? '-' : '') + p[1] + '/' + p[0], (neg ? '-' : '') + (+p[0] + 1) + '/' + p[1], (neg ? '-' : '') + p[0] + '/' + (+p[1] + 1)].concat(cand); }
    cand.forEach(function (c) { if (/\/1$/.test(c)) c = c.slice(0, -2); if (out.length < n && c !== ans && out.indexOf(c) < 0 && !M.checkAnswer(c, ans)) out.push(c); });
    return out;
  }
  function O(v) { return /^\$|[㐀-鿿]/.test(v) ? v : '$' + M.vtex(v) + '$'; }
  function mkDrag(prompt, steps, extras, hint) {
    var ans = M.blanksOf(steps);
    var ex = (extras || []).filter(function (x) { return !ans.some(function (a) { return M.checkAnswer(x, a); }); });
    ans.forEach(function (a) { near(a, 2).forEach(function (c) { if (ex.length < Math.max(2, 5 - ans.length) && ex.indexOf(c) < 0 && ans.indexOf(c) < 0) ex.push(c); }); });
    return { id: uid(), type: 'drag', prompt: prompt, steps: steps, extras: ex, hint: hint, image: null };
  }
  function mkMc(rnd, prompt, ans, ds, hint) {
    var opts = [];
    ds.concat(near(ans, 6)).forEach(function (d) { var o = O(d); if (opts.length < 3 && o !== O(ans) && opts.indexOf(o) < 0 && !M.checkAnswer(d, ans)) opts.push(o); });
    var k = R(rnd, 0, 3); opts.splice(k, 0, O(ans));
    return { id: uid(), type: 'mc', prompt: prompt, options: opts, answer: k, hint: hint, image: null };
  }
  function mkHand(prompt, answer, hint, unordered) { return { id: uid(), type: 'hand', prompt: prompt, answer: answer, unordered: !!unordered, hint: hint, image: null }; }

  var T = [];
  function tpl(id, name, grade, hint, opts, make) { T.push({ id: id, name: name, grade: grade, hint: hint, opts: opts, make: make }); }

  tpl('addsub', '正負數加減', '七上', '同號相加：符號不變、數字相加；異號相加：大減小，跟著數字大的符號。減一個數＝加它的相反數。', '數字最大到', function (rnd, max, type) {
    var a = NZ(rnd, -max, max), b = NZ(rnd, -max, max), c = NZ(rnd, -max, max);
    if (type === 'drag') {
      if (rnd() < 0.5) { var l = fmt(a) + '-' + fmt(b); return mkDrag('計算 $' + l + '$', [l, '= ' + fmt(a) + '+{{' + (-b) + '}}', '= {{' + (a - b) + '}}'], [], this.hint); }
      var l2 = fmt(a) + '+' + fmt(b), r = a + b;
      if ((a < 0) === (b < 0)) return mkDrag('計算 $' + l2 + '$', [l2, '= ' + (a < 0 ? '-' : '') + '(' + Math.abs(a) + '+{{' + Math.abs(b) + '}})', '= {{' + r + '}}'], [], this.hint);
      var big = Math.abs(a) >= Math.abs(b) ? a : b, sm = big === a ? b : a;
      return mkDrag('計算 $' + l2 + '$', [l2, '= ' + (big < 0 ? '-' : '') + '(' + Math.abs(big) + '-{{' + Math.abs(sm) + '}})', '= {{' + r + '}}'], [], this.hint);
    }
    var e = fmt(a) + '+' + fmt(b) + '-' + fmt(c), v = String(a + b - c);
    if (type === 'mc') return mkMc(rnd, '計算 $' + e + '$', v, [String(a + b + c)], this.hint);
    return mkHand('計算 $' + e + '$', v, this.hint);
  });

  tpl('muldiv', '正負數乘除', '七上', '同號相乘除得正，異號得負。先乘除、後加減。', '數字最大到', function (rnd, max, type) {
    var m = Math.min(max, 12), a = NZ(rnd, -m, m), b = NZ(rnd, -m, m), c = NZ(rnd, -m, m);
    if (type === 'drag') {
      var sign = a * b > 0 ? '+' : '-';
      if (rnd() < 0.5) { var l = fmt(a) + '\\times' + fmt(b); return mkDrag('計算 $' + l + '$', [l, '= {{' + sign + '}}(' + Math.abs(a) + '\\times' + Math.abs(b) + ')', '= {{' + (a * b) + '}}'], [sign === '+' ? '-' : '+'], this.hint); }
      var p = a * b, l2 = fmt(p) + '\\div' + fmt(b);
      return mkDrag('計算 $' + l2 + '$', [l2, '= {{' + (p / b > 0 ? '+' : '-') + '}}(' + Math.abs(p) + '\\div' + Math.abs(b) + ')', '= {{' + (p / b) + '}}'], [p / b > 0 ? '-' : '+'], this.hint);
    }
    if (type === 'mc') { var e = fmt(a) + '\\times' + fmt(b) + '+' + fmt(c); return mkMc(rnd, '計算 $' + e + '$', String(a * b + c), [String(a * (b + c))], this.hint); }
    var e2 = '(' + a + '+' + fmt(b) + ')\\times' + fmt(c); return mkHand('計算 $' + e2 + '$', String((a + b) * c), this.hint);
  });

  tpl('frac', '分數加減', '七上', '先通分（找最小公倍數），分子相加減，最後約到最簡。', '分母最大到', function (rnd, max, type) {
    var dm = Math.max(3, Math.min(max, 12));
    var d1 = R(rnd, 2, dm), d2 = R(rnd, 2, dm); while (d2 === d1) d2 = R(rnd, 2, dm);
    var n1 = NZ(rnd, -(d1 - 1), d1 - 1), n2 = R(rnd, 1, d2 - 1), op = rnd() < 0.5 ? 1 : -1;
    var L = lcm(d1, d2), rn = n1 * L / d1 + op * n2 * L / d2, ans = frac(rn, L);
    var e = ftex(n1, d1) + (op > 0 ? '+' : '-') + ftex(n2, d2);
    if (type === 'drag') return mkDrag('計算 $' + e + '$', [e, '= ' + M.vtex((n1 * L / d1) + '/' + L) + (op > 0 ? '+' : '-') + '{{' + (n2 * L / d2) + '/' + L + '}}', '= {{' + ans + '}}'], [n2 + '/' + L], this.hint);
    if (type === 'mc') return mkMc(rnd, '計算 $' + e + '$', ans, [frac(n1 + op * n2, d1 + d2)], this.hint);
    return mkHand('計算 $' + e + '$（約到最簡）', ans, this.hint);
  });

  tpl('lin1', '一元一次方程式', '七上', '等號兩邊做一樣的事：同加、同減、同乘、同除。移項要變號。', '答案最大到', function (rnd, max, type) {
    var x = NZ(rnd, -max, max), a = R(rnd, 2, 9), b = NZ(rnd, -20, 20), c = a * x + b;
    var eq = a + 'x' + (b > 0 ? '+' : '') + b + '=' + c;
    if (type === 'drag') return mkDrag('解 $' + eq + '$', [eq, a + 'x = {{' + (c - b) + '}}', 'x = {{' + x + '}}'], [String(c + b)], this.hint);
    if (type === 'mc') return mkMc(rnd, '解 $' + eq + '$', String(x), [String((c + b) / a % 1 === 0 ? (c + b) / a : -x)], this.hint);
    return mkHand('解 $' + eq + '$，$x=$？', String(x), this.hint);
  });

  tpl('lin2', '二元一次聯立方程式', '七下', '兩式相加或相減，消去一個未知數。求出一個，再代回去求另一個。', '答案最大到', function (rnd, max, type) {
    var m = Math.min(max, 15), x, y;
    do { x = NZ(rnd, -m, m); y = NZ(rnd, -m, m); } while (Math.abs(x) === Math.abs(y));
    var a1 = R(rnd, 1, 5), a2 = R(rnd, 1, 5); while (a2 === a1) a2 = R(rnd, 1, 5);
    var b = R(rnd, 1, 4), c1 = a1 * x + b * y, c2 = a2 * x + b * y;
    var t = function (k, v) { return (k === 1 ? '' : k) + v; };
    var sys = '\\begin{cases}' + t(a1, 'x') + '+' + t(b, 'y') + '=' + c1 + '\\\\' + t(a2, 'x') + '+' + t(b, 'y') + '=' + c2 + '\\end{cases}';
    if (type === 'drag') {
      var hi = a1 > a2, da = Math.abs(a1 - a2), dc = hi ? c1 - c2 : c2 - c1;
      return mkDrag('解 $' + sys + '$', ['\\text{兩式相減：} ' + t(da, 'x') + ' = {{' + dc + '}}', 'x = {{' + x + '}}', 'y = {{' + y + '}}'], [], this.hint);
    }
    if (type === 'mc') return mkMc(rnd, '$' + sys + '$ 的解是？', '$x=' + x + ',\\ y=' + y + '$', ['$x=' + y + ',\\ y=' + x + '$', '$x=' + (-x) + ',\\ y=' + y + '$', '$x=' + x + ',\\ y=' + (-y) + '$'], this.hint);
    return mkHand('解 $' + sys + '$（先寫 $x$，再寫 $y$，用逗號分開）', x + ',' + y, this.hint);
  });

  tpl('square', '乘法公式', '八上', '(a+b)² = a²+2ab+b²；(a−b)² = a²−2ab+b²；(a+b)(a−b) = a²−b²。', '數字最大到', function (rnd, max, type) {
    var a = R(rnd, 1, Math.min(max, 12)), k = R(rnd, 0, 2);
    var e = ['(x+' + a + ')^2', '(x-' + a + ')^2', '(x+' + a + ')(x-' + a + ')'][k];
    var c = [[1, 2 * a, a * a], [1, -2 * a, a * a], [1, 0, -a * a]][k], ans = poly(c);
    if (type === 'drag') {
      if (k === 2) return mkDrag('展開 $' + e + '$', [e, '= x^2-{{' + (a * a) + '}}'], [String(2 * a), String(a)], this.hint);
      return mkDrag('展開 $' + e + '$', [e, '= x^2' + (k ? '-' : '+') + '2\\cdot x\\cdot' + a + '+' + a + '^2', '= x^2' + (k ? '-' : '+') + '{{' + (2 * a) + 'x}}+{{' + (a * a) + '}}'], [a + 'x', String(2 * a)], this.hint);
    }
    if (type === 'mc') return mkMc(rnd, '展開 $' + e + '$', ans, [poly([1, 0, a * a]), poly([1, k === 1 ? -a : a, a * a]), poly([1, c[1] || 2 * a, -a * a])], this.hint);
    var n = R(rnd, 1, 9), base = rnd() < 0.5 ? 100 : 50;
    if (rnd() < 0.5) return mkHand('用乘法公式計算 $' + (base + n) + '^2$', String((base + n) * (base + n)), this.hint);
    return mkHand('展開 $' + e + '$', ans, this.hint);
  });

  tpl('cross', '十字交乘法', '八上', 'x²+bx+c：找兩個數，相乘是 c、相加是 b。', '數字最大到', function (rnd, max, type) {
    var m = Math.min(max, 12), p, q;
    do { p = NZ(rnd, -m, m); q = NZ(rnd, -m, m); } while (p === q || p + q === 0);
    if (p > q) { var t = p; p = q; q = t; }
    var e = poly([1, p + q, p * q]), s = function (n) { return n < 0 ? String(n) : '+' + n; };
    var f = function (a, b) { return '(x' + s(a) + ')(x' + s(b) + ')'; };
    if (type === 'drag') return mkDrag('因式分解 $' + e + '$（較小的數寫前面）', ['\\text{相乘 } ' + (p * q) + '\\text{，相加 } ' + (p + q), '= (x\\ {{' + s(p) + '}})(x\\ {{' + s(q) + '}})'], [s(-p), s(-q), s(p + q)], this.hint);
    if (type === 'mc') return mkMc(rnd, '因式分解 $' + e + '$', f(p, q), [f(-p, -q), f(p, -q), f(-p, q)], this.hint);
    return mkHand('因式分解 $' + e + '$', f(p, q) + '|' + f(q, p), this.hint);
  });

  tpl('arith', '等差數列', '八下', '公差 d ＝ 後項 − 前項。第 n 項 aₙ = a₁ + (n−1)d。', '數字最大到', function (rnd, max, type) {
    var a1 = NZ(rnd, -max, max), d = NZ(rnd, -9, 9), n = R(rnd, 6, 20), an = a1 + (n - 1) * d;
    var seq = a1 + ', ' + (a1 + d) + ', ' + (a1 + 2 * d) + ', \\dots';
    if (type === 'drag') return mkDrag('等差數列 $' + seq + '$，求第 $' + n + '$ 項。', ['d = ' + fmt(a1 + d) + '-' + fmt(a1) + ' = {{' + d + '}}', 'a_{' + n + '} = ' + a1 + '+(' + n + '-1)\\times' + fmt(d), '= {{' + an + '}}'], [String(a1 + n * d)], this.hint);
    if (type === 'mc') return mkMc(rnd, '等差數列 $' + a1 + ', ' + (a1 + d) + ', ' + (a1 + 2 * d) + ', \\square$，$\\square$ 是多少？', String(a1 + 3 * d), [String(a1 + 2 * d + 1), String(a1 + 4 * d)], this.hint);
    return mkHand('首項 $' + a1 + '$，公差 $' + d + '$，求第 $' + n + '$ 項。', String(an), this.hint);
  });

  function generate(id, max, counts, seed) {
    var t = T.filter(function (x) { return x.id === id; })[0], rnd = rng(seed), out = [];
    ['drag', 'mc', 'hand'].forEach(function (type) {
      var seen = {}, k = 0, tries = 0;
      while (k < (counts[type] || 0) && tries++ < 300) {
        var q = t.make.call(t, rnd, max, type);
        var key = q.prompt + (q.steps || []).join();
        if (seen[key]) continue;
        seen[key] = 1; out.push(q); k++;
      }
    });
    return out;
  }
  g.AutoGen = { templates: T, generate: generate };
  if (typeof module !== 'undefined') module.exports = g.AutoGen;
})(typeof window !== 'undefined' ? window : globalThis);
