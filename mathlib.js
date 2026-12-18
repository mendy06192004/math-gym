/* 數學健身房：共用數學工具（答案比對、轉 KaTeX） */
(function (g) {
  var CJK = /[㐀-鿿]/;

  // 把「積木／鍵盤」的寫法轉成 KaTeX 語法
  function partTex(p) {
    p = String(p).trim();
    if (CJK.test(p)) return '\\text{' + p + '}';
    p = p.replace(/\s+/g, '')
      .replace(/±/g, '\\pm ')
      .replace(/π/g, '\\pi ')
      .replace(/≥/g, '\\geq ')
      .replace(/≤/g, '\\leq ')
      .replace(/×/g, '\\times ')
      .replace(/÷/g, '\\div ');
    p = p.replace(/√(\d+(?:\.\d+)?)/g, '\\sqrt{$1}');
    p = p.replace(/√\(([^()]*)\)/g, '\\sqrt{$1}');
    p = p.replace(/\^\((-?[^()]*)\)/g, '^{$1}');
    p = p.replace(/\^(-?\d+)/g, '^{$1}');
    p = p.replace(/((?:\d+(?:\.\d+)?)?\\sqrt\{[^}]*\}|\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)/g, '\\frac{$1}{$2}');
    return p;
  }
  function vtex(v) {
    v = String(v == null ? '' : v);
    if (v === '') return '\\square';
    if (CJK.test(v)) return '\\text{' + v + '}';
    return v.split(',').map(partTex).join(',\\ ');
  }

  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/\s+/g, '')
      .replace(/[−–—]/g, '-')
      .replace(/＋/g, '+')
      .replace(/，/g, ',')
      .replace(/\*/g, '×')
      .replace(/\+-/g, '-')
      .replace(/^\+/, '');
  }
  function rat(s) {
    var m = /^(-?)(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/.exec(s);
    if (!m) return null;
    var d = m[3] ? parseFloat(m[3]) : 1;
    if (d === 0) return null;
    var v = parseFloat(m[2]) / d;
    return m[1] ? -v : v;
  }
  function eqPart(a, b) {
    a = norm(a); b = norm(b);
    var x = rat(a), y = rat(b);
    if (x !== null && y !== null) return Math.abs(x - y) < 1e-9;
    return a === b;
  }
  // answer 可用 | 分隔多種可接受寫法；unordered 表示逗號分開的答案不計順序
  function checkAnswer(given, answer, unordered) {
    var gp = norm(given).split(',');
    return String(answer).split('|').some(function (alt) {
      var ap = norm(alt).split(',');
      if (ap.length !== gp.length) return false;
      if (!unordered) return ap.every(function (a, i) { return eqPart(gp[i], a); });
      var used = [];
      return ap.every(function (a) {
        for (var i = 0; i < gp.length; i++) {
          if (!used[i] && eqPart(gp[i], a)) { used[i] = true; return true; }
        }
        return false;
      });
    });
  }

  // 解析積木題的步驟：{{答案}} 是空格，{{^答案}} 是次方位置的空格
  function parseStep(line) {
    var parts = [], re = /\{\{(\^?)([^{}]*)\}\}/g, last = 0, m;
    while ((m = re.exec(line))) {
      if (m.index > last) parts.push({ t: 'tex', v: line.slice(last, m.index) });
      parts.push({ t: 'slot', v: m[2].trim(), sup: !!m[1] });
      last = re.lastIndex;
    }
    if (last < line.length) parts.push({ t: 'tex', v: line.slice(last) });
    return parts;
  }
  function blanksOf(steps) {
    var out = [];
    (steps || []).forEach(function (s) {
      parseStep(s).forEach(function (p) { if (p.t === 'slot') out.push(p.v); });
    });
    return out;
  }

  // 手寫題鍵盤：數字 + 負號 + 答案裡用到的符號
  var EXTRA_KEYS = ['.', '/', ',', ':', '√', '^', 'x', 'y', '+', '(', ')', '±', 'π'];
  function keysFor(answer) {
    var a = String(answer || '');
    return EXTRA_KEYS.filter(function (k) { return a.indexOf(k) >= 0; });
  }

  g.MathLib = { vtex: vtex, norm: norm, rat: rat, checkAnswer: checkAnswer, parseStep: parseStep, blanksOf: blanksOf, keysFor: keysFor };
  if (typeof module !== 'undefined') module.exports = g.MathLib;
})(typeof window !== 'undefined' ? window : globalThis);
