/* 數學健身房：自動出題產生器（26 個單元 × 基礎／標準／挑戰） */
(function (g) {
  var M = g.MathLib;
  var LEVEL_NAME = ['', '基礎', '標準', '挑戰'];
  function rng(seed) { var s = (seed % 2147483646) + 1; if (s <= 0) s += 2147483646; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function hash(str) { var h = 7; for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 2147483647; return h; }
  function R(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function NZ(r, a, b) { var v; do { v = R(r, a, b); } while (v === 0); return v; }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a || 1; }
  function lcm(a, b) { return a / gcd(a, b) * b; }
  function fmt(n) { return n < 0 ? '(' + n + ')' : String(n); }
  function sg(n) { return n < 0 ? String(n) : '+' + n; }
  function frac(n, d) { if (d < 0) { n = -n; d = -d; } var k = gcd(n, d); n /= k; d /= k; return d === 1 ? String(n) : n + '/' + d; }
  function ft(n, d) { return M.vtex(n + '/' + d); }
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
  function ptex(c) { return M.vtex(poly(c)); }
  function pf(n) {
    var out = [], p = 2;
    while (n > 1) { var e = 0; while (n % p === 0) { n /= p; e++; } if (e) out.push(e > 1 ? p + '^{' + e + '}' : String(p)); p++; }
    return out.join('\\times');
  }
  function simpSqrt(n) { var k = 1; for (var i = 2; i * i <= n; i++) while (n % (i * i) === 0) { n /= i * i; k *= i; } return n === 1 ? String(k) : (k === 1 ? '' : k) + '√' + n; }
  var OR = '\\ \\text{或}\\ ';

  /* ---------- 圖 ---------- */
  function svg(w, h, lines, text) {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '"><g fill="none" stroke="#1f2a27" stroke-width="4" stroke-linejoin="round">' + lines + '</g><g fill="#1f2a27" font-family="sans-serif" font-size="30" text-anchor="middle">' + text + '</g></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  }
  function T(x, y, t) { return '<text x="' + x + '" y="' + y + '">' + t + '</text>'; }
  function rightTri(a, b, c) { return svg(420, 320, '<path d="M80 260 L340 260 L80 60 Z"/><path d="M80 236 L104 236 L104 260"/>', T(210, 300, a) + T(45, 170, b) + T(235, 150, c)); }
  function simTri(s1, s2, t1, t2) { return svg(520, 300, '<path d="M30 250 L170 250 L30 150 Z"/><path d="M240 250 L500 250 L240 64 Z"/>', T(100, 285, s1) + T(15, 205, s2) + T(370, 285, t1) + T(215, 160, t2)); }
  function sector(r, deg) {
    var cx = 160, cy = 220, Rr = 170, a = deg * Math.PI / 180;
    var x2 = cx + Rr * Math.cos(-a), y2 = cy + Rr * Math.sin(-a);
    var lx = cx + 50 * Math.cos(-a / 2), ly = cy + 50 * Math.sin(-a / 2) + 10;
    return svg(420, 280, '<path d="M' + cx + ' ' + cy + ' L' + (cx + Rr) + ' ' + cy + ' A' + Rr + ' ' + Rr + ' 0 ' + (deg > 180 ? 1 : 0) + ' 0 ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + ' Z"/>', T(cx + Rr / 2, cy + 36, 'r = ' + r) + T(lx + 18, ly, deg + '°'));
  }

  /* ---------- 規格 → 題目 ---------- */
  function near(ans, n) {
    var out = [], r = M.rat(ans), cand = [];
    if (r !== null) cand = [-r, r + 1, r - 1, r + 2, r - 2, r * 2, r + 3, r + 10].map(function (x) { return Number.isInteger(x) ? String(x) : String(+x.toFixed(4)); });
    if (/^-?\d+\/\d+$/.test(ans)) { var p = ans.replace('-', '').split('/'), neg = ans[0] === '-'; cand = [(neg ? '' : '-') + p[0] + '/' + p[1], (neg ? '-' : '') + p[1] + '/' + p[0], (neg ? '-' : '') + (+p[0] + 1) + '/' + p[1], (neg ? '-' : '') + p[0] + '/' + (+p[1] + 1)].concat(cand); }
    var m = /^(-?\d*)√(\d+)$/.exec(ans); if (m) { var k = m[1] === '' ? 1 : +m[1]; cand = [(k + 1) + '√' + m[2], m[2] + '√' + k, k + '√' + (+m[2] + 1), (k * k * m[2]) + ''].concat(cand); }
    var pm = /^(-?\d*)π$/.exec(ans); if (pm) { var c = pm[1] === '' ? 1 : +pm[1]; cand = [(2 * c) + 'π', (c + 1) + 'π', String(c), Math.max(1, c - 1) + 'π', (c * 2 + 2) + 'π']; }
    cand.forEach(function (c) { if (/\/1$/.test(c)) c = c.slice(0, -2); if (out.length < n && c !== ans && out.indexOf(c) < 0 && !M.checkAnswer(c, ans)) out.push(c); });
    return out;
  }
  function O(v) { return /^\$|[\u3400-\u9fff]/.test(v) ? v : '$' + M.vtex(v) + '$'; }
  var uidN = 0;
  function build(sp, type, r, meta) {
    if (type === 'drag' && !sp.s) type = 'mc';
    var q = { id: meta.idp ? meta.idp + (++uidN) : 'q' + Date.now().toString(36) + (uidN++).toString(36) + Math.random().toString(36).slice(2, 5), type: type, prompt: sp.p, hint: meta.hint || '', image: null, level: meta.level, group: meta.group };
    if (sp.img) q.image = { src: sp.img, mode: type === 'hand' && sp.bg !== false ? 'bg' : 'top' };
    if (type === 'drag') {
      var ans = M.blanksOf(sp.s), ex = (sp.x || []).filter(function (x) { return !ans.some(function (a) { return M.checkAnswer(x, a); }); });
      ans.forEach(function (a) { near(a, 3).forEach(function (c) { if (ex.length < Math.max(2, 5 - ans.length) && ex.indexOf(c) < 0 && !ans.some(function (z) { return M.checkAnswer(c, z); })) ex.push(c); }); });
      q.steps = sp.s; q.extras = ex.slice(0, Math.max(2, 5 - ans.length));
    } else if (type === 'mc') {
      var A = sp.mc ? sp.mc.a : sp.a.split('|')[0], D = sp.mc ? sp.mc.d : (sp.d || []);
      var opts = [];
      D.concat(sp.mc ? [] : near(A, 8)).forEach(function (d) { var o = O(d); if (opts.length < 3 && o !== O(A) && opts.indexOf(o) < 0 && (sp.mc || !M.checkAnswer(d, A))) opts.push(o); });
      var k = R(r, 0, opts.length); opts.splice(k, 0, O(A));
      q.prompt = sp.pm || sp.p; q.options = opts; q.answer = k;
      if (opts.length !== 4) return null;
    } else {
      q.prompt = sp.ph || sp.p; q.answer = sp.a; q.unordered = !!sp.u;
    }
    return q;
  }

  /* ---------- 各單元三級樣板 ---------- */
  var F = {};
  function U(id, grade, name, hint, l1, l2, l3) { F[id] = { id: id, grade: grade, name: name, hint: hint, L: [l1, l2, l3] }; }
  var TWO = '（兩個答案用逗號分開）', XY = '（先寫 $x$，再寫 $y$，用逗號分開）';

  U('u01', '七上', '正負數加減', '同號相加：符號不變、數字相加；異號相加：大減小，跟著數字大的符號。減一個數＝加它的相反數。',
    function (r) {
      var a = R(r, 1, 9), b = R(r, 1, 9); if (a === b) b = a % 9 + 1;
      var x = r() < 0.5 ? -a : a, y = x < 0 ? b : -b, l = fmt(x) + '+' + fmt(y), big = Math.abs(x) > Math.abs(y) ? x : y, sm = big === x ? y : x;
      return { p: '計算 $' + l + '$', s: [l, '= ' + (big < 0 ? '-' : '') + '(' + Math.abs(big) + '-{{' + Math.abs(sm) + '}})', '= {{' + (x + y) + '}}'], a: String(x + y) };
    },
    function (r) {
      var x = NZ(r, -15, 15), b = R(r, 2, 15), l = fmt(x) + '-(' + (-b) + ')';
      return { p: '計算 $' + l + '$', s: [l, '= ' + fmt(x) + '+{{' + b + '}}', '= {{' + (x + b) + '}}'], a: String(x + b) };
    },
    function (r) {
      var x = NZ(r, -20, 20), y = NZ(r, -20, 20), z = NZ(r, -20, 20), l = fmt(x) + '+' + fmt(y) + '-' + fmt(z);
      return { p: '計算 $' + l + '$', s: [l, '= {{' + (x + y) + '}}-' + fmt(z), '= {{' + (x + y - z) + '}}'], a: String(x + y - z), d: [String(x + y + z)] };
    });

  U('u02', '七上', '正負數乘除與四則', '同號相乘除得正，異號得負。先乘除、後加減，有括號先算括號。',
    function (r) {
      var a = R(r, 2, 9), b = R(r, 2, 9), neg = r() < 0.5, x = neg ? -a : a, y = neg ? b : -b;
      if (r() < 0.5) { var l = fmt(x) + '\\times' + fmt(y); return { p: '計算 $' + l + '$', s: [l, '= {{-}}(' + a + '\\times' + b + ')', '= {{' + (x * y) + '}}'], x: ['+'], a: String(x * y) }; }
      var p = x * y, l2 = fmt(p) + '\\div' + fmt(y);
      return { p: '計算 $' + l2 + '$', s: [l2, '= {{' + (x > 0 ? '+' : '-') + '}}(' + Math.abs(p) + '\\div' + b + ')', '= {{' + x + '}}'], x: [x > 0 ? '-' : '+'], a: String(x) };
    },
    function (r) {
      var x = NZ(r, -9, 9), y = NZ(r, -9, 9), z = NZ(r, -20, 20), l = fmt(x) + '\\times' + fmt(y) + '+' + fmt(z);
      return { p: '計算 $' + l + '$', s: [l, '= {{' + (x * y) + '}}+' + fmt(z), '= {{' + (x * y + z) + '}}'], a: String(x * y + z), d: [String(x * (y + z))] };
    },
    function (r) {
      var x = NZ(r, -12, 12), y = NZ(r, -12, 12), z = NZ(r, -6, 6); if (x + y === 0) y = y + 1 || 2;
      var l = '(' + x + '+' + fmt(y) + ')\\times' + fmt(z);
      return { p: '計算 $' + l + '$', s: [l, '= {{' + (x + y) + '}}\\times' + fmt(z), '= {{' + ((x + y) * z) + '}}'], a: String((x + y) * z), d: [String(x + y * z)] };
    });

  U('u03', '七上', '指數律與科學記號', '同底數相乘，指數相加；相除，指數相減。科學記號寫成 a×10ⁿ，1 ≤ a < 10。',
    function (r) {
      var b = R(r, 2, 5), n = b === 5 ? R(r, 2, 3) : R(r, 2, 4), l = b + '^' + n, v = Math.pow(b, n);
      return { p: '計算 $' + l + '$', s: [l, '= ' + Array(n).fill(b).join('\\times'), '= {{' + v + '}}'], a: String(v), d: [String(b * n)] };
    },
    function (r) {
      var b = pick(r, [2, 3, 5, 10]), m = R(r, 2, 7), n = R(r, 2, 6), mul = r() < 0.5 || m <= n, k = mul ? m + n : m - n, op = mul ? '\\times' : '\\div';
      var e = b + '^{' + m + '}' + op + b + '^{' + n + '}';
      return { p: '$' + e + '=' + b + '^{k}$，求 $k$', s: [e, '= ' + b + '{{^' + k + '}}', 'k = {{' + k + '}}'], a: String(k), d: [String(mul ? m * n : m + n)] };
    },
    function (r) {
      var a = pick(r, [1.2, 2.5, 3.4, 4.5, 5.6, 7.2, 8.1, 6.3]), n = r() < 0.5 ? R(r, 3, 7) : -R(r, 2, 6);
      var N = n > 0 ? String(Math.round(a * Math.pow(10, n))) : (a * Math.pow(10, n)).toFixed(-n + 1);
      return { p: '把 $' + N + '$ 寫成 $' + a + '\\times10^{n}$，求 $n$', s: [N + ' = ' + a + '\\times10^{n}', 'n = {{' + n + '}}'], a: String(n), d: [String(-n), String(n + 1), String(n - 1)] };
    });

  U('u04', '七上', '因數與倍數', '質因數分解：一直用質數去除。最大公因數取共同的質因數，最小公倍數取所有質因數的最高次。',
    function (r) {
      var gg = R(r, 2, 6), m = R(r, 2, 5), n = R(r, 2, 5); while (n === m || gcd(m, n) !== 1) n = R(r, 2, 5);
      var a = gg * m, b = gg * n;
      return { p: '求 $' + a + '$ 和 $' + b + '$ 的最大公因數', s: [a + ' = ' + pf(a) + ',\\ ' + b + ' = ' + pf(b), '(' + a + ',' + b + ') = {{' + gg + '}}'], a: String(gg), d: [String(lcm(a, b)), String(gg * 2)] };
    },
    function (r) {
      var C = [4, 6, 8, 9, 10, 12, 14, 15, 16, 18], a = pick(r, C), b = pick(r, C), guard = 0;
      while ((b === a || a % b === 0 || b % a === 0 || gcd(a, b) === 1) && guard++ < 50) b = pick(r, C);
      var l = lcm(a, b);
      return { p: '求 $' + a + '$ 和 $' + b + '$ 的最小公倍數', s: [a + ' = ' + pf(a) + ',\\ ' + b + ' = ' + pf(b), '[' + a + ',' + b + '] = {{' + l + '}}'], a: String(l), d: [String(a * b === l ? l * 2 : a * b), String(gcd(a, b))] };
    },
    function (r) {
      var s = [4, 6, 8, 9, 10, 12, 14, 15, 18], a = pick(r, s), b = pick(r, s), c = pick(r, s);
      while (b === a) b = pick(r, s); while (c === a || c === b) c = pick(r, s);
      var l = lcm(lcm(a, b), c);
      return { p: '求 $' + a + '$、$' + b + '$、$' + c + '$ 的最小公倍數', s: [a + ' = ' + pf(a) + ',\\ ' + b + ' = ' + pf(b) + ',\\ ' + c + ' = ' + pf(c), '[' + a + ',' + b + ',' + c + '] = {{' + l + '}}'], a: String(l), d: [String(a * b * c), String(gcd(gcd(a, b), c))] };
    });

  U('u05', '七上', '分數四則運算', '加減先通分；乘法分子乘分子、分母乘分母；除以一個數＝乘它的倒數。答案要約到最簡。',
    function (r) {
      var d = R(r, 3, 12), a = R(r, 1, d - 1), b = R(r, 1, d - 1), plus = r() < 0.5 || a <= b;
      if (!plus && a <= b) { var t = a; a = b; b = t; }
      var op = plus ? '+' : '-', res = plus ? a + b : a - b, e = ft(a, d) + op + ft(b, d);
      return { p: '計算 $' + e + '$', s: [e, '= \\frac{' + a + op + b + '}{' + d + '}', '= {{' + frac(res, d) + '}}'], a: frac(res, d), d: [frac(res, d + d)] };
    },
    function (r) {
      var d1 = R(r, 2, 9), d2 = R(r, 2, 9); while (d2 === d1) d2 = R(r, 2, 9);
      var n1 = R(r, 1, d1 - 1), n2 = R(r, 1, d2 - 1), plus = r() < 0.6, op = plus ? '+' : '-', L = lcm(d1, d2);
      var res = n1 * L / d1 + (plus ? 1 : -1) * n2 * L / d2, e = ft(n1, d1) + op + ft(n2, d2);
      return { p: '計算 $' + e + '$', s: [e, '= ' + M.vtex((n1 * L / d1) + '/' + L) + op + '{{' + (n2 * L / d2) + '/' + L + '}}', '= {{' + frac(res, L) + '}}'], a: frac(res, L), d: [frac(n1 + (plus ? n2 : -n2), d1 + d2)] };
    },
    function (r) {
      var d1 = R(r, 3, 9), d2 = R(r, 3, 9), n1 = R(r, 1, d1 - 1), n2 = R(r, 1, d2 - 1);
      while (gcd(n1, d1) !== 1) n1 = R(r, 1, d1 - 1); while (gcd(n2, d2) !== 1) n2 = R(r, 1, d2 - 1);
      if (r() < 0.5) {
        var e = '(-' + ft(n1, d1) + ')\\times' + ft(n2, d2), ans = frac(-n1 * n2, d1 * d2);
        return { p: '計算 $' + e + '$', s: [e, '= -\\frac{' + n1 + '\\times' + n2 + '}{' + d1 + '\\times' + d2 + '}', '= {{' + ans + '}}'], a: ans };
      }
      var e2 = '(-' + ft(n1, d1) + ')\\div' + ft(n2, d2), ans2 = frac(-n1 * d2, d1 * n2);
      return { p: '計算 $' + e2 + '$', s: [e2, '= -' + ft(n1, d1) + '\\times{{' + d2 + '/' + n2 + '}}', '= {{' + ans2 + '}}'], a: ans2, x: [n2 + '/' + d2] };
    });

  U('u06', '七上', '代數式化簡', '同類項才能合併：係數相加減，文字不變。分配律：a(b+c)=ab+ac。',
    function (r) {
      var a = R(r, 1, 9), b = R(r, 1, 9), plus = r() < 0.6 || a === b; if (!plus && a < b) { var t = a; a = b; b = t; }
      var c = plus ? a + b : a - b, e = poly([a, 0]) + (plus ? '+' : '-') + poly([b, 0]), ans = poly([c, 0]);
      return { p: '化簡 $' + M.vtex(e) + '$', s: [M.vtex(e), '= (' + a + (plus ? '+' : '-') + b + ')x', '= {{' + ans + '}}'], a: ans, d: [poly([c, 0, 0]), String(c), poly([a * b, 0])], x: [poly([c, 0, 0]), String(c)] };
    },
    function (r) {
      var a = R(r, 2, 9), b = NZ(r, -9, 9), e = a + '(x' + sg(b) + ')', ans = poly([a, a * b]);
      return { p: '化簡 $' + e + '$', s: [e, '= ' + a + '\\cdot x' + (b < 0 ? '-' : '+') + a + '\\cdot' + Math.abs(b), '= {{' + ans + '}}'], a: ans, d: [poly([a, b]), poly([a, -a * b]), poly([1, a * b])], x: [poly([a, b]), poly([a, -a * b])] };
    },
    function (r) {
      var a = R(r, 2, 6), c = R(r, 2, 6); while (c === a) c = R(r, 2, 6);
      var b = NZ(r, -6, 6), d = NZ(r, -6, 6), e = a + '(x' + sg(b) + ')-' + c + '(x' + sg(d) + ')', ans = poly([a - c, a * b - c * d]);
      var wrong1 = poly([a + c, a * b + c * d]), wrong2 = poly([a - c, a * b + c * d]);
      return { p: '化簡 $' + e + '$', s: [e, '= ' + M.vtex(poly([a, a * b]) + poly([-c, -c * d])), '= {{' + ans + '}}'], a: ans, d: [wrong1, wrong2, poly([a - c, a * b - d])], x: [wrong1, wrong2] };
    });

  U('u07', '七上', '一元一次方程式', '等號兩邊做一樣的事：同加、同減、同乘、同除。移項要變號。',
    function (r) {
      var x = NZ(r, -9, 9);
      if (r() < 0.5) { var a = NZ(r, -9, 9), b = x + a, eq = 'x' + sg(a) + '=' + b; return { p: '解 $' + eq + '$', ph: '解 $' + eq + '$，$x=$？', s: [eq, 'x = ' + b + (a > 0 ? '-' : '+') + Math.abs(a), 'x = {{' + x + '}}'], a: String(x), d: [String(b + a)] }; }
      var k = R(r, 2, 9), eq2 = k + 'x=' + (k * x);
      return { p: '解 $' + eq2 + '$', ph: '解 $' + eq2 + '$，$x=$？', s: [eq2, 'x = ' + (k * x) + '\\div' + k, 'x = {{' + x + '}}'], a: String(x), d: [String(k * x - k), String(-x)] };
    },
    function (r) {
      var x = NZ(r, -9, 9), a = R(r, 2, 9), b = NZ(r, -20, 20), c = a * x + b, eq = poly([a, b]) + '=' + c;
      return { p: '解 $' + eq + '$', ph: '解 $' + eq + '$，$x=$？', s: [eq, a + 'x = {{' + (c - b) + '}}', 'x = {{' + x + '}}'], a: String(x), x: [String(c + b)] };
    },
    function (r) {
      var x = NZ(r, -9, 9), c = R(r, 1, 6), a = c + R(r, 1, 5), b = NZ(r, -15, 15), d = a * x + b - c * x, eq = poly([a, b]) + '=' + poly([c, d]);
      return { p: '解 $' + eq + '$', ph: '解 $' + eq + '$，$x=$？', s: [eq, (a - c === 1 ? '' : a - c) + 'x = {{' + (d - b) + '}}', 'x = {{' + x + '}}'], a: String(x), x: [String(d + b)] };
    });

  U('u08', '七下', '二元一次聯立方程式', '兩式相加或相減，消去一個未知數；或把一式代入另一式。求出一個，再代回去求另一個。',
    function (r) {
      var k = NZ(r, -9, 9), y = NZ(r, -9, 9), s = k + y, sys = '\\begin{cases}x+y=' + s + '\\\\x=' + k + '\\end{cases}';
      return { p: '$' + sys + '$，求 $y$', s: ['\\text{代入：} ' + k + '+y=' + s, 'y = {{' + y + '}}'], a: String(y), d: [String(s + k), String(-y)] };
    },
    function (r) {
      var x = NZ(r, -9, 9), y = NZ(r, -9, 9); while (Math.abs(x) === Math.abs(y)) y = NZ(r, -9, 9);
      var sys = '\\begin{cases}x+y=' + (x + y) + '\\\\x-y=' + (x - y) + '\\end{cases}';
      return { p: '解 $' + sys + '$', ph: '解 $' + sys + '$' + XY, pm: '$' + sys + '$ 的解是？', s: ['\\text{兩式相加：} 2x = {{' + (2 * x) + '}}', 'x = {{' + x + '}}', 'y = {{' + y + '}}'], a: x + ',' + y,
        mc: { a: '$x=' + x + ',\\ y=' + y + '$', d: ['$x=' + y + ',\\ y=' + x + '$', '$x=' + (-x) + ',\\ y=' + y + '$', '$x=' + x + ',\\ y=' + (-y) + '$'] } };
    },
    function (r) {
      var x, y; do { x = NZ(r, -9, 9); y = NZ(r, -9, 9); } while (Math.abs(x) === Math.abs(y));
      var a1 = R(r, 1, 5), a2 = R(r, 1, 5); while (a2 === a1) a2 = R(r, 1, 5);
      var b = R(r, 1, 4), c1 = a1 * x + b * y, c2 = a2 * x + b * y, t = function (k, v) { return (k === 1 ? '' : k) + v; };
      var sys = '\\begin{cases}' + t(a1, 'x') + '+' + t(b, 'y') + '=' + c1 + '\\\\' + t(a2, 'x') + '+' + t(b, 'y') + '=' + c2 + '\\end{cases}';
      var hi = a1 > a2, da = Math.abs(a1 - a2), dc = hi ? c1 - c2 : c2 - c1;
      return { p: '解 $' + sys + '$', ph: '解 $' + sys + '$' + XY, pm: '$' + sys + '$ 的解是？', s: ['\\text{兩式相減：} ' + t(da, 'x') + ' = {{' + dc + '}}', 'x = {{' + x + '}}', 'y = {{' + y + '}}'], a: x + ',' + y,
        mc: { a: '$x=' + x + ',\\ y=' + y + '$', d: ['$x=' + y + ',\\ y=' + x + '$', '$x=' + (-x) + ',\\ y=' + y + '$', '$x=' + x + ',\\ y=' + (-y) + '$'] } };
    });

  U('u09', '七下', '比與比例式', '比的前項、後項同乘或同除一個數，比不變。比例式 a:b=c:d 可以寫成 ad=bc。',
    function (r) {
      var gg = R(r, 2, 9), p = R(r, 1, 9), q = R(r, 1, 9); while (q === p || gcd(p, q) !== 1) q = R(r, 1, 9);
      var a = gg * p, b = gg * q;
      return { p: '把 $' + a + ':' + b + '$ 化成最簡整數比', s: [a + ':' + b, '= ' + a + '\\div' + gg + ' : ' + b + '\\div' + gg, '= {{' + p + '}}:{{' + q + '}}'], a: p + ':' + q, d: [q + ':' + p, (p + 1) + ':' + q, p + ':' + (q + 1)], x: [String(gg)] };
    },
    function (r) {
      var x = R(r, 1, 12), a = R(r, 2, 9), k = R(r, 2, 5), b = x * k, c = a * k;
      return { p: '解 $x:' + a + '=' + b + ':' + c + '$', ph: '解 $x:' + a + '=' + b + ':' + c + '$，$x=$？', s: ['x:' + a + '=' + b + ':' + c, c + 'x = {{' + (a * b) + '}}', 'x = {{' + x + '}}'], a: String(x), d: [String(b * c / a % 1 === 0 ? b * c / a : x + 2)] };
    },
    function (r) {
      var t = R(r, 2, 12), m = R(r, 1, 6), a = R(r, 2, 6), k = R(r, 2, 4), b = t * k, c = a * k, x = t - m;
      var e = '(x+' + m + '):' + a + '=' + b + ':' + c;
      return { p: '解 $' + e + '$', ph: '解 $' + e + '$，$x=$？', s: [e, c + '(x+' + m + ') = {{' + (a * b) + '}}', 'x+' + m + ' = {{' + t + '}}', 'x = {{' + x + '}}'], a: String(x), d: [String(t), String(t + m)] };
    });

  U('u10', '七下', '正比與反比', 'y 與 x 成正比：y=kx（y÷x 固定）。y 與 x 成反比：xy=k（x×y 固定）。先求 k，再代入。',
    function (r) {
      var k = NZ(r, -6, 6), x = NZ(r, -9, 9), y = k * x, kx = k === 1 ? 'x' : k === -1 ? '-x' : k + 'x';
      return { p: '$y=' + kx + '$，當 $x=' + x + '$ 時，$y$ 是多少？', s: ['y = ' + k + '\\times' + fmt(x), '= {{' + y + '}}'], a: String(y), d: [String(k + x), String(-y)] };
    },
    function (r) {
      var k = NZ(r, -5, 5), x1 = NZ(r, -6, 6), x2 = NZ(r, -9, 9); while (x2 === x1) x2 = NZ(r, -9, 9);
      var y1 = k * x1, y2 = k * x2;
      return { p: '$y$ 與 $x$ 成正比，$x=' + x1 + '$ 時 $y=' + y1 + '$。求 $x=' + x2 + '$ 時的 $y$。', s: ['k = ' + y1 + '\\div' + fmt(x1) + ' = {{' + k + '}}', 'y = ' + k + '\\times' + fmt(x2) + ' = {{' + y2 + '}}'], a: String(y2), d: [String(-y2), String(y1 * x2)] };
    },
    function (r) {
      var x2 = NZ(r, -6, 6), y2 = NZ(r, -9, 9), k = x2 * y2, x1 = pick(r, [1, 2, 3, -1, -2, -3].filter(function (v) { return k % v === 0 && v !== x2; }).concat([-x2])), y1 = k / x1;
      return { p: '$y$ 與 $x$ 成反比，$x=' + x1 + '$ 時 $y=' + y1 + '$。求 $x=' + x2 + '$ 時的 $y$。', s: ['k = ' + x1 + '\\times' + fmt(y1) + ' = {{' + k + '}}', 'y = ' + k + '\\div' + fmt(x2) + ' = {{' + y2 + '}}'], a: String(y2), d: [String(-y2), String(y1 * x2 / x1 % 1 === 0 ? y1 * x2 / x1 : y2 + 1)] };
    });

  U('u11', '七下', '一元一次不等式', '解法和方程式一樣，但兩邊同乘或同除「負數」時，不等號要變方向。',
    function (r) {
      var a = NZ(r, -9, 9), c = NZ(r, -9, 9), b = c + a, gt = r() < 0.5, op = gt ? '>' : '<', eq = 'x' + sg(a) + op + b;
      return { p: '解 $' + eq + '$', ph: '$' + eq + '$ 的' + (gt ? '最小' : '最大') + '整數解是多少？', s: [eq, 'x ' + op + ' {{' + c + '}}'], a: String(gt ? c + 1 : c - 1),
        mc: { a: '$x' + op + c + '$', d: ['$x' + (gt ? '<' : '>') + c + '$', '$x' + op + (b + a) + '$', '$x' + (gt ? '<' : '>') + (b + a) + '$'] } };
    },
    function (r) {
      var a = R(r, 2, 6), x0 = NZ(r, -8, 8), b = NZ(r, -12, 12), c = a * x0 + b, gt = r() < 0.5, op = gt ? '>' : '<', eq = poly([a, b]) + op + c;
      return { p: '解 $' + eq + '$', ph: '$' + eq + '$ 的' + (gt ? '最小' : '最大') + '整數解是多少？', s: [eq, a + 'x ' + op + ' {{' + (c - b) + '}}', 'x ' + op + ' {{' + x0 + '}}'], a: String(gt ? x0 + 1 : x0 - 1),
        mc: { a: '$x' + op + x0 + '$', d: ['$x' + (gt ? '<' : '>') + x0 + '$', '$x' + op + (c - b) + '$', '$x' + op + (-x0) + '$'] } };
    },
    function (r) {
      var a = R(r, 2, 6), x0 = NZ(r, -8, 8), b = NZ(r, -12, 12), c = -a * x0 + b, gt = r() < 0.5, op = gt ? '>' : '<', flip = gt ? '<' : '>', eq = poly([-a, b]) + op + c;
      return { p: '解 $' + eq + '$', ph: '$' + eq + '$ 的' + (flip === '>' ? '最小' : '最大') + '整數解是多少？', s: [eq, '-' + a + 'x ' + op + ' {{' + (c - b) + '}}', '\\text{兩邊同除以 } -' + a, 'x {{' + flip + '}} {{' + x0 + '}}'], x: [op, String(-x0)], a: String(flip === '>' ? x0 + 1 : x0 - 1),
        mc: { a: '$x' + flip + x0 + '$', d: ['$x' + op + x0 + '$', '$x' + flip + (-x0) + '$', '$x' + op + (-x0) + '$'] } };
    });

  U('u12', '八上', '乘法公式', '(a+b)² = a²+2ab+b²；(a−b)² = a²−2ab+b²；(a+b)(a−b) = a²−b²。',
    function (r) {
      var a = R(r, 1, 9);
      if (r() < 0.4) { var n = R(r, 1, 9), e = '(100+' + n + ')(100-' + n + ')'; return { p: '計算 $' + (100 + n) + '\\times' + (100 - n) + '$', s: [e, '= 10000-{{' + (n * n) + '}}', '= {{' + (10000 - n * n) + '}}'], a: String(10000 - n * n), d: [String(10000 + n * n), String(10000 - 2 * n)] }; }
      var e2 = '(x+' + a + ')(x-' + a + ')', ans = poly([1, 0, -a * a]);
      return { p: '展開 $' + e2 + '$', s: [e2, '= x^2-{{' + (a * a) + '}}'], x: [String(2 * a), String(a)], a: ans, d: [poly([1, 0, a * a]), poly([1, -2 * a, -a * a]), poly([1, 0, -2 * a])] };
    },
    function (r) {
      var a = R(r, 1, 9), neg = r() < 0.5;
      if (r() < 0.4) { var n = R(r, 1, 9), base = 100 + (neg ? -n : n), v = base * base; return { p: '用乘法公式計算 $' + base + '^2$', s: [base + '^2 = (100' + (neg ? '-' : '+') + n + ')^2', '= 10000' + (neg ? '-' : '+') + '{{' + (200 * n) + '}}+' + (n * n), '= {{' + v + '}}'], a: String(v), d: [String(10000 + n * n), String(v + 100)] }; }
      var e = '(x' + (neg ? '-' : '+') + a + ')^2', c = [1, neg ? -2 * a : 2 * a, a * a];
      return { p: '展開 $' + e + '$', s: [e, '= x^2' + (neg ? '-' : '+') + '2\\cdot x\\cdot' + a + '+' + a + '^2', '= x^2' + (neg ? '-' : '+') + '{{' + (2 * a) + 'x}}+{{' + (a * a) + '}}'], x: [a + 'x', String(2 * a)], a: poly(c), d: [poly([1, 0, a * a]), poly([1, neg ? -a : a, a * a]), poly([1, c[1], -a * a])] };
    },
    function (r) {
      var b = R(r, 2, 4), a = R(r, 1, 7), neg = r() < 0.5, e = '(' + b + 'x' + (neg ? '-' : '+') + a + ')^2', c = [b * b, (neg ? -2 : 2) * a * b, a * a];
      return { p: '展開 $' + e + '$', s: [e, '= (' + b + 'x)^2' + (neg ? '-' : '+') + '2\\cdot' + b + 'x\\cdot' + a + '+' + a + '^2', '= {{' + poly(c) + '}}'], a: poly(c), d: [poly([b * b, 0, a * a]), poly([b, c[1], a * a]), poly([b * b, c[1] / 2, a * a])], x: [poly([b * b, 0, a * a]), poly([b, c[1], a * a])] };
    });

  U('u13', '八上', '多項式的運算', '加減：同類項係數相加減。乘法：每一項都要乘到。除法：每一項分別除。',
    function (r) {
      var a = R(r, 1, 9), b = NZ(r, -9, 9), c = R(r, 1, 9), d = NZ(r, -9, 9), plus = r() < 0.6, op = plus ? '+' : '-';
      var e = '(' + ptex([a, b]) + ')' + op + '(' + ptex([c, d]) + ')', ans = poly([plus ? a + c : a - c, plus ? b + d : b - d]);
      return { p: '計算 $' + e + '$', s: [e, '= (' + a + op + c + ')x+(' + b + op + fmt(d) + ')', '= {{' + ans + '}}'], a: ans, d: [poly([plus ? a - c : a + c, plus ? b - d : b + d]), poly([plus ? a + c : a - c, plus ? b - d : b + d]), poly([a * c, b * d])], x: [poly([plus ? a + c : a - c, plus ? b - d : b + d])] };
    },
    function (r) {
      var a = NZ(r, -9, 9), b = NZ(r, -9, 9), e = '(x' + sg(a) + ')(x' + sg(b) + ')', ans = poly([1, a + b, a * b]);
      return { p: '展開 $' + e + '$', s: [e, '= x^2' + sg(b) + 'x' + sg(a) + 'x' + sg(a * b), '= {{' + ans + '}}'], a: ans, d: [poly([1, a * b, a + b]), poly([1, 0, a * b]), poly([1, a + b, -a * b])], x: [poly([1, a * b, a + b]), poly([1, 0, a * b])] };
    },
    function (r) {
      var a = R(r, 2, 3), c = R(r, 2, 3), b = NZ(r, -5, 5), d = NZ(r, -5, 5), e = '(' + a + 'x' + sg(b) + ')(' + c + 'x' + sg(d) + ')', ans = poly([a * c, a * d + b * c, b * d]);
      return { p: '展開 $' + e + '$', s: [e, '= ' + (a * c) + 'x^2' + sg(a * d) + 'x' + sg(b * c) + 'x' + sg(b * d), '= {{' + ans + '}}'], a: ans, d: [poly([a * c, 0, b * d]), poly([a * c, a * d + b * c, -b * d]), poly([a + c, a * d + b * c, b * d])], x: [poly([a * c, 0, b * d])] };
    });

  U('u14', '八上', '平方根與根式化簡', '把根號裡的數拆成「完全平方數 × 其他數」，完全平方數開出來放到根號外。',
    function (r) {
      var k = R(r, 2, 15);
      return { p: '計算 $\\sqrt{' + (k * k) + '}$', s: [k + '\\times' + k + ' = ' + (k * k), '\\sqrt{' + (k * k) + '} = {{' + k + '}}'], a: String(k), d: [String(-k), String(k * 2), String(k + 1)] };
    },
    function (r) {
      var k = R(r, 2, 5), b = pick(r, [2, 3, 5, 6, 7]), n = k * k * b, ans = k + '√' + b;
      return { p: '化簡 $\\sqrt{' + n + '}$', s: [n + ' = ' + (k * k) + '\\times{{' + b + '}}', '\\sqrt{' + n + '} = {{' + ans + '}}'], a: ans, d: [b + '√' + k, (k * k) + '√' + b, k + '√' + (b + 1)] };
    },
    function (r) {
      var k = R(r, 6, 10), b = pick(r, [2, 3, 5]), n = k * k * b, ans = k + '√' + b;
      return { p: '化簡 $\\sqrt{' + n + '}$', s: [n + ' = ' + (k * k) + '\\times{{' + b + '}}', '\\sqrt{' + n + '} = {{' + ans + '}}'], a: ans, d: [(k / 2 % 1 === 0 ? k / 2 : k - 1) + '√' + (b * 4), b + '√' + k, (k + 1) + '√' + b] };
    });

  U('u15', '八上', '根式的四則運算', '同類方根（根號裡相同）才能加減；√a × √b = √(ab)；√a ÷ √b = √(a÷b)。',
    function (r) {
      var b = pick(r, [2, 3, 5, 6, 7]), a = R(r, 2, 9), c = R(r, 1, 8), plus = r() < 0.5 || a <= c; if (!plus && a <= c) plus = true;
      var k = plus ? a + c : a - c, e = a + '\\sqrt{' + b + '}' + (plus ? '+' : '-') + (c === 1 ? '' : c) + '\\sqrt{' + b + '}', ans = (k === 1 ? '' : k) + '√' + b;
      return { p: '計算 $' + e + '$', s: [e, '= (' + a + (plus ? '+' : '-') + c + ')\\sqrt{' + b + '}', '= {{' + ans + '}}'], a: ans, d: [k + '√' + (2 * b), String(k), (plus ? a - c || a + c + 1 : a + c) + '√' + b] };
    },
    function (r) {
      var pr = pick(r, [[2, 8], [3, 12], [2, 18], [5, 20], [3, 27], [6, 24], [2, 32], [7, 28], [5, 45]]), a = pr[0], b = pr[1], k = Math.round(Math.sqrt(a * b));
      if (r() < 0.5) { var e = '\\sqrt{' + a + '}\\times\\sqrt{' + b + '}'; return { p: '計算 $' + e + '$', s: [e, '\\text{根號裡：} ' + a + '\\times' + b + ' = {{' + (a * b) + '}}', '= {{' + k + '}}'], a: String(k), d: ['√' + (a + b), String(a * b), String(k + 1)] }; }
      var e2 = '\\sqrt{' + (a * b) + '}\\div\\sqrt{' + a + '}', q = simpSqrt(b);
      return { p: '計算 $' + e2 + '$', s: [e2, '\\text{根號裡：} ' + (a * b) + '\\div' + a + ' = {{' + b + '}}', '= {{' + q + '}}'], a: q, d: ['√' + (a * b - a), String(b), String(a)] };
    },
    function (r) {
      var b = pick(r, [2, 3, 5]), p = R(r, 2, 5), q = R(r, 1, 4); while (q === p) q = R(r, 1, 4);
      var plus = r() < 0.6 || p < q, k = plus ? p + q : p - q, e = '\\sqrt{' + (p * p * b) + '}' + (plus ? '+' : '-') + '\\sqrt{' + (q * q * b) + '}', ans = (k === 1 ? '' : k) + '√' + b;
      return { p: '計算 $' + e + '$', s: [e, '= ' + p + '\\sqrt{' + b + '}' + (plus ? '+' : '-') + '{{' + (q === 1 ? '' : q) + '√' + b + '}}', '= {{' + ans + '}}'], a: ans, d: ['√' + ((plus ? p * p + q * q : p * p - q * q) * b), (plus ? p * p + q * q : p * p - q * q) + '√' + b, k + '√' + (2 * b)] };
    });

  var TRIPLES = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [6, 8, 10], [9, 12, 15], [12, 16, 20], [20, 21, 29], [9, 40, 41], [15, 20, 25]];
  U('u16', '八上', '畢氏定理', '直角三角形：兩股平方和 ＝ 斜邊平方。c² = a² + b²。',
    function (r) {
      var t = pick(r, TRIPLES), a = t[0], b = t[1], c = t[2];
      return { p: '直角三角形兩股長 $' + a + '$ 和 $' + b + '$，求斜邊。', s: ['c^2 = ' + a + '^2+' + b + '^2', 'c^2 = {{' + (c * c) + '}}', 'c = {{' + c + '}}'], a: String(c), d: [String(a + b), String(c * c), String(c + 1)], img: rightTri(String(b), String(a), '?') };
    },
    function (r) {
      var t = pick(r, TRIPLES), a = t[0], b = t[1], c = t[2];
      return { p: '直角三角形斜邊 $' + c + '$，一股 $' + a + '$，求另一股。', s: ['b^2 = ' + c + '^2-' + a + '^2', 'b^2 = {{' + (b * b) + '}}', 'b = {{' + b + '}}'], a: String(b), d: [String(c - a), String(b * b), String(b + 1)], img: rightTri(String(a), '?', String(c)) };
    },
    function (r) {
      var a, b; do { a = R(r, 1, 7); b = R(r, a, 8); } while (Number.isInteger(Math.sqrt(a * a + b * b)));
      var s = a * a + b * b, ans = simpSqrt(s);
      return { p: '直角三角形兩股長 $' + a + '$ 和 $' + b + '$，求斜邊（化成最簡根式）。', s: ['c^2 = ' + a + '^2+' + b + '^2 = {{' + s + '}}', 'c = {{' + ans + '}}'], a: ans, d: ['√' + (a + b), String(a + b), '√' + (b * b - a * a || s + 1)], img: rightTri(String(b), String(a), '?') };
    });

  U('u17', '八上', '因式分解（提公因式、乘法公式）', '先找每一項共同的因式提出來；再看看能不能用 a²−b² = (a+b)(a−b) 或 a²±2ab+b² = (a±b)²。',
    function (r) {
      var a = R(r, 2, 9), b = NZ(r, -9, 9);
      if (r() < 0.5) { var e = poly([a, a * b]); return { p: '因式分解 $' + M.vtex(e) + '$', s: [M.vtex(e), '= {{' + a + '}}(x' + sg(b) + ')'], a: a + '(x' + sg(b) + ')', d: [a + '(x' + sg(a * b) + ')', 'x(' + a + sg(a * b) + ')', a + '(x' + sg(-b) + ')'] }; }
      var e2 = poly([a, b, 0]);
      return { p: '因式分解 $' + M.vtex(e2) + '$', s: [M.vtex(e2), '= {{x}}(' + a + 'x' + sg(b) + ')'], x: [String(a), 'x^2'], a: 'x(' + a + 'x' + sg(b) + ')', d: [a + 'x(x' + sg(b) + ')', 'x(' + a + 'x' + sg(-b) + ')', a + '(x^2' + sg(b) + 'x)'] };
    },
    function (r) {
      var a = R(r, 1, 9), neg = r() < 0.5, s = neg ? '-' : '+', e = poly([1, neg ? -2 * a : 2 * a, a * a]);
      return { p: '因式分解 $' + M.vtex(e) + '$', s: [M.vtex(e), '= x^2' + s + '2\\cdot' + a + '\\cdot x+' + a + '^2', '= (x' + s + '{{' + a + '}})^2'], x: [String(2 * a), String(a * a)], a: '(x' + s + a + ')^2', d: ['(x' + (neg ? '+' : '-') + a + ')^2', '(x+' + a + ')(x-' + a + ')', '(x' + s + (2 * a) + ')^2'] };
    },
    function (r) {
      var a = R(r, 2, 5), b = R(r, 1, 6), e = poly([a, 0, -a * b * b]), f1 = '(x+' + b + ')', f2 = '(x-' + b + ')';
      return { p: '因式分解 $' + M.vtex(e) + '$', s: [M.vtex(e), '= {{' + a + '}}(x^2-' + (b * b) + ')', '= ' + a + '(x+{{' + b + '}})(x-{{' + b + '}})'], x: [String(b * b), String(a * b)], a: a + f1 + f2 + '|' + a + f2 + f1, d: [a + '(x-' + b + ')^2', f1 + f2, a + '(x+' + (b * b) + ')(x-' + (b * b) + ')'] };
    });

  U('u18', '八上', '因式分解（十字交乘法）', 'x²+bx+c：找兩個數，相乘是 c、相加是 b。答案寫成 (x+p)(x+q)。',
    function (r) {
      var p = R(r, 1, 6), q = R(r, 1, 6); while (q === p) q = R(r, 1, 6); if (p > q) { var t = p; p = q; q = t; }
      var e = poly([1, p + q, p * q]), f = '(x+' + p + ')(x+' + q + ')';
      return { p: '因式分解 $' + M.vtex(e) + '$（較小的數寫前面）', pm: '因式分解 $' + M.vtex(e) + '$', ph: '因式分解 $' + M.vtex(e) + '$', s: ['\\text{相乘 } ' + (p * q) + '\\text{，相加 } ' + (p + q), '= (x+{{' + p + '}})(x+{{' + q + '}})'], x: [String(p * q), String(p + q)], a: f + '|(x+' + q + ')(x+' + p + ')', mc: { a: f, d: ['(x-' + p + ')(x-' + q + ')', '(x+' + (p * q) + ')(x+1)', '(x+' + p + ')(x-' + q + ')'] } };
    },
    function (r) {
      var p, q; do { p = NZ(r, -9, 9); q = NZ(r, -9, 9); } while (p === q || p + q === 0 || (p > 0 && q > 0));
      if (p > q) { var t = p; p = q; q = t; }
      var e = poly([1, p + q, p * q]), f = function (a, b) { return '(x' + sg(a) + ')(x' + sg(b) + ')'; };
      return { p: '因式分解 $' + M.vtex(e) + '$（較小的數寫前面）', pm: '因式分解 $' + M.vtex(e) + '$', ph: '因式分解 $' + M.vtex(e) + '$', s: ['\\text{相乘 } ' + (p * q) + '\\text{，相加 } ' + (p + q), '= (x\\ {{' + sg(p) + '}})(x\\ {{' + sg(q) + '}})'], x: [sg(-p), sg(-q)], a: f(p, q) + '|' + f(q, p), mc: { a: f(p, q), d: [f(-p, -q), f(p, -q), f(-p, q)] } };
    },
    function (r) {
      var p, q; do { p = pick(r, [-5, -3, -1, 1, 3, 5]); q = NZ(r, -5, 5); } while (2 * q + p === 0);
      var e = poly([2, 2 * q + p, p * q]), f = '(2x' + sg(p) + ')(x' + sg(q) + ')';
      return { p: '因式分解 $' + M.vtex(e) + '$', s: ['\\text{試試 } (2x\\ ?)(x\\ ?)', '= (2x\\ {{' + sg(p) + '}})(x\\ {{' + sg(q) + '}})'], x: [sg(q), sg(p)].filter(function (v) { return v !== sg(p) || v !== sg(q); }).concat([sg(-p)]), a: f + '|(x' + sg(q) + ')(2x' + sg(p) + ')', mc: { a: f, d: ['(2x' + sg(q) + ')(x' + sg(p) + ')', '(2x' + sg(-p) + ')(x' + sg(-q) + ')', '(x' + sg(p) + ')(x' + sg(q) + ')'] } };
    });

  function rootsTxt(p, q) { return '$x=' + p + '$ 或 $x=' + q + '$'; }
  U('u19', '八下', '一元二次方程式（因式分解法）', '先移項讓右邊是 0，再因式分解。若 A×B=0，則 A=0 或 B=0。',
    function (r) {
      var p = R(r, -9, 9), q = R(r, -9, 9); while (q === p) q = R(r, -9, 9); if (p > q) { var t = p; p = q; q = t; }
      var fa = function (v) { return v === 0 ? 'x' : '(x' + sg(-v) + ')'; }, e = fa(p) + fa(q) + '=0';
      return { p: '解 $' + e + '$（由小到大）', ph: '解 $' + e + '$' + TWO, pm: '解 $' + e + '$', s: [e, 'x = {{' + p + '}}' + OR + 'x = {{' + q + '}}'], x: [String(-p), String(-q)].filter(function (v) { return v !== String(p) && v !== String(q); }), a: p + ',' + q, u: true, mc: { a: rootsTxt(p, q), d: [rootsTxt(-q, -p), rootsTxt(p, -q), rootsTxt(-p, q)] } };
    },
    function (r) {
      var p, q; do { p = NZ(r, -9, 9); q = NZ(r, -9, 9); } while (p === q || p + q === 0); if (p > q) { var t = p; p = q; q = t; }
      var e = poly([1, -(p + q), p * q]) + '=0';
      return { p: '解 $' + M.vtex(e) + '$（由小到大）', ph: '解 $' + M.vtex(e) + '$' + TWO, pm: '解 $' + M.vtex(e) + '$', s: [M.vtex(e), '(x' + sg(-p) + ')(x' + sg(-q) + ')=0', 'x = {{' + p + '}}' + OR + 'x = {{' + q + '}}'], x: [String(-p), String(-q)], a: p + ',' + q, u: true, mc: { a: rootsTxt(p, q), d: [rootsTxt(-q, -p), rootsTxt(p, -q), rootsTxt(-p, q)] } };
    },
    function (r) {
      var a = R(r, 2, 3), p, q; do { p = NZ(r, -6, 6); q = NZ(r, -6, 6); } while (p === q || p + q === 0); if (p > q) { var t = p; p = q; q = t; }
      var e = poly([a, -a * (p + q), a * p * q]) + '=0';
      return { p: '解 $' + M.vtex(e) + '$（由小到大）', ph: '解 $' + M.vtex(e) + '$' + TWO, pm: '解 $' + M.vtex(e) + '$', s: [M.vtex(e), '\\text{兩邊除以 } ' + a + '\\text{：} ' + M.vtex(poly([1, -(p + q), p * q])) + '=0', '(x' + sg(-p) + ')(x' + sg(-q) + ')=0', 'x = {{' + p + '}}' + OR + 'x = {{' + q + '}}'], x: [String(-p), String(-q)], a: p + ',' + q, u: true, mc: { a: rootsTxt(p, q), d: [rootsTxt(-q, -p), rootsTxt(a * p, a * q), rootsTxt(-p, q)] } };
    });

  U('u20', '八下', '一元二次方程式（配方法、公式解）', 'x²+bx 要配成完全平方，加上 (b÷2)²。判別式 b²−4ac：大於 0 兩個根，等於 0 重根，小於 0 沒有實數根。',
    function (r) {
      var a = NZ(r, -9, 9), e = 'x^2' + sg(2 * a) + 'x';
      return { p: '把 $' + e + '$ 配成完全平方式，要加上多少？', s: [e + '+{{' + (a * a) + '}}', '= (x\\ {{' + sg(a) + '}})^2'], x: [String(2 * a), sg(-a), String(Math.abs(a))], a: String(a * a), d: [String(2 * a), String(Math.abs(a)), String(4 * a * a)] };
    },
    function (r) {
      var a = NZ(r, -6, 6), k = R(r, 1, 7), r1 = k - a, r2 = -k - a, e = '(x' + sg(a) + ')^2=' + (k * k);
      return { p: '解 $' + e + '$', ph: '解 $' + e + '$' + TWO, s: [e, 'x' + sg(a) + ' = {{±' + k + '}}', 'x = {{' + r1 + '}}' + OR + 'x = {{' + r2 + '}}'], x: [String(k), String(k * k)], a: r1 + ',' + r2, u: true, mc: { a: rootsTxt(r1, r2), d: [rootsTxt(-r1, -r2), rootsTxt(k * k - a, -k * k - a), rootsTxt(k + a, -k + a)] } };
    },
    function (r) {
      var a = R(r, 1, 3), b = NZ(r, -9, 9), c = NZ(r, -9, 9), D = b * b - 4 * a * c, e = poly([a, b, c]) + '=0';
      return { p: '求 $' + M.vtex(e) + '$ 的判別式 $b^2-4ac$', s: ['b^2 = {{' + (b * b) + '}}', '4ac = {{' + (4 * a * c) + '}}', 'b^2-4ac = {{' + D + '}}'], a: String(D), d: [String(b * b + 4 * a * c), String(-D), String(D + 2)] };
    });

  U('u21', '八下', '等差數列', '公差 d ＝ 後項 − 前項。第 n 項 aₙ = a₁ + (n−1)d。',
    function (r) {
      var a = R(r, 1, 20), d = R(r, 1, 9), seq = a + ',\\ ' + (a + d) + ',\\ ' + (a + 2 * d) + ',\\ \\square';
      return { p: '等差數列 $' + seq + '$，$\\square$ 是多少？', s: ['d = ' + (a + d) + '-' + a + ' = {{' + d + '}}', '\\square = ' + (a + 2 * d) + '+' + d + ' = {{' + (a + 3 * d) + '}}'], a: String(a + 3 * d), d: [String(a + 2 * d + 1), String(a + 4 * d)] };
    },
    function (r) {
      var a = NZ(r, -10, 20), d = NZ(r, -6, 9), n = R(r, 6, 20), an = a + (n - 1) * d, seq = a + ',\\ ' + (a + d) + ',\\ ' + (a + 2 * d) + ',\\ \\dots';
      return { p: '等差數列 $' + seq + '$，求第 $' + n + '$ 項。', s: ['d = ' + fmt(a + d) + '-' + fmt(a) + ' = {{' + d + '}}', 'a_{' + n + '} = ' + a + '+(' + n + '-1)\\times' + fmt(d), '= {{' + an + '}}'], x: [String(a + n * d)], a: String(an), d: [String(a + n * d), String(n * d)] };
    },
    function (r) {
      var d = NZ(r, -6, 6), a = NZ(r, -10, 20), m = R(r, 2, 5), n = m + R(r, 2, 6), am = a + (m - 1) * d, an = a + (n - 1) * d;
      return { p: '等差數列 $a_{' + m + '}=' + am + '$，$a_{' + n + '}=' + an + '$，求公差。', s: ['a_{' + n + '}-a_{' + m + '} = ' + (n - m) + 'd', (n - m) + 'd = {{' + (an - am) + '}}', 'd = {{' + d + '}}'], a: String(d), d: [String(-d), String(an - am), String(d + 1)] };
    });

  U('u22', '八下', '等差級數', '等差級數和 Sₙ = n × (首項 + 末項) ÷ 2。不知道項數時，先用 aₙ = a₁ + (n−1)d 求 n。',
    function (r) {
      var n = R(r, 5, 30), S = n * (n + 1) / 2;
      return { p: '求 $1+2+3+\\dots+' + n + '$', s: ['S = ' + n + '\\times(1+{{' + n + '}})\\div2', '= {{' + S + '}}'], x: [String(n - 1)], a: String(S), d: [String(n * (n + 1)), String(S - n)] };
    },
    function (r) {
      var a = R(r, 1, 20), d = R(r, 2, 7), n = 2 * R(r, 3, 8), an = a + (n - 1) * d, S = n * (a + an) / 2;
      return { p: '首項 $' + a + '$，公差 $' + d + '$，求前 $' + n + '$ 項的和。', s: ['a_{' + n + '} = {{' + an + '}}', 'S = ' + n + '\\times(' + a + '+' + an + ')\\div2 = {{' + S + '}}'], x: [String(a + n * d)], a: String(S), d: [String(n * (a + an)), String(S + d)] };
    },
    function (r) {
      var a = R(r, 20, 60), d = -R(r, 2, 6), n = 2 * R(r, 3, 7), l = a + (n - 1) * d, S = n * (a + l) / 2;
      return { p: '求 $' + a + '+' + (a + d) + '+' + (a + 2 * d) + '+\\dots+' + fmt(l) + '$', s: ['n = (' + fmt(l) + '-' + a + ')\\div' + fmt(d) + '+1 = {{' + n + '}}', 'S = ' + n + '\\times(' + a + '+' + fmt(l) + ')\\div2 = {{' + S + '}}'], x: [String(n - 1)], a: String(S), d: [String(S * 2), String((n - 1) * (a + l) / 2)] };
    });

  U('u23', '九上', '相似形與比例線段', '相似形的對應邊成比例。面積比 = 邊長比的平方。',
    function (r) {
      var s = R(r, 2, 6), k = R(r, 2, 4), t = R(r, 2, 7);
      return { p: '兩個三角形相似，求 $x$。', s: ['\\text{邊長比} = ' + s + ':' + (s * k) + ' = 1:{{' + k + '}}', 'x = ' + t + '\\times' + k + ' = {{' + (t * k) + '}}'], a: String(t * k), d: [String(t + s * k - s), String(t * k + k)], img: simTri(String(s), String(t), String(s * k), 'x') };
    },
    function (r) {
      var pr = pick(r, [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5]]), a = pr[0], b = pr[1], m = R(r, 1, 3), n = R(r, 1, 4), x = b * n;
      return { p: '兩個三角形相似，求 $x$。', s: ['\\text{邊長比} = ' + (a * m) + ':' + (b * m) + ' = {{' + a + '}}:{{' + b + '}}', 'x = ' + (a * n) + '\\div' + a + '\\times' + b + ' = {{' + x + '}}'], a: String(x), d: [String(a * n + (b - a) * m), String(x + b)], img: simTri(String(a * m), String(a * n), String(b * m), 'x') };
    },
    function (r) {
      var pr = pick(r, [[1, 2], [1, 3], [2, 3], [3, 4], [2, 5]]), a = pr[0], b = pr[1], m = R(r, 1, 4), A = a * a * m, B = b * b * m;
      return { p: '兩個相似三角形的邊長比是 $' + a + ':' + b + '$，小的面積是 $' + A + '$，大的面積是多少？', s: ['\\text{面積比} = ' + a + '^2:' + b + '^2 = {{' + (a * a) + '}}:{{' + (b * b) + '}}', '\\text{大的面積} = {{' + B + '}}'], a: String(B), d: [String(A * b / a % 1 === 0 ? A * b / a : B + 1), String(B * 2), String(A + b - a)] };
    });

  U('u24', '九上', '圓的弧長與扇形面積', '圓周長 2πr、圓面積 πr²。弧長 = 2πr × (圓心角 ÷ 360°)；扇形面積 = πr² × (圓心角 ÷ 360°)。答案保留 π。',
    function (r) {
      var rr = R(r, 2, 12);
      if (r() < 0.5) return { p: '半徑 $' + rr + '$ 的圓，求圓周長。', s: ['2\\pi r = 2\\times\\pi\\times' + rr, '= {{' + (2 * rr) + 'π}}'], a: (2 * rr) + 'π', d: [(rr * rr) + 'π', rr + 'π', (4 * rr) + 'π'] };
      return { p: '半徑 $' + rr + '$ 的圓，求面積。', s: ['\\pi r^2 = \\pi\\times' + rr + '^2', '= {{' + (rr * rr) + 'π}}'], a: (rr * rr) + 'π', d: [(2 * rr) + 'π', (rr * rr * 2) + 'π', (rr * 4) + 'π'] };
    },
    function (r) {
      var ang = pick(r, [30, 45, 60, 90, 120, 180]), arc = r() < 0.5, rr, k;
      do { rr = R(r, 2, 12); k = arc ? 2 * rr * ang / 360 : rr * rr * ang / 360; } while (!Number.isInteger(k));
      var e = arc ? '2\\pi\\times' + rr + '\\times\\frac{' + ang + '}{360}' : '\\pi\\times' + rr + '^2\\times\\frac{' + ang + '}{360}', ans = (k === 1 ? '' : k) + 'π';
      return { p: '半徑 $' + rr + '$、圓心角 $' + ang + '^\\circ$ 的扇形，求' + (arc ? '弧長' : '面積') + '。', s: [e, '= {{' + ans + '}}'], a: ans, img: sector(rr, ang) };
    },
    function (r) {
      var rr, ang, k; do { rr = R(r, 3, 12); ang = pick(r, [30, 40, 45, 60, 72, 90, 120, 150]); k = 2 * rr * ang / 360; } while (!Number.isInteger(k));
      return { p: '半徑 $' + rr + '$ 的扇形，弧長是 $' + (k === 1 ? '' : k) + '\\pi$，圓心角是幾度？', s: ['2\\pi\\times' + rr + '\\times\\frac{\\theta}{360} = ' + (k === 1 ? '' : k) + '\\pi', '\\theta = {{' + ang + '}}'], a: String(ang), mc: { a: '$' + ang + '^\\circ$', d: ['$' + (ang * 2) + '^\\circ$', '$' + (ang / 2) + '^\\circ$', '$' + (360 - ang) + '^\\circ$'] } };
    });

  function vstr(h, k) { return '$(' + h + ',\\ ' + k + ')$'; }
  U('u25', '九下', '二次函數', 'y = a(x−h)² + k 的頂點是 (h, k)。a>0 開口向上、有最小值；a<0 開口向下、有最大值。',
    function (r) {
      var x = NZ(r, -5, 5), c = NZ(r, -9, 9), a = pick(r, [1, 1, 2, -1]), y = a * x * x + c, f = (a === 1 ? '' : a === -1 ? '-' : a) + 'x^2' + sg(c);
      return { p: '$y=' + f + '$，求 $x=' + x + '$ 時的 $y$。', s: ['y = ' + (a === 1 ? '' : a === -1 ? '-' : a + '\\times') + fmt(x) + '^2' + sg(c), '= {{' + (a * x * x) + '}}' + sg(c), '= {{' + y + '}}'], a: String(y), d: [String(a * 2 * x + c), String(-y), String(y + 2)] };
    },
    function (r) {
      var h = NZ(r, -6, 6), k = NZ(r, -9, 9), a = pick(r, [1, 2, -1, -3]), f = (a === 1 ? '' : a === -1 ? '-' : a) + '(x' + sg(-h) + ')^2' + sg(k);
      return { p: '寫出 $y=' + f + '$ 的頂點。', ph: '寫出 $y=' + f + '$ 的頂點（先寫 $x$ 坐標，用逗號分開）', s: ['y=' + f, '\\text{頂點} = ({{' + h + '}},\\ {{' + k + '}})'], x: [String(-h), String(-k)], a: h + ',' + k, mc: { a: vstr(h, k), d: [vstr(-h, k), vstr(h, -k), vstr(-h, -k)] } };
    },
    function (r) {
      var h = NZ(r, -6, 6), k = NZ(r, -9, 9), b = -2 * h, c = h * h + k, f = poly([1, b, c]);
      return { p: '寫出 $y=' + M.vtex(f) + '$ 的頂點。', ph: '寫出 $y=' + M.vtex(f) + '$ 的頂點（先寫 $x$ 坐標，用逗號分開）', s: ['y = (x+({{' + (-h) + '}}))^2+({{' + k + '}})', '\\text{頂點} = (' + h + ',\\ ' + k + ')'], x: [String(h), String(c)], a: h + ',' + k, mc: { a: vstr(h, k), d: [vstr(-h, k), vstr(h, c), vstr(-h, -k)] } };
    });

  function list(a) { return a.join(',\\ '); }
  U('u26', '九下', '統計量計算', '平均數 = 總和 ÷ 個數。中位數：由小排到大取中間（偶數個取中間兩數平均）。四分位數：把資料分成四等分。',
    function (r) {
      var n = R(r, 4, 5), m = R(r, 3, 20), dv = [], s = 0;
      for (var i = 0; i < n - 1; i++) { var d = R(r, -3, 3); dv.push(d); s += d; }
      dv.push(-s); var xs = dv.map(function (d) { return m + d; });
      if (xs.some(function (v) { return v < 0; })) xs = xs.map(function (v) { return v + 5; }), m += 5;
      var sum = m * n;
      return { p: '求 $' + list(xs) + '$ 的平均數', s: ['\\text{總和} = {{' + sum + '}}', '\\text{平均} = ' + sum + '\\div' + n + ' = {{' + m + '}}'], a: String(m), d: [String(m + 1), String(sum), String(xs.slice().sort(function (a, b) { return a - b; })[Math.floor(n / 2)] === m ? m - 1 : xs.slice().sort(function (a, b) { return a - b; })[Math.floor(n / 2)])] };
    },
    function (r) {
      var xs = []; while (xs.length < 6) { var v = R(r, 1, 30); if (xs.indexOf(v) < 0) xs.push(v); }
      var s = xs.slice().sort(function (a, b) { return a - b; }), med = (s[2] + s[3]) / 2;
      return { p: '求 $' + list(xs) + '$ 的中位數', s: ['\\text{排序：} ' + list(s), '\\text{中間兩數：} {{' + s[2] + '}},\\ {{' + s[3] + '}}', '\\text{中位數} = {{' + med + '}}'], a: String(med), d: [String((xs[2] + xs[3]) / 2 === med ? med + 1 : (xs[2] + xs[3]) / 2), String(s[2]), String(s[3])] };
    },
    function (r) {
      var xs = []; while (xs.length < 8) { var v = R(r, 1, 40); if (xs.indexOf(v) < 0) xs.push(v); }
      var s = xs.slice().sort(function (a, b) { return a - b; }), q1 = r() < 0.5, i = q1 ? 1 : 5, q = (s[i] + s[i + 1]) / 2, nm = q1 ? 'Q_1' : 'Q_3';
      return { p: '求 $' + list(xs) + '$ 的' + (q1 ? '第一' : '第三') + '四分位數 $' + nm + '$', s: ['\\text{排序：} ' + list(s), nm + ' = ({{' + s[i] + '}}+{{' + s[i + 1] + '}})\\div2', '= {{' + q + '}}'], a: String(q), d: [String(s[i]), String(s[i + 1]), String((s[3] + s[4]) / 2)] };
    });

  /* ---------- 產生 ---------- */
  function generate(unitId, level, count, seed, opts) {
    opts = opts || {};
    var f = F[unitId], fn = f.L[level - 1], r = rng(seed || Math.floor(Math.random() * 2e9)), out = [], seen = opts.seen || {}, tries = 0;
    var types = ['drag', 'mc', 'hand'], start = opts.typeStart || 0;
    while (out.length < count && tries++ < 400) {
      var sp = fn(r);
      var key = sp.p + '|' + (sp.s || []).join('|') + '|' + sp.a;
      if (!sp || seen[key]) continue;
      var type = types[(start + out.length) % 3];
      var q = build(sp, type, r, { hint: f.hint, level: level, group: opts.group || (unitId + '-L' + level), idp: opts.idp });
      if (!q) continue;
      seen[key] = 1; out.push(q);
    }
    return out;
  }
  // 依題目內容估計難度（老師自訂題目沒有標難度時用）
  function estimateLevel(q) {
    var t = [q.prompt].concat(q.steps || [], q.options || [], [q.answer]).join(' ');
    var sc = 0;
    if (/\(-\d|[=+\-×÷(]\s*-\d|^-\d|\$-\d/.test(t)) sc++;
    if (/\\frac|\d\/\d/.test(t)) sc++;
    if (/\^|\\sqrt|√/.test(t)) sc++;
    if (/\\begin\{cases\}|Q_|判別式|\\pi|π/.test(t)) sc++;
    var nums = (String(q.prompt).match(/\d+/g) || []).map(Number);
    if (nums.some(function (n) { return n >= 20; })) sc++;
    if ((String(q.prompt).match(/[+\-×÷]|\\times|\\div/g) || []).length >= 3) sc++;
    if (q.type === 'drag' && (q.steps || []).length >= 4) sc++;
    return sc <= 1 ? 1 : sc <= 3 ? 2 : 3;
  }
  var templates = Object.keys(F).map(function (k) { return { id: k, grade: F[k].grade, name: F[k].name, hint: F[k].hint }; });
  g.AutoGen = { templates: templates, generate: generate, estimateLevel: estimateLevel, LEVEL_NAME: LEVEL_NAME, hash: hash };
  if (typeof module !== 'undefined') module.exports = g.AutoGen;
})(typeof window !== 'undefined' ? window : globalThis);
