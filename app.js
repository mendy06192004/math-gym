/* 數學健身房 主程式 */
(function () {
'use strict';
var M = window.MathLib;
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var app = $('#app');
var TYPE_NAME = { drag: '積木', mc: '選擇', hand: '手寫' };
var LV_NAME = ['', '基礎', '標準', '挑戰'];
var ALL_LV = [1, 2, 3];
function levelOf(q) { return +q.level || 2; }
function groupOf(q) { return q.group || ('t-' + q.type); }
// 由易到難；同一類題目排在一起；其他照題庫原本順序
function orderQs(qs, all) {
  var base = all || qs, gi = {}, qi = {};
  base.forEach(function (q, i) { qi[q.id] = i; var k = levelOf(q) + '|' + groupOf(q); if (!(k in gi)) gi[k] = i; });
  return qs.slice().sort(function (a, b) {
    return levelOf(a) - levelOf(b) || gi[levelOf(a) + '|' + groupOf(a)] - gi[levelOf(b) + '|' + groupOf(b)] || qi[a.id] - qi[b.id];
  });
}
var ALL_TYPES = ['drag', 'mc', 'hand'];
var S = { token: lsGet('mg_token') || '', name: lsGet('mg_name') || '', pw: ssGet('mg_pw') || '', T: null, tab: 'courses', imgCache: {}, gf: { only: false, unit: 'all', name: 'all', mode: 'all' }, dataUnit: '' };

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
function ssSet(k, v) { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var COLL = (function () { try { return new Intl.Collator('zh-Hant-TW-u-co-stroke', { numeric: true, sensitivity: 'base' }); } catch (e) { return new Intl.Collator('zh-Hant', { numeric: true }); } })();
function nameKind(n) { var c = String(n).charAt(0); return /[0-9０-９]/.test(c) ? 0 : /[A-Za-zＡ-Ｚａ-ｚ]/.test(c) ? 1 : 2; }
function sortNames(list) { return list.slice().sort(function (a, b) { return nameKind(a) - nameKind(b) || COLL.compare(a, b); }); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function fmtTime(ts) { var d = new Date(ts); var h = d.getHours(); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + (h < 12 ? '上午' : '下午') + String(h % 12 || 12).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function nowTime() { var d = new Date(), h = d.getHours(); return (h < 12 ? '上午' : '下午') + String(h % 12 || 12).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

/* ---------- 數學顯示 ---------- */
function K(t, display) {
  if (window.katex) { try { return katex.renderToString(String(t), { throwOnError: false, strict: false, displayMode: !!display }); } catch (e) {} }
  return '<code>' + esc(t) + '</code>';
}
function tex(s) {
  s = String(s == null ? '' : s);
  var re = /\$([^$]+)\$/g, out = '', last = 0, m;
  while ((m = re.exec(s))) { out += esc(s.slice(last, m.index)).replace(/\n/g, '<br>'); out += K(m[1]); last = re.lastIndex; }
  return out + esc(s.slice(last)).replace(/\n/g, '<br>');
}
function V(v) { return K(M.vtex(v)); }
function stepHtml(line, slotStart) {
  var i = slotStart || 0;
  return M.parseStep(line).map(function (p) {
    if (p.t === 'tex') return p.v.trim() ? K(p.v) : '';
    return '<span class="slot' + (p.sup ? ' sup' : '') + '" data-i="' + (i++) + '"></span>';
  }).join('');
}
function answerHtml(qtype, ans) {
  if (!ans) return '<span class="muted">（空白）</span>';
  if (qtype === 'mc') return tex(ans);
  if (qtype === 'drag') return ans.split('｜').map(V).join('，');
  return V(ans);
}
function correctHtml(q) {
  if (q.type === 'mc') return tex(q.options[q.answer]);
  if (q.type === 'drag') return M.blanksOf(q.steps).map(V).join('，');
  return V(String(q.answer).split('|')[0]);
}

/* ---------- 連線 ---------- */
async function api(action, payload) {
  if (!window.API_URL || /請貼上/.test(window.API_URL)) throw new Error('還沒設定 config.js 裡的網址');
  var body = Object.assign({ action: action }, payload || {});
  if (S.pw && action.charAt(0) === 't') body.pw = S.pw;
  if (/^(home|unit|attempt|submitQuiz)$/.test(action)) { body.name = S.name; body.token = S.token; }
  var r = await fetch(window.API_URL, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
  var j = await r.json();
  if (!j.ok) throw new Error(j.error || '發生錯誤');
  return j.data;
}
var Q = { list: [], busy: false };
function enqueue(action, payload) {
  return new Promise(function (res, rej) { Q.list.push({ action: action, payload: payload, res: res, rej: rej }); pump(); });
}
function queueIdle() { return new Promise(function (res) { (function w() { if (!Q.list.length && !Q.busy) res(); else setTimeout(w, 300); })(); }); }
async function pump() {
  if (Q.busy) return;
  Q.busy = true; saving(true);
  while (Q.list.length) {
    var job = Q.list[0], ok = false;
    for (var t = 0; t < 4 && !ok; t++) {
      try { job.res(await api(job.action, job.payload)); ok = true; }
      catch (e) { if (/找不到|密碼|重新登入/.test(e.message)) { job.rej(e); ok = true; } else await sleep(1500 * (t + 1)); }
    }
    if (!ok) { saving(false); await confirmBox('網路不穩，答案還沒存好。', '再試一次', null); saving(true); continue; }
    Q.list.shift();
  }
  Q.busy = false; saving(false);
}
function saving(on) {
  var el = $('#saving');
  if (!el) { el = document.createElement('div'); el.id = 'saving'; el.className = 'saving'; document.body.appendChild(el); }
  el.textContent = on ? '儲存中…' : '';
}

/* ---------- 視窗與提示 ---------- */
function toast(msg) {
  var t = $('#toast'); t.textContent = msg; t.style.display = 'block';
  clearTimeout(toast._t); toast._t = setTimeout(function () { t.style.display = 'none'; }, 2600);
}
function modal(html, opts) {
  opts = opts || {};
  var root = $('#modal-root');
  var bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = '<div class="modal' + (opts.wide ? ' wide' : '') + '">' + html + '</div>';
  root.appendChild(bg);
  var close = function () { bg.remove(); };
  if (opts.dismiss !== false) bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
  return { el: bg.firstChild, close: close };
}
function confirmBox(msg, okText, cancelText) {
  return new Promise(function (res) {
    var m = modal('<h2>' + esc(msg) + '</h2><div class="row" style="justify-content:flex-end;margin-top:20px">' +
      (cancelText ? '<button class="btn" data-a="no">' + esc(cancelText) + '</button>' : '') +
      '<button class="btn primary" data-a="ok">' + esc(okText || '確定') + '</button></div>', { dismiss: false });
    m.el.addEventListener('click', function (e) { var a = e.target.closest('[data-a]'); if (!a) return; m.close(); res(a.dataset.a === 'ok'); });
  });
}
function errBox(e) { toast(e && e.message ? e.message : String(e)); }

/* ---------- 圖示 ---------- */
var ICON = {
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0v12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/><path d="M9 14h6"/></svg>',
  clip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="m9 14 2 2 4-4"/></svg>'
};

/* ================= 首頁 ================= */
function viewLanding() {
  app.innerHTML =
    '<div class="landing"><div>' +
    '<span class="tag">國中數學・基礎運算練習</span>' +
    '<h1>數學健身房</h1>' +
    '<p class="lead">看題目、照步驟放積木、選答案、寫出算式。每天練一點，計算越來越穩。</p>' +
    '<button class="role primary" id="go-stu">' + ICON.bag + '<div><b>我是學生</b><span>選名字，開始練習</span></div></button>' +
    '<button class="role" id="go-tea">' + ICON.clip + '<div><b>我是老師</b><span>管理題庫、看進度、批改</span></div></button>' +
    '</div>' +
    '<div class="demo"><div class="ln">' + K('3x+5=11') + '</div>' +
    '<div class="ln">' + K('3x=') + '<span class="blk">' + K('6') + '</span></div>' +
    '<div class="ln">' + K('x=') + '<span class="slot0"></span></div>' +
    '<div class="pool"><span class="blk">' + K('2') + '</span><span class="blk">' + K('16') + '</span><span class="blk">' + K('3') + '</span></div></div>' +
    '</div>';
  $('#go-stu').onclick = function () { if (S.name && S.token) viewStudentHome(); else viewPick(); };
  $('#go-tea').onclick = teacherLogin;
}

function teacherLogin() {
  if (S.pw) return teacherStart();
  var m = modal('<h2>老師登入</h2><input class="input" type="password" id="pw" placeholder="密碼" autocomplete="current-password">' +
    '<div class="row" style="margin-top:18px"><button class="btn" data-x>取消</button><span class="spacer"></span><button class="btn primary" id="pw-go">進入後台</button></div>');
  var inp = $('#pw', m.el); inp.focus();
  var go = async function () {
    var b = $('#pw-go', m.el); b.disabled = true; b.textContent = '確認中…';
    S.pw = inp.value.trim();
    try { await api('tLogin'); ssSet('mg_pw', S.pw); m.close(); teacherStart(); }
    catch (e) { S.pw = ''; b.disabled = false; b.textContent = '進入後台'; errBox(e); }
  };
  $('#pw-go', m.el).onclick = go;
  inp.onkeydown = function (e) { if (e.key === 'Enter') go(); };
  $('[data-x]', m.el).onclick = m.close;
}

/* ================= 學生端 ================= */
function seatCmp(a, b) {
  var x = parseInt(a.seat, 10), y = parseInt(b.seat, 10);
  if (isNaN(x) !== isNaN(y)) return isNaN(x) ? 1 : -1;
  if (!isNaN(x) && x !== y) return x - y;
  return nameKind(a.name) - nameKind(b.name) || COLL.compare(a.name, b.name);
}
function logout() { S.name = ''; S.token = ''; lsSet('mg_name', null); lsSet('mg_token', null); }
async function viewPick() {
  app.innerHTML = '<div class="loading">載入名單中…</div>';
  var d;
  try { d = await api('init'); } catch (e) { app.innerHTML = '<div class="card pick"><h2>連不上後台</h2><p class="muted">' + esc(e.message) + '</p><button class="btn" id="back">回首頁</button></div>'; $('#back').onclick = viewLanding; return; }
  var list = d.students.slice().sort(seatCmp);
  app.innerHTML = '<div class="card pick"><h1>你是誰？</h1><p class="muted" style="font-size:20px">從名單選你的名字，再輸入密碼</p>' +
    '<label class="lbl">姓名</label><select class="input" id="nm"><option value="">請選你的名字</option>' +
    list.map(function (x) { return '<option value="' + esc(x.name) + '"' + (x.name === S.name ? ' selected' : '') + '>' + esc((x.seat ? x.seat + '　' : '') + x.name) + '</option>'; }).join('') + '</select>' +
    '<div id="pinbox"><label class="lbl">密碼（4 位數）</label><div class="pindots" id="dots"></div>' +
    '<div class="keys pinkeys">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CL', '0', 'BS'].map(function (k) { return '<button class="key' + (k.length > 1 ? ' fn' : '') + '" data-pk="' + k + '">' + (k === 'CL' ? '清空' : k === 'BS' ? '刪除' : k) + '</button>'; }).join('') + '</div></div>' +
    '<p><button class="btn ghost" id="notme">名單上沒有我</button></p>' +
    '<div id="selfbox" style="display:none;margin-bottom:16px"><label class="lbl">請輸入你的名字</label><input class="input" id="selfname" maxlength="20" placeholder="例如：王小明">' +
    '<p class="muted small">送出後要等老師確認、給你密碼，才能開始練習。</p></div>' +
    '<button class="btn primary big" style="width:100%" id="next">進入</button>' +
    '<p style="margin-top:14px"><button class="btn ghost sm" id="back">← 回首頁</button></p></div>';
  var pin = '', busy = false;
  function dots() { $('#dots').innerHTML = [0, 1, 2, 3].map(function (i) { return '<span class="' + (i < pin.length ? 'on' : '') + '"></span>'; }).join(''); }
  dots();
  $$('[data-pk]').forEach(function (b) {
    b.onclick = function () {
      var k = b.dataset.pk;
      if (k === 'BS') pin = pin.slice(0, -1); else if (k === 'CL') pin = ''; else if (pin.length < 4) pin += k;
      dots();
      if (pin.length === 4 && $('#nm').value) go();
    };
  });
  $('#notme').onclick = function () { $('#selfbox').style.display = 'block'; $('#pinbox').style.display = 'none'; $('#nm').value = ''; $('#nm').disabled = true; $('#selfname').focus(); $('#next').textContent = '送出'; this.style.display = 'none'; };
  $('#back').onclick = viewLanding;
  async function go() {
    if (busy) return;
    var btn = $('#next');
    if ($('#selfbox').style.display === 'block') {
      var n = $('#selfname').value.replace(/\s+/g, '');
      if (!n) return toast('請輸入你的名字');
      busy = true; btn.disabled = true; btn.textContent = '送出中…';
      try { await api('register', { name: n }); } catch (e) { busy = false; btn.disabled = false; btn.textContent = '送出'; return errBox(e); }
      app.innerHTML = '<div class="card pick" style="text-align:center"><h1>已經送出了</h1><p style="font-size:22px">請告訴老師你的名字是「' + esc(n) + '」。<br>老師確認、給你密碼後，就可以從名單選你的名字登入。</p><button class="btn primary big" id="back">回首頁</button></div>';
      $('#back').onclick = viewLanding;
      return;
    }
    var name = $('#nm').value;
    if (!name) return toast('請先選你的名字');
    if (pin.length !== 4) return toast('請輸入 4 位數密碼');
    busy = true; btn.disabled = true; btn.textContent = '確認中…';
    try {
      var r = await api('login', { name: name, pin: pin });
      S.name = r.name; S.token = r.token; lsSet('mg_name', r.name); lsSet('mg_token', r.token);
      viewStudentHome();
    } catch (e) { busy = false; btn.disabled = false; btn.textContent = '進入'; pin = ''; dots(); errBox(e); }
  }
  $('#next').onclick = go;
}

function stuTop(title) {
  return '<div class="topbar"><div class="in"><button class="btn ghost sm" id="home">← 首頁</button>' +
    (title ? '<b style="font-size:20px;margin-left:8px">' + esc(title) + '</b>' : '') +
    '<span class="spacer"></span><span class="pill">' + esc(S.name) + '</span><button class="btn ghost sm" id="swap">換人</button></div></div>';
}
function bindStuTop() {
  $('#home').onclick = viewLanding;
  $('#swap').onclick = function () { logout(); viewPick(); };
}

async function viewStudentHome() {
  app.innerHTML = stuTop() + '<div class="loading">載入課程中…</div>';
  bindStuTop();
  var d;
  try { d = await api('home', { name: S.name }); } catch (e) { errBox(e); if (/重新登入/.test(e.message)) logout(); return viewPick(); }
  S.home = d;
  var grades = d.grades.slice();
  d.units.forEach(function (u) { if (grades.indexOf(u.grade) < 0) grades.push(u.grade); });
  var html = '';
  grades.forEach(function (g) {
    var us = d.units.filter(function (u) { return u.grade === g; }).sort(function (a, b) { return a.order - b.order; });
    if (!us.length) return;
    html += '<div class="grade-h"><h2>' + esc(g) + '</h2></div><div class="units">';
    us.forEach(function (u, i) {
      var pct = u.total ? Math.round(u.done / u.total * 100) : 0;
      var quiz = u.best !== null ? '小考最高 <span class="score">' + u.best + '</span> 分' : (u.pending ? '小考：等老師批改' : '小考：還沒考');
      var pLabel = u.returned ? '重寫＋練習' : (u.total && u.done >= u.total ? '再練一次' : '練習');
      html += '<div class="ucard"><div class="row"><span class="no">第 ' + (i + 1) + ' 課</span>' +
        (u.returned ? '<span class="badge red">老師退回 ' + u.returned + ' 題</span>' : '') + '</div>' +
        '<h3>' + esc(u.title) + '</h3>' +
        '<div class="muted">練習 ' + u.done + '/' + u.total + ' 題　' + quiz + '</div>' +
        '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="row" style="margin-top:6px"><button class="btn primary" data-p="' + u.id + '">' + pLabel + '</button>' +
        '<button class="btn" data-q="' + u.id + '">' + (u.quizCount ? '再考一次' : '小考') + '</button></div></div>';
    });
    html += '</div>';
  });
  if (!html) html = '<div class="card" style="margin-top:30px">老師還沒有開放課程。</div>';
  app.innerHTML = stuTop() + '<div class="wrap"><h1 style="font-size:36px;margin-top:10px">選一課</h1>' +
    '<p class="muted">練習會馬上告訴你對不對；小考寫完由老師批改，分數會顯示在這裡（記最高分）。</p>' + html + '</div>';
  bindStuTop();
  $$('[data-p]').forEach(function (b) { b.onclick = function () { startUnit(b.dataset.p, 'practice'); }; });
  $$('[data-q]').forEach(function (b) { b.onclick = function () { startUnit(b.dataset.q, 'quiz'); }; });
}

function shuffle(a, seed) {
  a = a.slice();
  var s = seed || Math.floor(Math.random() * 1e9);
  var rnd = function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
function hashStr(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647; return h; }

async function startUnit(unitId, mode) {
  app.innerHTML = stuTop() + '<div class="loading">準備題目中…</div>';
  bindStuTop();
  var d;
  try { d = await api('unit', { name: S.name, unitId: unitId }); } catch (e) { errBox(e); if (/重新登入/.test(e.message)) { logout(); return viewPick(); } return viewStudentHome(); }
  var lvs = d.levels || ALL_LV;
  var qs = orderQs(d.questions.filter(function (q) { return d.types.indexOf(q.type) >= 0 && lvs.indexOf(levelOf(q)) >= 0; }), d.questions);
  if (!qs.length) { toast('這一課沒有你要做的題目'); return viewStudentHome(); }
  var items = [];
  if (mode === 'practice') {
    var byId = {}; d.questions.forEach(function (q) { byId[q.id] = q; });
    var retQ = {};
    d.returned.forEach(function (r) { if (byId[r.qid]) { items.push({ q: byId[r.qid], redo: r }); retQ[r.qid] = 1; } });
    var rest = qs.filter(function (q) { return d.done.indexOf(q.id) < 0 && !retQ[q.id]; });
    if (!rest.length && !items.length) rest = qs;
    rest.forEach(function (q) { items.push({ q: q }); });
  } else {
    // 每個難度輪流抽，同一難度裡三種題型輪流，最後由易到難、同類放一起
    var pools = lvs.slice().sort().map(function (L) {
      return ALL_TYPES.map(function (t) { return shuffle(qs.filter(function (q) { return levelOf(q) === L && q.type === t; })); });
    });
    var pick = [], ti = 0, guard = 0;
    while (pick.length < Math.min(10, qs.length) && guard++ < 200) {
      pools.forEach(function (byType) {
        if (pick.length >= 10) return;
        for (var k = 0; k < 3; k++) { var pool = byType[(ti + k) % 3]; if (pool.length) { pick.push(pool.shift()); break; } }
      });
      ti++;
    }
    items = orderQs(pick, d.questions).map(function (q) { return { q: q }; });
  }
  runSession({ mode: mode, unit: d.unit, items: items, sessionId: mode === 'quiz' ? uid('s') : '' });
}

/* ---------- 作答流程 ---------- */
function runSession(ss) {
  var i = 0, right = 0, comp = null, tries = 0;
  function top() {
    var pct = Math.round(i / ss.items.length * 100);
    return '<div class="runner-top"><button class="btn sm" id="quit">離開</button><b style="font-size:20px">' + esc(ss.unit.title) + '</b>' +
      '<span class="badge ' + (ss.mode === 'quiz' ? 'warn' : 'green') + '">' + (ss.mode === 'quiz' ? '小考' : '練習') + '</span>' +
      '<span class="spacer"></span><span class="muted">第 ' + Math.min(i + 1, ss.items.length) + ' / ' + ss.items.length + ' 題</span>' +
      '<div class="bar"><i style="width:' + pct + '%"></i></div></div>';
  }
  function bindQuit() {
    $('#quit').onclick = async function () {
      if (i < ss.items.length && !(await confirmBox(ss.mode === 'quiz' ? '小考還沒寫完，離開的話這次不算。確定離開？' : '確定離開？做過的題目已經存好。', '離開', '繼續寫'))) return;
      await queueIdle(); viewStudentHome();
    };
  }
  function show() {
    if (i >= ss.items.length) return finish();
    var it = ss.items[i];
    tries = 0;
    if (it.redo && !it.redoSeen) return showRedo(it);
    app.innerHTML = top() + '<div class="qwrap" id="qw"></div><div class="feedback" id="fb"></div>';
    bindQuit();
    var qw = $('#qw');
    var ref = '';
    if (it.redo) {
      ref = '<div class="note">老師的提醒：' + (it.redo.note ? tex(it.redo.note) : '這題請再寫一次') + '</div>';
    }
    comp = null;
    comp = mountQuestion(qw, it.q, { onReady: updateBar, refHtml: it.redo && it.q.type === 'hand' ? stackHtml(it.q, it.redo.image, it.redo.mark) : '' });
    if (ref) qw.insertAdjacentHTML('afterbegin', ref);
    updateBar();
  }
  function updateBar() {
    var fb = $('#fb');
    if (!fb || !comp || fb.dataset.state === 'done') return;
    fb.className = 'feedback';
    fb.innerHTML = '<span class="msg muted" style="font-weight:600;font-size:18px">' + (comp.hintText ? comp.hintText() : '') + '</span>' +
      '<button class="btn primary big" id="check"' + (comp.ready() ? '' : ' disabled') + '>' + (ss.mode === 'quiz' ? '送出，下一題' : '檢查') + '</button>';
    $('#check').onclick = submit;
  }
  function submit() {
    var it = ss.items[i];
    var r = comp.result();
    if (r.error) return toast(r.error);
    if (tries === 0) {
      var payload = { name: S.name, unitId: ss.unit.id, mode: ss.mode, sessionId: ss.sessionId, qid: it.q.id, qtype: it.q.type, correct: r.correct, answer: r.answer, redoOf: it.redo ? it.redo.id : '' };
      if (r.image) payload.image = r.image;
      enqueue('attempt', payload).catch(errBox);
      if (r.correct) right++;
    }
    tries++;
    if (ss.mode === 'quiz') { i++; return show(); }
    comp.lock(true);
    var fb = $('#fb');
    fb.dataset.state = 'done';
    if (r.correct) {
      comp.mark(true);
      fb.className = 'feedback ok';
      fb.innerHTML = '<span class="msg">答對了！' + (it.q.type === 'hand' ? '計算過程老師會再看。' : '') + '</span><button class="btn primary big" id="nx">下一題</button>';
    } else if (tries === 1) {
      comp.mark(false);
      fb.className = 'feedback bad';
      fb.innerHTML = '<span class="msg">再想想看</span><button class="btn big" id="hint">看提示</button><button class="btn primary big" id="again">再試一次</button>';
      $('#hint').onclick = function () { $('#hint').remove(); fb.insertAdjacentHTML('afterbegin', '<div class="hintbox">提示：' + tex(it.q.hint || '回到上一步，一步一步慢慢算。') + '</div>'); };
      $('#again').onclick = function () { fb.dataset.state = ''; comp.retry(); comp.lock(false); updateBar(); };
      return;
    } else {
      comp.showAnswer();
      fb.className = 'feedback bad';
      fb.innerHTML = '<span class="msg">正確答案是 ' + correctHtml(it.q) + '，記下來喔</span><button class="btn primary big" id="nx">下一題</button>';
    }
    $('#nx').onclick = function () { i++; show(); };
  }
  function showRedo(it) {
    app.innerHTML = top() + '<div class="qwrap"><span class="badge red">老師退回</span>' +
      '<div class="prompt">' + tex(it.q.prompt) + '</div>' +
      (it.q.type === 'hand' ? '<div style="max-width:720px">' + stackHtml(it.q, it.redo.image, it.redo.mark) + '</div>'
        : '<p>你上次的答案：' + answerHtml(it.q.type, it.redo.answer) + '</p>') +
      '<div class="note">' + (it.redo.note ? '老師的話：' + tex(it.redo.note) : '老師用紅筆圈出要注意的地方，看清楚再重寫。') + '</div>' +
      '</div><div class="feedback"><span class="msg"></span><button class="btn primary big" id="ok">我知道了，重寫</button></div>';
    bindQuit();
    $('#ok').onclick = function () { it.redoSeen = true; show(); };
  }
  async function finish() {
    app.innerHTML = '<div class="card pick" style="text-align:center"><h1>' + (ss.mode === 'quiz' ? '交卷中…' : '練習完成') + '</h1><p class="muted" id="fmsg">儲存中，請稍等</p></div>';
    await queueIdle();
    if (ss.mode === 'quiz') {
      try { await enqueue('submitQuiz', { name: S.name, unitId: ss.unit.id, sessionId: ss.sessionId, qids: ss.items.map(function (x) { return x.q.id; }) }); }
      catch (e) { errBox(e); }
      await queueIdle();
    }
    app.innerHTML = '<div class="card pick" style="text-align:center">' +
      (ss.mode === 'quiz' ? '<h1>交卷完成</h1><p style="font-size:22px">老師批改後，就能在課程頁看到分數。</p>'
        : '<h1>練習完成</h1><p style="font-size:22px">這一輪第一次就答對 <span class="score">' + right + '</span> / ' + ss.items.length + ' 題</p>') +
      '<button class="btn primary big" id="back">回到課程</button></div>';
    $('#back').onclick = viewStudentHome;
  }
  show();
}

/* ---------- 題目元件 ---------- */
function imgTop(q) { return q.image && q.image.src && q.image.mode !== 'bg' ? '<img class="qimg" src="' + esc(q.image.src) + '" alt="">' : ''; }
function mountQuestion(el, q, o) {
  el.innerHTML = '<div class="qtype">' + TYPE_NAME[q.type] + '題</div><div class="prompt">' + tex(q.prompt) + '</div>' + imgTop(q) + '<div id="qbody"></div>';
  var body = $('#qbody', el);
  if (q.type === 'drag') return DragQ(body, q, o);
  if (q.type === 'mc') return McQ(body, q, o);
  return HandQ(body, q, o);
}

function DragQ(el, q, o) {
  var blanks = M.blanksOf(q.steps);
  var n = 0;
  el.innerHTML = '<div class="steps">' + q.steps.map(function (s, k) {
    var h = '<div class="step"><span class="n">' + (k + 1) + '</span><span class="math">' + stepHtml(s, n) + '</span></div>';
    n += M.parseStep(s).filter(function (p) { return p.t === 'slot'; }).length;
    return h;
  }).join('') + '</div><div class="muted small" style="margin-bottom:8px">把下面的積木拖到空格，或先點積木、再點空格。點已放好的積木可以拿回來。</div><div class="pool" id="pool"></div>';
  var vals = shuffle(blanks.concat(q.extras || []), hashStr(q.id));
  var pool = $('#pool', el);
  var blocks = vals.map(function (v, k) {
    var b = document.createElement('span');
    b.className = 'blk'; b.dataset.k = k; b.innerHTML = V(v);
    pool.appendChild(b);
    return { v: v, el: b, slot: null };
  });
  var slots = $$('.slot', el).map(function (s, k) { return { el: s, ans: blanks[k], block: null }; });
  var picked = null, locked = false;
  function refresh() {
    slots.forEach(function (s) {
      s.el.classList.toggle('filled', !!s.block);
      s.el.classList.toggle('ready', !!picked && !s.block);
      s.el.innerHTML = s.block ? V(s.block.v) : '';
    });
    blocks.forEach(function (b) { b.el.classList.toggle('used', !!b.slot); b.el.classList.toggle('picked', b === picked); });
    o.onReady();
  }
  function place(s, b) {
    if (b.slot) b.slot.block = null;
    if (s.block) s.block.slot = null;
    s.block = b; b.slot = s; picked = null;
    s.el.classList.remove('wrong');
    refresh();
  }
  slots.forEach(function (s) {
    s.el.addEventListener('click', function () {
      if (locked) return;
      if (picked) place(s, picked);
      else if (s.block) { s.block.slot = null; s.block = null; s.el.classList.remove('wrong'); refresh(); }
    });
  });
  blocks.forEach(function (b) {
    b.el.addEventListener('pointerdown', function (e) {
      if (locked) return;
      e.preventDefault();
      var sx = e.clientX, sy = e.clientY, ghost = null, over = null;
      function mv(ev) {
        if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) {
          ghost = b.el.cloneNode(true); ghost.classList.add('ghost'); ghost.classList.remove('picked');
          document.body.appendChild(ghost);
        }
        if (!ghost) return;
        ghost.style.left = (ev.clientX - ghost.offsetWidth / 2) + 'px';
        ghost.style.top = (ev.clientY - ghost.offsetHeight / 2) + 'px';
        var t = document.elementFromPoint(ev.clientX, ev.clientY);
        var s = t && t.closest('.slot');
        if (over && over !== s) over.classList.remove('over');
        over = s; if (s) s.classList.add('over');
      }
      function up() {
        document.removeEventListener('pointermove', mv);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', up);
        if (ghost) {
          ghost.remove();
          if (over) { over.classList.remove('over'); var s = slots.filter(function (x) { return x.el === over; })[0]; if (s) place(s, b); }
        } else { picked = picked === b ? null : b; refresh(); }
      }
      document.addEventListener('pointermove', mv);
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', up);
    });
  });
  refresh();
  return {
    ready: function () { return slots.every(function (s) { return s.block; }); },
    hintText: function () { return '空格都放好後按「檢查」'; },
    result: function () {
      if (!this.ready()) return { error: '還有空格沒放積木' };
      var ok = slots.every(function (s) { return M.checkAnswer(s.block.v, s.ans); });
      return { correct: ok, answer: slots.map(function (s) { return s.block.v; }).join('｜') };
    },
    lock: function (v) { locked = v; },
    mark: function (ok) { slots.forEach(function (s) { var r = M.checkAnswer(s.block.v, s.ans); s.el.classList.toggle('wrong', !r); s.el.classList.toggle('right', r && ok); }); },
    retry: function () { slots.forEach(function (s) { if (s.el.classList.contains('wrong')) { s.block.slot = null; s.block = null; s.el.classList.remove('wrong'); } }); refresh(); },
    showAnswer: function () { slots.forEach(function (s) { s.el.innerHTML = V(s.ans); s.el.className = 'slot filled right' + (s.el.classList.contains('sup') ? ' sup' : ''); }); }
  };
}

function McQ(el, q, o) {
  var keys = ['A', 'B', 'C', 'D'], sel = -1, locked = false;
  el.innerHTML = '<div class="opts">' + q.options.map(function (t, k) { return '<button class="opt" data-k="' + k + '"><span class="k">' + keys[k] + '</span><span>' + tex(t) + '</span></button>'; }).join('') + '</div>';
  var btns = $$('.opt', el);
  btns.forEach(function (b) { b.onclick = function () { if (locked) return; sel = +b.dataset.k; btns.forEach(function (x) { x.classList.remove('wrong'); x.classList.toggle('sel', x === b); }); o.onReady(); }; });
  return {
    ready: function () { return sel >= 0; },
    hintText: function () { return '選一個答案後按「檢查」'; },
    result: function () { if (sel < 0) return { error: '請先選一個答案' }; return { correct: sel === q.answer, answer: q.options[sel] }; },
    lock: function (v) { locked = v; },
    mark: function (ok) { btns[sel].classList.add(ok ? 'right' : 'wrong'); },
    retry: function () { btns.forEach(function (x) { x.classList.remove('wrong', 'sel'); }); sel = -1; },
    showAnswer: function () { btns[q.answer].classList.add('right'); }
  };
}

function HandQ(el, q, o) {
  var keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '-', '0', 'BS'].concat(M.keysFor(q.answer), ['CL']);
  var bg = q.image && q.image.src && q.image.mode === 'bg' ? '<img class="bg" src="' + esc(q.image.src) + '" alt="">' : '';
  el.innerHTML = '<div class="handgrid"><div>' +
    (o.refHtml ? '<div class="row" style="align-items:flex-start;margin-bottom:10px"><div class="ref">' + o.refHtml + '</div><span class="muted small">左邊是老師批改過的，對照著重寫</span></div>' : '') +
    '<div class="padtools"><span class="muted" style="flex:1">在白色格子裡寫出計算過程</span><button class="btn sm" id="undo">復原</button><button class="btn sm" id="clr">清除</button></div>' +
    '<div class="padbox">' + bg + '<canvas></canvas></div></div>' +
    '<div class="ansbox"><b>最後答案</b><div class="ansdisp" id="ad"></div><div class="keys">' +
    keys.map(function (k) { return k === 'BS' ? '<button class="key fn" data-k="BS">刪除</button>' : k === 'CL' ? '<button class="key fn" data-k="CL">清空</button>' : '<button class="key" data-k="' + esc(k) + '">' + (k === '-' ? '−' : esc(k)) + '</button>'; }).join('') + '</div>' +
    (q.unordered || /,/.test(q.answer) ? '<p class="muted small">兩個答案中間要按「,」分開</p>' : '') + '</div></div>';
  var ans = '', locked = false;
  var pad = Pad($('canvas', el), { color: '#1b2420', width: 6, onChange: function () { o.onReady(); } });
  var ad = $('#ad', el);
  function draw() { ad.innerHTML = ans ? V(ans) : '<span class="muted" style="font-size:18px">用下面的按鍵輸入</span>'; ad.classList.remove('wrong', 'right'); o.onReady(); }
  $$('.key', el).forEach(function (b) {
    b.onclick = function () {
      if (locked) return;
      var k = b.dataset.k;
      if (k === 'BS') ans = ans.slice(0, -1); else if (k === 'CL') ans = ''; else if (ans.length < 30) ans += k;
      draw();
    };
  });
  $('#undo', el).onclick = function () { if (!locked) pad.undo(); };
  $('#clr', el).onclick = function () { if (!locked) pad.clear(); };
  draw();
  return {
    ready: function () { return !!ans && !pad.isEmpty(); },
    hintText: function () { return pad.isEmpty() ? '先寫出計算過程，再輸入最後答案' : (ans ? '寫好了就按「' + '送出' + '」' : '輸入最後答案'); },
    result: function () {
      if (pad.isEmpty()) return { error: '請先在格子裡寫出計算過程' };
      if (!ans) return { error: '請輸入最後答案' };
      return { correct: M.checkAnswer(ans, q.answer, q.unordered), answer: ans, image: pad.toDataURL() };
    },
    lock: function (v) { locked = v; pad.lock(v); },
    mark: function (ok) { ad.classList.add(ok ? 'right' : 'wrong'); },
    retry: function () { ans = ''; draw(); },
    showAnswer: function () { ad.innerHTML = V(String(q.answer).split('|')[0]); ad.classList.add('right'); }
  };
}

/* ---------- 畫布（學生手寫、老師紅筆共用） ---------- */
function Pad(canvas, opt) {
  var W = 1200, H = 900;
  canvas.width = W; canvas.height = H;
  var ctx = canvas.getContext('2d');
  var ops = [], cur = null, tool = 'pen', penSeen = false, locked = false, base = null, baseCleared = false;
  function pt(e) { var r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
  function style(op) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (op.k === 'erase') { ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = 46; ctx.strokeStyle = '#000'; }
    else { ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = op.c; ctx.lineWidth = op.w; }
  }
  function drawOp(op) {
    ctx.save(); style(op); ctx.beginPath();
    if (op.k === 'circle') ctx.arc(op.p[0][0], op.p[0][1], op.r, 0, Math.PI * 2);
    else { ctx.moveTo(op.p[0][0], op.p[0][1]); if (op.p.length === 1) ctx.lineTo(op.p[0][0] + 0.5, op.p[0][1] + 0.5); for (var i = 1; i < op.p.length; i++) ctx.lineTo(op.p[i][0], op.p[i][1]); }
    ctx.stroke(); ctx.restore();
  }
  function redraw() { ctx.clearRect(0, 0, W, H); if (base && !baseCleared) ctx.drawImage(base, 0, 0, W, H); ops.forEach(drawOp); }
  canvas.addEventListener('pointerdown', function (e) {
    if (locked) return;
    if (e.pointerType === 'pen') penSeen = true;
    if (penSeen && e.pointerType === 'touch') return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    var p = pt(e);
    cur = { k: tool, c: opt.color, w: opt.width, p: [p], r: 55 };
    ops.push(cur);
    if (tool === 'circle') redraw(); else drawOp(cur);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!cur) return;
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (!evs.length) evs = [e];
    if (cur.k === 'circle') { var p = pt(e); cur.r = Math.max(30, Math.hypot(p[0] - cur.p[0][0], p[1] - cur.p[0][1])); redraw(); return; }
    evs.forEach(function (ev) {
      var p = pt(ev), last = cur.p[cur.p.length - 1];
      cur.p.push(p);
      ctx.save(); style(cur); ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); ctx.restore();
    });
  });
  function end() { if (cur) { cur = null; opt.onChange && opt.onChange(); } }
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  return {
    setTool: function (t) { tool = t; },
    setBase: function (src) { if (!src) return; var im = new Image(); im.onload = function () { base = im; redraw(); }; im.src = src; },
    isEmpty: function () { return !ops.some(function (o) { return o.k !== 'erase'; }) && !(base && !baseCleared); },
    changed: function () { return ops.length > 0 || baseCleared; },
    undo: function () { if (ops.length) ops.pop(); else baseCleared = false; redraw(); opt.onChange && opt.onChange(); },
    clear: function () { ops = []; baseCleared = true; redraw(); opt.onChange && opt.onChange(); },
    lock: function (v) { locked = v; },
    toDataURL: function () { return canvas.toDataURL('image/png'); }
  };
}
function stackHtml(q, image, mark) {
  var bg = q && q.image && q.image.src && q.image.mode === 'bg' ? '<img class="bgimg" src="' + esc(q.image.src) + '">' : '';
  return '<div class="stack">' + bg + (image ? '<img src="' + esc(image) + '">' : '') + (mark ? '<img src="' + esc(mark) + '">' : '') + '</div>';
}

/* ================= 老師後台 ================= */
async function teacherStart() {
  app.innerHTML = '<div class="loading">載入全班資料中…</div>';
  try {
    var d = await api('tAll');
    if (!d.units.length && window.DEFAULT_BANK) {
      app.innerHTML = '<div class="loading">第一次使用，正在建立預設題庫（約 30 秒）…</div>';
      await api('tSeed', { grades: window.DEFAULT_GRADES, units: window.DEFAULT_BANK });
      d = await api('tAll');
      toast('已建立預設題庫');
    }
    setT(d);
    if (S.T.students.some(function (s) { return s.isNew; })) toast('有新的學生自己加入名單，請到「設定」查看');
    renderTeacher();
  } catch (e) {
    if (/密碼/.test(e.message)) { S.pw = ''; ssSet('mg_pw', null); }
    app.innerHTML = '<div class="card pick"><h2>無法進入後台</h2><p class="muted">' + esc(e.message) + '</p><button class="btn" id="back">回首頁</button></div>';
    $('#back').onclick = viewLanding;
  }
}
function setT(d) {
  d.loadedAt = nowTime();
  d.units.forEach(function (u) { u.questions = u.questions || []; });
  d.students.forEach(function (s) { if (!s.levels || !s.levels.length) s.levels = ALL_LV.slice(); });
  S.T = d;
}
async function reloadT(msg) {
  try { setT(await api('tAll')); renderTeacher(); if (msg) toast(msg); } catch (e) { errBox(e); }
}
function gradesAll() {
  var g = S.T.grades.slice();
  S.T.units.forEach(function (u) { if (g.indexOf(u.grade) < 0) g.push(u.grade); });
  return g;
}
function unitsIn(g) { return S.T.units.filter(function (u) { return u.grade === g; }).sort(function (a, b) { return a.order - b.order; }); }
function unitById(id) { return S.T.units.filter(function (u) { return u.id === id; })[0]; }
function qById(u, qid) { return u ? u.questions.filter(function (q) { return q.id === qid; })[0] : null; }
function studentTypes(name) { var s = S.T.students.filter(function (x) { return x.name === name; })[0]; return s ? s.types : ALL_TYPES; }
function studentLevels(name) { var s = S.T.students.filter(function (x) { return x.name === name; })[0]; return s && s.levels && s.levels.length ? s.levels : ALL_LV; }
function qLookup() {
  if (S.T._qmap) return S.T._qmap;
  var m = {}; S.T.units.forEach(function (u) { u.questions.forEach(function (q) { m[u.id + '|' + q.id] = q; }); });
  return (S.T._qmap = m);
}
// 升級建議：學生目前最高難度的最近 10 次作答（至少 8 次），正確率八成以上
function levelSuggest(name) {
  var lv = studentLevels(name), top = Math.max.apply(null, lv);
  if (top >= 3) return null;
  var qm = qLookup();
  var atts = S.T.attempts.filter(function (a) { var q = qm[a.unitId + '|' + a.qid]; return a.name === name && validAttempt(a) && q && levelOf(q) === top; })
    .sort(function (a, b) { return b.ts - a.ts; }).slice(0, 10);
  if (atts.length < 8) return null;
  var rate = atts.filter(effective).length / atts.length;
  return rate >= 0.8 ? { from: top, to: top + 1, rate: Math.round(rate * 100), n: atts.length } : null;
}
function levelRates(name, u) {
  var qm = qLookup();
  return ALL_LV.map(function (L) {
    var atts = S.T.attempts.filter(function (a) { var q = qm[a.unitId + '|' + a.qid]; return a.name === name && a.unitId === u.id && validAttempt(a) && q && levelOf(q) === L; });
    return atts.length ? Math.round(atts.filter(effective).length / atts.length * 100) + '%' : '—';
  });
}
function effective(a) { return a.verdict === 'ok' ? true : a.verdict === 'redo' ? false : a.correct; }
function sessionOf(id) { return S.T.sessions.filter(function (s) { return s.id === id; })[0]; }
function validAttempt(a) { return a.mode !== 'quiz' || !!sessionOf(a.sessionId); }
function stuUnit(name, u) {
  var types = studentTypes(name);
  var lvs = studentLevels(name);
  var qs = u.questions.filter(function (q) { return types.indexOf(q.type) >= 0 && lvs.indexOf(levelOf(q)) >= 0; });
  var atts = S.T.attempts.filter(function (a) { return a.name === name && a.unitId === u.id && validAttempt(a); });
  var ret = {}; atts.forEach(function (a) { if (a.verdict === 'redo' && !a.resolved) ret[a.qid] = 1; });
  var done = {}; atts.forEach(function (a) { if (effective(a) && !ret[a.qid]) done[a.qid] = 1; });
  var nDone = qs.filter(function (q) { return done[q.id]; }).length;
  var sess = S.T.sessions.filter(function (s) { return s.name === name && s.unitId === u.id; });
  var pub = sess.filter(function (s) { return s.status === 'graded'; });
  var pending = atts.filter(function (a) { return a.qtype === 'hand' && !a.verdict; }).length + sess.filter(function (s) { return s.status !== 'graded'; }).length;
  return {
    total: qs.length, done: nDone, pct: qs.length ? Math.round(nDone / qs.length * 100) : 0,
    best: pub.length ? Math.max.apply(null, pub.map(function (s) { return s.score; })) : null,
    quizCount: sess.length, pending: pending, returned: Object.keys(ret).length, any: atts.length > 0
  };
}

function renderTeacher() {
  S.T._qmap = null;
  var newCount = S.T.students.filter(function (s) { return s.isNew || levelSuggest(s.name); }).length;
  var tabs = [['courses', '課程'], ['data', '學習數據'], ['grade', '批改'], ['settings', '設定']];
  var pend = S.T.attempts.filter(function (a) { return a.qtype === 'hand' && !a.verdict && validAttempt(a); }).length + S.T.sessions.filter(function (s) { return s.status !== 'graded'; }).length;
  app.innerHTML = '<div class="topbar"><div class="in"><span class="brand">老師後台</span>' +
    tabs.map(function (t) { var b = t[0] === 'grade' ? pend : t[0] === 'settings' ? newCount : 0; return '<button class="tab' + (S.tab === t[0] ? ' on' : '') + '" data-tab="' + t[0] + '">' + t[1] + (b ? ' <span class="badge red">' + b + '</span>' : '') + '</button>'; }).join('') +
    '<span class="spacer"></span><span class="muted small">更新於 ' + S.T.loadedAt + '</span>' +
    '<button class="btn sm" id="reload">更新全班資料</button><button class="btn ghost sm" id="thome">首頁</button><button class="btn ghost sm" id="logout">登出</button></div></div>' +
    '<div class="wrap" id="page"></div>';
  $$('[data-tab]').forEach(function (b) { b.onclick = function () { S.tab = b.dataset.tab; S.editing = null; renderTeacher(); }; });
  $('#reload').onclick = async function () { await queueIdle(); reloadT('已更新'); };
  $('#thome').onclick = viewLanding;
  $('#logout').onclick = function () { S.pw = ''; ssSet('mg_pw', null); viewLanding(); };
  var page = $('#page');
  if (S.editing) return pageEditor(page);
  ({ courses: pageCourses, data: pageData, grade: pageGrade, settings: pageSettings })[S.tab](page);
}

/* ---------- 課程 ---------- */
function studentUrl() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
function qrSvg(text, cell) {
  if (!window.qrcode) return '<div class="muted small">QR Code 載入失敗</div>';
  var qr = qrcode(0, 'M'); qr.addData(text); qr.make();
  return qr.createSvgTag({ cellSize: cell || 4, margin: 2, scalable: true });
}
function typeCount(u) {
  var c = { drag: 0, mc: 0, hand: 0 };
  u.questions.forEach(function (q) { c[q.type]++; });
  return u.questions.length + ' 題（積木 ' + c.drag + '・選擇 ' + c.mc + '・手寫 ' + c.hand + '）';
}
var metaTimer = null, metaBuf = {};
function saveMeta(list) {
  list.forEach(function (m) { metaBuf[m.id] = Object.assign(metaBuf[m.id] || {}, m); });
  clearTimeout(metaTimer);
  metaTimer = setTimeout(function () {
    var send = Object.keys(metaBuf).map(function (k) { return Object.assign({ id: k }, metaBuf[k]); });
    metaBuf = {};
    api('tMeta', { list: send }).then(function () { toast('已儲存'); }).catch(errBox);
  }, 500);
}
function renumber(g) { var us = unitsIn(g); us.forEach(function (u, i) { u.order = i + 1; }); return us.map(function (u) { return { id: u.id, order: u.order, grade: u.grade }; }); }

function pageCourses(page) {
  var url = studentUrl();
  var missing = (window.DEFAULT_BANK || []).filter(function (d) { return !unitById(d.id); });
  var outdated = (window.DEFAULT_BANK || []).filter(function (d) {
    var u = unitById(d.id); if (!u || u.source !== 'default') return false;
    var have = {}; u.questions.forEach(function (q) { have[q.id] = q; });
    return d.questions.some(function (q) { return !have[q.id] && +q.id.slice(-2) > 15; }) || u.questions.some(function (q) { return !q.level; });
  });
  var html = '<div class="card urlbox" style="margin-bottom:28px"><div style="flex:1;min-width:0"><div class="muted">給學生的網址（所有課程都從這裡進入）</div><div class="u">' + esc(url) + '</div>' +
    '<div class="row"><button class="btn primary" id="copy">複製網址</button><button class="btn" id="bigqr">放大 QR Code</button></div></div>' +
    '<div class="qr">' + qrSvg(url, 4) + '</div></div>' +
    '<div class="page-h"><h1>課程與題庫</h1>' +
    (missing.length ? '<button class="btn" id="seed">補回預設單元（' + missing.length + '）</button>' : '') +
    (outdated.length ? '<button class="btn primary" id="upbank">更新預設題庫（' + outdated.length + ' 個單元）</button>' : '') +
    '<button class="btn" id="cimp">匯入題庫檔</button><button class="btn" id="cexp">匯出全部題庫</button>' +
    '<button class="btn" id="grades">管理年級</button><button class="btn primary" id="newu">＋ 新增單元</button></div>' +
    '<p class="muted">打勾「學生看得到」的單元才會出現在學生的選課頁。用 ↑ ↓ 調整順序，用選單換年級。</p>';
  var gs = gradesAll();
  gs.forEach(function (g) {
    var us = unitsIn(g);
    html += '<div class="grade-h"><h2>' + esc(g) + '</h2><span class="muted">' + us.length + ' 個單元，學生看得到 ' + us.filter(function (u) { return u.visible; }).length + ' 個</span><span class="spacer"></span>' +
      (us.length ? '<button class="btn ghost sm" data-all="' + esc(g) + '" data-v="1">全部上架</button><button class="btn ghost sm" data-all="' + esc(g) + '" data-v="0">全部下架</button>' : '') + '</div>';
    if (!us.length) html += '<p class="muted">這個年級還沒有單元。</p>';
    us.forEach(function (u, i) {
      var tag = u.source === 'default' ? (u.modified ? '預設題庫・已修改' : '預設題庫') : '自訂';
      html += '<div class="ucard t" style="margin-bottom:12px"><div class="arrows"><button class="btn sm" data-up="' + u.id + '"' + (i ? '' : ' disabled') + '>↑</button><button class="btn sm" data-dn="' + u.id + '"' + (i < us.length - 1 ? '' : ' disabled') + '>↓</button></div>' +
        '<div class="info"><div class="row"><span class="no">第 ' + (i + 1) + ' 課</span><b style="font-size:21px">' + esc(u.title) + '</b><span class="badge green">' + tag + '</span></div><div class="sub">' + typeCount(u) + '</div></div>' +
        '<label class="check"><input type="checkbox" data-vis="' + u.id + '"' + (u.visible ? ' checked' : '') + '>學生看得到</label>' +
        '<select class="input" style="width:120px;min-height:46px;font-size:17px" data-g="' + u.id + '">' + gs.map(function (x) { return '<option' + (x === u.grade ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>' +
        '<button class="btn sm" data-ed="' + u.id + '">編輯</button><button class="btn sm" data-cp="' + u.id + '">複製</button><button class="btn sm danger" data-del="' + u.id + '">刪除</button></div>';
    });
  });
  page.innerHTML = html;
  $('#copy').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast('已複製網址'); }, function () { prompt('請複製這個網址', url); }); };
  $('#bigqr').onclick = function () { modal('<div style="background:#fff;border-radius:16px;padding:20px">' + qrSvg(url, 10) + '</div><p style="text-align:center;font-size:22px;word-break:break-all">' + esc(url) + '</p>', { wide: false }); };
  $('#newu').onclick = function () { S.editing = { unit: { id: uid('c'), grade: gs[0] || '七上', title: '', visible: false, source: 'custom', modified: false, order: 999 }, questions: [], isNew: true }; renderTeacher(); };
  $('#grades').onclick = manageGrades;
  if ($('#upbank')) $('#upbank').onclick = async function () {
    var mod = outdated.filter(function (d) { return unitById(d.id).modified; }).length;
    if (!(await confirmBox('把 ' + outdated.length + ' 個預設單元更新到新版：每題加上難度，並補題到每個難度至少 10 題。' + (mod ? '其中 ' + mod + ' 個單元您改過，您改的題目會保留，只會補上新題目和難度。' : '') + '學生的作答紀錄不受影響。', '更新', '取消'))) return;
    var btn = this; btn.disabled = true;
    try {
      for (var i = 0; i < outdated.length; i++) {
        btn.textContent = '更新中 ' + (i + 1) + '/' + outdated.length + '…';
        var d = outdated[i], u = unitById(d.id), byId = {};
        d.questions.forEach(function (q) { byId[q.id] = q; });
        var qs;
        if (!u.modified) qs = clone(d.questions);
        else {
          var have = {};
          qs = u.questions.map(function (q) { have[q.id] = 1; q = clone(q); if (!q.level) { q.level = byId[q.id] ? byId[q.id].level : AutoGen.estimateLevel(q); if (byId[q.id] && !q.group) q.group = byId[q.id].group; } return q; });
          d.questions.forEach(function (q) { if (!have[q.id] && +q.id.slice(-2) > 15) qs.push(clone(q)); });
        }
        var meta = { id: u.id, grade: u.grade, title: u.title, order: u.order, visible: u.visible, source: 'default', modified: !!u.modified };
        await api('tSaveUnit', { unit: meta, questions: qs });
        u.questions = qs;
      }
      S.T._qmap = null; renderTeacher(); toast('預設題庫已更新');
    } catch (e) { errBox(e); btn.disabled = false; btn.textContent = '更新預設題庫'; }
  };
  $('#cexp').onclick = function () {
    var d = new Date();
    toast('準備檔案中…');
    exportJson('數學健身房題庫_' + d.getFullYear() + (d.getMonth() + 1 + '').padStart(2, '0') + (d.getDate() + '').padStart(2, '0'),
      gs.reduce(function (a, g) { return a.concat(unitsIn(g)); }, [])).catch(errBox);
  };
  $('#cimp').onclick = async function () {
    var f = await pickFile('.json,.xlsx,.xls,.csv'); if (!f) return;
    try {
      var r = await readQuestionFile(f);
      var units = r.units.filter(function (u) { return u.questions.length; });
      if (!units.length) return addOrReplace('匯入「' + f.name + '」', [], r.errs);
      if (!(await confirmBox('要新增 ' + units.length + ' 個單元（共 ' + units.reduce(function (a, u) { return a + u.questions.length; }, 0) + ' 題）嗎？' + (r.errs.length ? '（有 ' + r.errs.length + ' 列格式不對，已略過）' : '') + '新單元會先設為學生看不到。', '新增', '取消'))) return;
      toast('匯入中…');
      for (var i = 0; i < units.length; i++) {
        var u = units[i], g = gs.indexOf(u.grade) >= 0 ? u.grade : (gs[0] || '七上');
        var nu = { id: uid('c'), grade: g, title: u.title, visible: false, source: 'custom', modified: false, order: unitsIn(g).length + 1 };
        await ensureUploaded(u.questions);
        await api('tSaveUnit', { unit: nu, questions: u.questions });
        nu.questions = u.questions; S.T.units.push(nu);
      }
      renderTeacher(); toast('已匯入 ' + units.length + ' 個單元');
    } catch (e) { errBox(e); }
  };
  if ($('#seed')) $('#seed').onclick = async function () {
    this.disabled = true;
    try { await api('tSeed', { units: missing }); await reloadT('已補回 ' + missing.length + ' 個預設單元'); } catch (e) { errBox(e); }
  };
  $$('[data-all]').forEach(function (b) {
    b.onclick = function () { var v = b.dataset.v === '1'; var us = unitsIn(b.dataset.all); us.forEach(function (u) { u.visible = v; }); saveMeta(us.map(function (u) { return { id: u.id, visible: v }; })); renderTeacher(); };
  });
  $$('[data-vis]').forEach(function (c) { c.onchange = function () { var u = unitById(c.dataset.vis); u.visible = c.checked; saveMeta([{ id: u.id, visible: u.visible }]); renderTeacher(); }; });
  $$('[data-g]').forEach(function (s) {
    s.onchange = function () { var u = unitById(s.dataset.g), old = u.grade; u.grade = s.value; u.order = 9999; saveMeta(renumber(old).concat(renumber(u.grade))); renderTeacher(); };
  });
  function move(id, d) { var u = unitById(id), us = unitsIn(u.grade), k = us.indexOf(u), o = us[k + d]; if (!o) return; var t = u.order; u.order = o.order; o.order = t; saveMeta(renumber(u.grade)); renderTeacher(); }
  $$('[data-up]').forEach(function (b) { b.onclick = function () { move(b.dataset.up, -1); }; });
  $$('[data-dn]').forEach(function (b) { b.onclick = function () { move(b.dataset.dn, 1); }; });
  $$('[data-ed]').forEach(function (b) { b.onclick = function () { var u = unitById(b.dataset.ed); S.editing = { unit: clone(u), questions: clone(u.questions) }; delete S.editing.unit.questions; renderTeacher(); }; });
  $$('[data-cp]').forEach(function (b) {
    b.onclick = async function () {
      var u = unitById(b.dataset.cp), nu = { id: uid('c'), grade: u.grade, title: u.title + '（複本）', visible: false, source: 'custom', modified: false, order: unitsIn(u.grade).length + 1 };
      var qs = clone(u.questions).map(function (q) { q.id = uid('q'); return q; });
      b.disabled = true;
      try { await api('tSaveUnit', { unit: nu, questions: qs }); nu.questions = qs; S.T.units.push(nu); toast('已複製，複本先設為學生看不到'); renderTeacher(); } catch (e) { errBox(e); b.disabled = false; }
    };
  });
  $$('[data-del]').forEach(function (b) {
    b.onclick = async function () {
      var u = unitById(b.dataset.del);
      if (!(await confirmBox('確定刪除「' + u.title + '」？學生的作答紀錄會保留，但題目會刪掉。', '刪除', '取消'))) return;
      try { await api('tDeleteUnit', { unitId: u.id }); S.T.units = S.T.units.filter(function (x) { return x !== u; }); saveMeta(renumber(u.grade)); renderTeacher(); } catch (e) { errBox(e); }
    };
  });
}

function manageGrades() {
  var list = gradesAll().map(function (g) { return { old: g, name: g }; });
  var m = modal('<h2>管理年級</h2><p class="muted small">可以改名、調整順序、新增。還有單元的年級不能刪除。</p><div id="gl"></div>' +
    '<button class="btn sm" id="ga">＋ 新增年級</button><div class="row" style="margin-top:20px"><button class="btn" data-x>取消</button><span class="spacer"></span><button class="btn primary" id="gs">儲存</button></div>');
  function draw() {
    $('#gl', m.el).innerHTML = list.map(function (g, i) {
      var used = g.old && unitsIn(g.old).length;
      return '<div class="row" style="margin-bottom:8px"><input class="input" style="flex:1" data-i="' + i + '" value="' + esc(g.name) + '">' +
        '<button class="btn sm" data-u="' + i + '"' + (i ? '' : ' disabled') + '>↑</button><button class="btn sm" data-d="' + i + '"' + (i < list.length - 1 ? '' : ' disabled') + '>↓</button>' +
        '<button class="btn sm danger" data-r="' + i + '"' + (used ? ' disabled' : '') + '>刪除</button></div>';
    }).join('');
    $$('[data-i]', m.el).forEach(function (inp) { inp.oninput = function () { list[+inp.dataset.i].name = inp.value.trim(); }; });
    $$('[data-u]', m.el).forEach(function (b) { b.onclick = function () { var i = +b.dataset.u; list.splice(i - 1, 0, list.splice(i, 1)[0]); draw(); }; });
    $$('[data-d]', m.el).forEach(function (b) { b.onclick = function () { var i = +b.dataset.d; list.splice(i + 1, 0, list.splice(i, 1)[0]); draw(); }; });
    $$('[data-r]', m.el).forEach(function (b) { b.onclick = function () { list.splice(+b.dataset.r, 1); draw(); }; });
  }
  draw();
  $('#ga', m.el).onclick = function () { list.push({ old: '', name: '新年級' }); draw(); };
  $('[data-x]', m.el).onclick = m.close;
  $('#gs', m.el).onclick = async function () {
    var names = list.map(function (g) { return g.name; });
    if (names.some(function (n) { return !n; }) || new Set(names).size !== names.length) return toast('年級名稱不能空白或重複');
    var meta = [];
    list.forEach(function (g) { if (g.old && g.old !== g.name) unitsIn(g.old).forEach(function (u) { u.grade = g.name; meta.push({ id: u.id, grade: g.name }); }); });
    try { await api('tGrades', { grades: names }); if (meta.length) await api('tMeta', { list: meta }); S.T.grades = names; m.close(); renderTeacher(); toast('已儲存'); } catch (e) { errBox(e); }
  };
}


/* ---------- 題庫匯入匯出 ---------- */
var XL_HEAD = ['題型', '難度', '題目', '步驟或選項', '答案', '干擾積木', '提示', '不計順序', '類組'];
var TYPE_ZH = { drag: '積木', mc: '選擇', hand: '手寫' };
function loadScript(src) { return new Promise(function (res, rej) { var sc = document.createElement('script'); sc.src = src; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); }); }
function loadXLSX() {
  if (window.XLSX) return Promise.resolve();
  return loadScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js')
    .catch(function () { return loadScript('https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js'); })
    .catch(function () { throw new Error('Excel 工具載入失敗，請檢查網路'); });
}
function splitCell(v) { return String(v == null ? '' : v).split(/\r?\n|；/).map(function (x) { return x.trim(); }).filter(String); }
function qToRow(q) {
  var r = { '題型': TYPE_ZH[q.type], '難度': LV_NAME[levelOf(q)], '類組': q.group || '', '題目': q.prompt, '步驟或選項': '', '答案': '', '干擾積木': '', '提示': q.hint || '', '不計順序': '' };
  if (q.type === 'drag') { r['步驟或選項'] = q.steps.join('\n'); r['干擾積木'] = (q.extras || []).join('\n'); r['答案'] = '（寫在步驟的 {{ }} 裡）'; }
  if (q.type === 'mc') { r['步驟或選項'] = q.options.join('\n'); r['答案'] = 'ABCD'[q.answer]; }
  if (q.type === 'hand') { r['答案'] = q.answer; r['不計順序'] = q.unordered ? '是' : ''; }
  return r;
}
function rowsToQs(rows) {
  var qs = [], errs = [];
  rows.forEach(function (r, i) {
    var line = '第 ' + (i + 2) + ' 列';
    var t = String(r['題型'] || '').trim(), prompt = String(r['題目'] || '').trim();
    if (!t && !prompt) return;
    var type = { '積木': 'drag', '選擇': 'mc', '手寫': 'hand', drag: 'drag', mc: 'mc', hand: 'hand' }[t];
    if (!type) return errs.push(line + '：題型要填「積木」「選擇」或「手寫」');
    if (!prompt) return errs.push(line + '：題目是空的');
    var q = { id: uid('q'), type: type, prompt: prompt, hint: String(r['提示'] || '').trim(), image: null, group: String(r['類組'] || '').trim() };
    var lvTxt = String(r['難度'] || '').trim(), lv = { '基礎': 1, '標準': 2, '挑戰': 3, '1': 1, '2': 2, '3': 3 }[lvTxt];
    var body = splitCell(r['步驟或選項']), ans = String(r['答案'] == null ? '' : r['答案']).trim();
    if (type === 'drag') {
      q.steps = body; q.extras = splitCell(r['干擾積木']);
      if (!M.blanksOf(q.steps).length) return errs.push(line + '：積木題的步驟裡至少要有一個 {{答案}}');
    } else if (type === 'mc') {
      if (body.length !== 4) return errs.push(line + '：選擇題要剛好 4 個選項（一行一個，或用「；」分開）');
      q.options = body;
      var k = 'ABCD'.indexOf(ans.toUpperCase());
      if (k < 0 && /^[1-4]$/.test(ans)) k = +ans - 1;
      if (k < 0) k = body.indexOf(ans);
      if (k < 0) return errs.push(line + '：選擇題的答案請填 A、B、C 或 D');
      q.answer = k;
    } else {
      if (!ans) return errs.push(line + '：手寫題要填答案');
      q.answer = ans; q.unordered = /是|y|v|1|true|ｖ/i.test(String(r['不計順序'] || ''));
    }
    q.level = lv || AutoGen.estimateLevel(q);
    if (!q.group) delete q.group;
    qs.push(q);
  });
  return { qs: qs, errs: errs };
}
function downloadBlob(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
function safeName(s) { return String(s || '題目').replace(/[\\/:*?"<>|]/g, '_'); }
async function exportExcel(title, qs) {
  await loadXLSX();
  var ws = XLSX.utils.json_to_sheet(qs.map(qToRow), { header: XL_HEAD });
  ws['!cols'] = [{ wch: 6 }, { wch: 6 }, { wch: 40 }, { wch: 46 }, { wch: 16 }, { wch: 16 }, { wch: 30 }, { wch: 8 }, { wch: 10 }];
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '題目');
  XLSX.utils.book_append_sheet(wb, helpSheet(), '說明');
  XLSX.writeFile(wb, safeName(title) + '.xlsx');
}
function helpSheet() {
  var rows = [['數學健身房 出題範本說明'], [''],
    ['欄位', '怎麼填'],
    ['題型', '填「積木」「選擇」或「手寫」'],
    ['難度', '填「基礎」「標準」或「挑戰」。不填的話，系統會依題目自動判斷。'],
    ['題目', '數學式放在兩個 $ 中間，例如：解 $3x+5=11$'],
    ['步驟或選項', '積木題：一行一個步驟（儲存格內換行按 Alt+Enter），或用全形「；」分開。整行都當數學式，{{6}} 代表一個空格、正確答案是 6，{{^2}} 是次方位置的空格。選擇題：4 個選項，一行一個。'],
    ['答案', '選擇題填 A／B／C／D。手寫題填最後答案：分數 3/4、根號 2√3、次方 x^2、圓周率 6π、兩個答案用逗號 2,5、可接受的不同寫法用 | 隔開。積木題不用填。'],
    ['干擾積木', '積木題才需要：錯誤的積木，一行一個。'],
    ['提示', '練習答錯時學生可以看的提示，可以不填。'],
    ['不計順序', '手寫題有兩個以上答案、順序不重要時填「是」。'],
    ['類組', '可以不填。同一種風格、只是數字不同的題目填一樣的文字（例如 A1），學生練習時會排在一起。'],
    [''], ['常用數學寫法', ''],
    ['分數', '\\frac{1}{2}'], ['次方', 'x^{2}'], ['根號', '\\sqrt{2}'], ['乘、除', '\\times　\\div'], ['正負、圓周率', '\\pm　\\pi'], ['大於等於、小於等於', '\\geq　\\leq'], ['數學式中的中文', '\\text{兩式相加}'],
    [''], ['圖片', '圖片請匯入後在網站的編輯頁上傳。']];
  var ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = [{ wch: 18 }, { wch: 100 }];
  return ws;
}
function sampleQs() {
  return [
    { type: 'drag', level: 2, group: 'A1', prompt: '解 $3x+5=11$', steps: ['3x+5=11', '3x = {{6}}', 'x = {{2}}'], extras: ['16', '3'], hint: '先把 5 移到右邊' },
    { type: 'drag', prompt: '計算 $2^3\\times2^4$', steps: ['2^3\\times2^4', '= 2{{^7}}', '= {{128}}'], extras: ['12', '64'], hint: '同底數相乘，指數相加' },
    { type: 'mc', prompt: '計算 $(-3)\\times4$', options: ['$-12$', '$12$', '$-7$', '$1$'], answer: 0, hint: '異號相乘得負' },
    { type: 'hand', prompt: '計算 $\\frac{1}{2}+\\frac{1}{3}$', answer: '5/6', unordered: false, hint: '先通分' },
    { type: 'hand', prompt: '解 $x^2-5x+6=0$（兩個答案用逗號分開）', answer: '2,3', unordered: true, hint: '' }
  ];
}
async function readQuestionFile(file) {
  var name = file.name.toLowerCase();
  if (/\.json$/.test(name)) {
    var data = JSON.parse(await file.text());
    var units = data.units || (data.questions ? [data] : []);
    if (!units.length) throw new Error('這不是數學健身房的題庫檔');
    return { units: units.map(function (u) { return { title: u.title || '匯入的單元', grade: u.grade || '', questions: (u.questions || []).map(function (q) { q = clone(q); q.id = uid('q'); return q; }) }; }), errs: [] };
  }
  await loadXLSX();
  var wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  var sheet = wb.Sheets['題目'] || wb.Sheets[wb.SheetNames[0]];
  var r = rowsToQs(XLSX.utils.sheet_to_json(sheet, { defval: '' }));
  return { units: [{ title: file.name.replace(/\.[^.]+$/, ''), grade: '', questions: r.qs }], errs: r.errs };
}
async function unitsForJson(units) {
  var ids = [];
  units.forEach(function (u) { u.questions.forEach(function (q) { if (q.image && q.image.ref && !q.image.src) ids.push(q.image.ref.slice(6)); }); });
  await loadImages(ids);
  return units.map(function (u) {
    return { title: u.title, grade: u.grade, questions: u.questions.map(function (q) { q = clone(q); if (q.image) { q.image.src = qImageSrc(q); delete q.image.ref; } return q; }) };
  });
}
function exportJson(name, units) {
  return unitsForJson(units).then(function (us) {
    downloadBlob(new Blob([JSON.stringify({ format: 'math-gym', version: 1, units: us }, null, 1)], { type: 'application/json' }), safeName(name) + '.json');
  });
}
async function ensureUploaded(qs) {
  for (var i = 0; i < qs.length; i++) {
    var im = qs[i].image;
    if (im && im.src && !im.ref && /^data:image\/(png|jpe?g|webp|gif)/.test(im.src)) {
      var id = await api('tUpload', { dataUrl: im.src });
      S.imgCache[id] = im.src; im.ref = 'drive:' + id;
    }
  }
}
function pickFile(accept) {
  return new Promise(function (res) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept;
    inp.onchange = function () { res(inp.files[0] || null); };
    inp.click();
  });
}
function countTypes(qs) { var c = { drag: 0, mc: 0, hand: 0 }; qs.forEach(function (q) { c[q.type]++; }); return '積木 ' + c.drag + '・選擇 ' + c.mc + '・手寫 ' + c.hand; }
function addOrReplace(title, qs, errs) {
  return new Promise(function (res) {
    var m = modal('<h2>' + esc(title) + '</h2><p>讀到 <b>' + qs.length + '</b> 題（' + countTypes(qs) + '）。</p>' +
      (errs && errs.length ? '<div class="note small">有 ' + errs.length + ' 列沒有匯入：<br>' + errs.slice(0, 12).map(esc).join('<br>') + (errs.length > 12 ? '<br>…' : '') + '</div>' : '') +
      '<div class="row" style="margin-top:18px"><button class="btn" data-a="cancel">取消</button><span class="spacer"></span>' +
      (qs.length ? '<button class="btn" data-a="replace">取代全部題目</button><button class="btn primary" data-a="add">加在後面</button>' : '') + '</div>', { dismiss: false });
    m.el.addEventListener('click', function (e) { var b = e.target.closest('[data-a]'); if (!b) return; m.close(); res(b.dataset.a); });
  });
}
function autoGenModal(cb, unitId) {
  var T = window.AutoGen ? AutoGen.templates : [];
  var def = T.some(function (t) { return t.id === unitId; }) ? unitId : (T[0] || {}).id;
  var m = modal('<h2>自動出題</h2><p class="muted small">選一個單元樣板和難度，系統會隨機出題，步驟、答案、干擾積木都一起做好，三種題型輪流出。同一個樣板出的題目風格相同、數字不同，學生練習時會排在一起。不滿意可以按「重新產生」。</p>' +
    '<label class="lbl">單元樣板</label><select class="input" id="ag-t">' + T.map(function (t) { return '<option value="' + t.id + '"' + (t.id === def ? ' selected' : '') + '>' + esc(t.grade + '　' + t.name) + '</option>'; }).join('') + '</select>' +
    '<label class="lbl">每個難度出幾題</label><div class="row">' + ALL_LV.map(function (L) { return '<label class="chip lv' + L + '">' + LV_NAME[L] + '<input class="input" style="width:90px;min-height:44px" type="number" min="0" max="20" value="' + (L === 1 ? 5 : 0) + '" id="ag-n' + L + '"></label>'; }).join('') + '</div>' +
    '<label class="lbl">預覽</label><div class="preview" id="ag-pv"></div>' +
    '<div class="row" style="margin-top:18px"><button class="btn" data-x>取消</button><button class="btn" id="ag-re">重新產生</button><span class="spacer"></span><button class="btn" id="ag-rep">取代全部題目</button><button class="btn primary" id="ag-add">加在後面</button></div>', { wide: true });
  var qs = [];
  function gen() {
    var t = $('#ag-t', m.el).value;
    qs = [];
    ALL_LV.forEach(function (L) {
      var n = Math.max(0, Math.min(20, +$('#ag-n' + L, m.el).value || 0));
      if (n) qs = qs.concat(AutoGen.generate(t, L, n, null, { group: t + '-a' + L + '-' + Date.now().toString(36) }));
    });
    $('#ag-pv', m.el).innerHTML = '共 ' + qs.length + ' 題' + ALL_LV.map(function (L) {
      var one = qs.filter(function (q) { return q.level === L; })[0];
      return one ? '<div style="margin:8px 0"><span class="badge gray">' + LV_NAME[L] + '・' + TYPE_NAME[one.type] + '</span> ' + tex(one.prompt) + '　<span class="muted small">答案：</span>' + correctHtml(one) + '</div>' : '';
    }).join('');
  }
  $$('#ag-t, [id^="ag-n"]', m.el).forEach(function (el) { el.onchange = gen; });
  $('#ag-re', m.el).onclick = gen;
  $('[data-x]', m.el).onclick = m.close;
  var tp = function () { var id = $('#ag-t', m.el).value; return T.filter(function (x) { return x.id === id; })[0]; };
  $('#ag-add', m.el).onclick = function () { if (!qs.length) return toast('請至少出 1 題'); m.close(); cb(qs, 'add', tp()); };
  $('#ag-rep', m.el).onclick = function () { if (!qs.length) return toast('請至少出 1 題'); m.close(); cb(qs, 'replace', tp()); };
  gen();
}

/* ---------- 題目編輯 ---------- */
var TB_PROMPT = [['分數', '$\\frac{1}{2}$'], ['次方', '$x^{2}$'], ['根號', '$\\sqrt{2}$'], ['×', '$\\times$'], ['÷', '$\\div$'], ['±', '$\\pm$'], ['π', '$\\pi$'], ['≥', '$\\geq$'], ['≤', '$\\leq$'], ['數學式', '$  $']];
var TB_STEP = [['空格', '{{答案}}'], ['次方空格', '{{^答案}}'], ['分數', '\\frac{1}{2}'], ['次方', '^{2}'], ['根號', '\\sqrt{2}'], ['×', '\\times '], ['÷', '\\div '], ['±', '\\pm '], ['π', '\\pi '], ['文字', '\\text{文字}']];
function toolbar(items, target) { return '<div class="toolbar" data-for="' + target + '">' + items.map(function (t, i) { return '<button type="button" data-ins="' + i + '">' + esc(t[0]) + '</button>'; }).join('') + '</div>'; }
function insertAt(ta, s) {
  var a = ta.selectionStart, b = ta.selectionEnd;
  ta.value = ta.value.slice(0, a) + s + ta.value.slice(b);
  ta.focus(); ta.selectionStart = ta.selectionEnd = a + s.length;
  ta.dispatchEvent(new Event('input'));
}
function blankQ(type) {
  var q = { id: uid('q'), type: type, prompt: '', hint: '', image: null, level: 0 };
  if (type === 'drag') { q.steps = ['', '']; q.extras = []; }
  if (type === 'mc') { q.options = ['', '', '', '']; q.answer = 0; }
  if (type === 'hand') { q.answer = ''; q.unordered = false; }
  return q;
}
function compressImage(file) {
  return new Promise(function (res, rej) {
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onload = function () {
        var max = 1200, w = im.width, h = im.height, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = function () { rej(new Error('讀不到這張圖片')); };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
async function loadImages(ids) {
  ids = ids.filter(function (id) { return id && !(id in S.imgCache); });
  for (var i = 0; i < ids.length; i += 20) {
    var part = ids.slice(i, i + 20);
    part.forEach(function (id) { S.imgCache[id] = null; });
    try { Object.assign(S.imgCache, await api('tImages', { ids: part })); } catch (e) { part.forEach(function (id) { delete S.imgCache[id]; }); throw e; }
  }
}
function qImageSrc(q) {
  if (!q || !q.image) return '';
  if (q.image.src) return q.image.src;
  if (q.image.ref) return S.imgCache[q.image.ref.slice(6)] || '';
  return '';
}

function pageEditor(page) {
  var E = S.editing;
  var refs = E.questions.filter(function (q) { return q.image && q.image.ref && !q.image.src; }).map(function (q) { return q.image.ref.slice(6); });
  if (refs.some(function (id) { return !(id in S.imgCache); })) {
    page.innerHTML = '<div class="loading">載入題目圖片中…</div>';
    loadImages(refs).then(function () { E.questions.forEach(function (q) { if (q.image && q.image.ref && !q.image.src) q.image.src = S.imgCache[q.image.ref.slice(6)] || ''; }); pageEditor(page); }, errBox);
    return;
  }
  var isDefault = E.unit.source === 'default';
  var html = '<div class="page-h"><button class="btn" id="ecancel">← 返回</button><h1>' + (E.isNew ? '新增單元' : '編輯單元') + '</h1>' +
    (isDefault && E.unit.modified ? '<button class="btn" id="erestore">還原成預設題目</button>' : '') +
    '<button class="btn primary" id="esave">儲存</button></div>' +
    '<div class="card"><div class="grid2"><div><label class="lbl" style="margin-top:0">單元名稱</label><input class="input" id="etitle" value="' + esc(E.unit.title) + '"></div>' +
    '<div><label class="lbl" style="margin-top:0">年級</label><select class="input" id="egrade">' + gradesAll().map(function (g) { return '<option' + (g === E.unit.grade ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') + '</select></div></div>' +
    '<p class="muted small" style="margin-bottom:0">寫法說明：題目裡的數學式放在兩個 $ 中間，例如 $\\frac{1}{2}$。按工具列的按鈕可以直接插入。積木題每一行是一個步驟，{{6}} 代表一個空格、正確答案是 6。分數答案寫成 3/4，根號寫成 2√3，次方寫成 x^2。</p></div>' +
    '<div class="row" style="margin-top:16px"><button class="btn primary" id="eauto">自動出題</button><button class="btn" id="eimp">從檔案匯入</button><button class="btn" id="etpl">下載 Excel 範本</button><button class="btn" id="exls">匯出 Excel</button><button class="btn" id="ejson">匯出 JSON</button></div>' +
    '<p class="muted small">Excel 範本：一列一題，用 Excel 或 Google 試算表編輯後匯入。也可以把講義或考卷拍照傳給 Claude，請它轉成這個範本的格式。</p>' +
    '<h2 style="margin:26px 0 12px">題目（' + E.questions.length + ' 題：' + ALL_LV.map(function (L) { return LV_NAME[L] + ' ' + E.questions.filter(function (q) { return (q.level || AutoGen.estimateLevel(q)) === L; }).length; }).join('、') + '）</h2>' +
    '<div class="row" style="margin-bottom:12px"><button class="btn sm" id="esort">依難度重新排序</button><span class="muted small">學生做題時一定是由易到難，這個按鈕只是讓編輯頁好看好找。</span></div><div id="qlist"></div>' +
    '<div class="row" style="margin-top:10px"><button class="btn" data-add="drag">＋ 積木題</button><button class="btn" data-add="mc">＋ 選擇題</button><button class="btn" data-add="hand">＋ 手寫題</button></div>';
  page.innerHTML = html;
  var list = $('#qlist');
  function qHtml(q, i) {
    var est = AutoGen.estimateLevel(q);
    var h = '<div class="qedit" data-qi="' + i + '"><div class="head"><b style="font-size:20px">第 ' + (i + 1) + ' 題</b><span class="badge green">' + TYPE_NAME[q.type] + '題</span>' +
      '<select class="input lvsel lv' + (q.level || est) + '" data-f="level"><option value="0"' + (!q.level ? ' selected' : '') + '>難度：自動（' + LV_NAME[est] + '）</option>' + ALL_LV.map(function (L) { return '<option value="' + L + '"' + (q.level === L ? ' selected' : '') + '>難度：' + LV_NAME[L] + '</option>'; }).join('') + '</select>' +
      '<span class="spacer"></span>' +
      '<button class="btn sm" data-m="-1"' + (i ? '' : ' disabled') + '>↑</button><button class="btn sm" data-m="1"' + (i < E.questions.length - 1 ? '' : ' disabled') + '>↓</button><button class="btn sm danger" data-rm>刪除</button></div>' +
      '<label class="lbl">題目</label>' + toolbar(TB_PROMPT, 'prompt') + '<textarea class="input" data-f="prompt" rows="2">' + esc(q.prompt) + '</textarea><div class="preview" data-pv="prompt"></div>';
    if (q.type === 'drag') {
      h += '<label class="lbl">步驟（一行一個步驟，整行都是數學式）</label>' + toolbar(TB_STEP, 'steps') + '<textarea class="input" data-f="steps" rows="4">' + esc(q.steps.join('\n')) + '</textarea><div class="preview" data-pv="steps"></div>' +
        '<label class="lbl">干擾積木（一行一個，會和正確答案混在一起）</label><textarea class="input" data-f="extras" rows="2">' + esc((q.extras || []).join('\n')) + '</textarea><div class="preview" data-pv="extras"></div>';
    } else if (q.type === 'mc') {
      h += '<label class="lbl">四個選項（點左邊圓圈設定正確答案）</label>' + toolbar(TB_PROMPT, 'opt') +
        q.options.map(function (o, k) { return '<div class="row" style="margin-bottom:8px"><label class="check"><input type="radio" name="ans' + q.id + '" data-ans="' + k + '"' + (q.answer === k ? ' checked' : '') + '>' + 'ABCD'[k] + '</label><input class="input" style="flex:1;min-height:48px;font-size:17px" data-opt="' + k + '" value="' + esc(o) + '"><span class="preview" style="margin:0;min-width:160px" data-pvo="' + k + '"></span></div>'; }).join('');
    } else {
      h += '<div class="grid2"><div><label class="lbl">最後答案（用學生按鍵的寫法）</label><input class="input" data-f="answer" value="' + esc(q.answer) + '"><div class="preview" data-pv="answer"></div></div>' +
        '<div><label class="lbl">說明</label><div class="muted small">分數 3/4、根號 2√3、次方 x^2、圓周率 6π、正負 2±√3。兩個答案用逗號：2,5。可以接受的不同寫法用 | 隔開：(x+1)(x+2)|(x+2)(x+1)</div>' +
        '<label class="check" style="margin-top:10px"><input type="checkbox" data-f="unordered"' + (q.unordered ? ' checked' : '') + '>多個答案不計順序</label></div></div>';
    }
    h += '<label class="lbl">提示（練習答錯時可以看）</label><input class="input" style="min-height:48px;font-size:17px" data-f="hint" value="' + esc(q.hint || '') + '">' +
      '<label class="lbl">圖片</label><div class="row">' +
      (q.image && (q.image.src || q.image.ref) ? '<img src="' + esc(qImageSrc(q)) + '" style="max-height:120px;background:#fff;border-radius:10px;padding:4px">' +
        '<select class="input" style="width:auto;min-height:46px;font-size:17px" data-f="imode"><option value="top"' + (q.image.mode !== 'bg' ? ' selected' : '') + '>放在題目上方</option>' + (q.type === 'hand' ? '<option value="bg"' + (q.image.mode === 'bg' ? ' selected' : '') + '>設為手寫背景</option>' : '') + '</select>' +
        '<button class="btn sm danger" data-imgrm>移除圖片</button>'
        : '<label class="btn sm">上傳圖片<input type="file" accept="image/*" data-up style="display:none"></label><span class="muted small">可以用手機拍照或截圖</span>') + '</div></div>';
    return h;
  }
  function drawList() {
    list.innerHTML = E.questions.map(qHtml).join('');
    $$('.qedit', list).forEach(function (box) { bindQ(box, E.questions[+box.dataset.qi]); });
  }
  function previews(box, q) {
    var pv = function (k, html) { var el = $('[data-pv="' + k + '"]', box); if (el) el.innerHTML = html; };
    pv('prompt', tex(q.prompt) || '<span class="muted">（預覽）</span>');
    if (q.type === 'drag') {
      var n = 0;
      pv('steps', q.steps.filter(String).map(function (s) { var h = stepHtml(s, n); n += 1; return '<div style="margin:6px 0">' + h + '</div>'; }).join('') +
        '<div class="muted small">空格答案：' + (M.blanksOf(q.steps).map(V).join('，') || '（還沒有空格）') + '</div>');
      $$('.slot', box).forEach(function (s) { s.style.minHeight = '40px'; s.style.minWidth = '50px'; });
      pv('extras', (q.extras || []).map(V).join('　'));
    }
    if (q.type === 'mc') q.options.forEach(function (o, k) { $('[data-pvo="' + k + '"]', box).innerHTML = tex(o); });
    if (q.type === 'hand') pv('answer', q.answer ? String(q.answer).split('|').map(V).join(' 或 ') : '');
  }
  function bindQ(box, q) {
    previews(box, q);
    var lastTa = null;
    $$('textarea,input.input', box).forEach(function (t) { t.addEventListener('focus', function () { lastTa = t; }); });
    $$('.toolbar', box).forEach(function (tb) {
      var items = tb.dataset.for === 'steps' ? TB_STEP : TB_PROMPT;
      $$('[data-ins]', tb).forEach(function (b) {
        b.onmousedown = function (e) { e.preventDefault(); };
        b.onclick = function () {
          var target = tb.dataset.for === 'opt' ? (lastTa && lastTa.dataset.opt !== undefined ? lastTa : $('[data-opt="0"]', box)) : $('[data-f="' + tb.dataset.for + '"]', box);
          insertAt(target, items[+b.dataset.ins][1]);
        };
      });
    });
    $$('[data-f]', box).forEach(function (inp) {
      var f = inp.dataset.f;
      var on = function () {
        if (f === 'steps') q.steps = inp.value.split('\n');
        else if (f === 'extras') q.extras = inp.value.split('\n').map(function (x) { return x.trim(); }).filter(String);
        else if (f === 'unordered') q.unordered = inp.checked;
        else if (f === 'imode') q.image.mode = inp.value;
        else if (f === 'level') { q.level = +inp.value || 0; inp.className = 'input lvsel lv' + (q.level || AutoGen.estimateLevel(q)); }
        else q[f] = inp.value;
        previews(box, q);
      };
      inp.addEventListener(inp.type === 'checkbox' || inp.tagName === 'SELECT' ? 'change' : 'input', on);
    });
    $$('[data-opt]', box).forEach(function (inp) { inp.oninput = function () { q.options[+inp.dataset.opt] = inp.value; previews(box, q); }; });
    $$('[data-ans]', box).forEach(function (r) { r.onchange = function () { q.answer = +r.dataset.ans; }; });
    $$('[data-m]', box).forEach(function (b) { b.onclick = function () { var i = E.questions.indexOf(q), j = i + (+b.dataset.m); E.questions.splice(j, 0, E.questions.splice(i, 1)[0]); drawList(); }; });
    $('[data-rm]', box).onclick = async function () { if (await confirmBox('刪除這一題？', '刪除', '取消')) { E.questions.splice(E.questions.indexOf(q), 1); drawList(); } };
    var rm = $('[data-imgrm]', box); if (rm) rm.onclick = function () { q.image = null; drawList(); };
    var up = $('[data-up]', box);
    if (up) up.onchange = async function () {
      var f = up.files[0]; if (!f) return;
      toast('上傳中…');
      try {
        var data = await compressImage(f);
        var id = await api('tUpload', { dataUrl: data });
        S.imgCache[id] = data;
        q.image = { ref: 'drive:' + id, src: data, mode: q.type === 'hand' ? 'bg' : 'top' };
        drawList(); toast('圖片已上傳');
      } catch (e) { errBox(e); }
    };
  }
  drawList();
  $$('[data-add]').forEach(function (b) { b.onclick = function () { E.questions.push(blankQ(b.dataset.add)); drawList(); var all = $$('.qedit'); all[all.length - 1].scrollIntoView({ behavior: 'smooth' }); }; });
  $('#etitle').oninput = function () { E.unit.title = this.value; };
  $('#esort').onclick = function () { E.questions.forEach(function (q) { if (!q.level) q.level = AutoGen.estimateLevel(q); }); E.questions = orderQs(E.questions); pageEditor(page); };
  function merge(qs, how) { E.questions = how === 'replace' ? qs : E.questions.concat(qs); pageEditor(page); toast('已加入 ' + qs.length + ' 題，記得按「儲存」'); }
  $('#eauto').onclick = function () { autoGenModal(function (qs, how, tp) { if (!E.unit.title.trim()) E.unit.title = tp.name; merge(qs, how); }, E.unit.id); };
  $('#eimp').onclick = async function () {
    var f = await pickFile('.xlsx,.xls,.csv,.json'); if (!f) return;
    try {
      var r = await readQuestionFile(f), qs = [].concat.apply([], r.units.map(function (u) { return u.questions; }));
      var how = await addOrReplace('匯入「' + f.name + '」', qs, r.errs);
      if (how === 'add' || how === 'replace') merge(qs, how);
    } catch (e) { errBox(e); }
  };
  $('#etpl').onclick = function () { exportExcel('數學健身房出題範本', sampleQs()).catch(errBox); };
  $('#exls').onclick = function () { exportExcel(E.unit.title || '單元', E.questions).catch(errBox); };
  $('#ejson').onclick = function () { exportJson(E.unit.title || '單元', [{ title: E.unit.title, grade: E.unit.grade, questions: E.questions }]).catch(errBox); };
  $('#egrade').onchange = function () { E.unit.grade = this.value; };
  $('#ecancel').onclick = async function () { if (await confirmBox('離開編輯？沒有儲存的修改會不見。', '離開', '繼續編輯')) { S.editing = null; renderTeacher(); } };
  if ($('#erestore')) $('#erestore').onclick = async function () {
    var d = (window.DEFAULT_BANK || []).filter(function (x) { return x.id === E.unit.id; })[0];
    if (!d) return toast('找不到原本的預設題目');
    if (!(await confirmBox('把這個單元的題目換回原本的預設題目？', '還原', '取消'))) return;
    E.questions = clone(d.questions); E.unit.modified = false; E.restored = true; pageEditor(page);
  };
  $('#esave').onclick = async function () {
    var u = E.unit;
    if (!u.title.trim()) return toast('請輸入單元名稱');
    for (var i = 0; i < E.questions.length; i++) {
      var q = E.questions[i], no = '第 ' + (i + 1) + ' 題：';
      if (!q.prompt.trim()) return toast(no + '題目是空的');
      if (q.type === 'drag') { q.steps = q.steps.map(function (s) { return s.trim(); }).filter(String); if (!M.blanksOf(q.steps).length) return toast(no + '步驟裡至少要有一個 {{答案}} 空格'); }
      if (q.type === 'mc' && q.options.some(function (o) { return !String(o).trim(); })) return toast(no + '四個選項都要填');
      if (q.type === 'hand' && !String(q.answer).trim()) return toast(no + '請填最後答案');
      if (!q.level) q.level = AutoGen.estimateLevel(q);
    }
    var old = unitById(u.id);
    if (u.source === 'default' && !E.restored) u.modified = true;
    if (E.restored && old && JSON.stringify(E.questions) !== JSON.stringify((window.DEFAULT_BANK.filter(function (x) { return x.id === u.id; })[0] || {}).questions)) u.modified = true;
    if (old && old.grade !== u.grade) u.order = unitsIn(u.grade).length + 1;
    if (!old) u.order = unitsIn(u.grade).length + 1;
    this.disabled = true; this.textContent = '儲存中…';
    try {
      await ensureUploaded(E.questions);
      await api('tSaveUnit', { unit: u, questions: E.questions });
      var nu = clone(u); nu.questions = E.questions.map(function (q) { var c = clone(q); return c; });
      if (old) S.T.units[S.T.units.indexOf(old)] = nu; else S.T.units.push(nu);
      S.editing = null; renderTeacher(); toast(E.isNew ? '已新增，記得勾「學生看得到」' : '已儲存');
    } catch (e) { errBox(e); this.disabled = false; this.textContent = '儲存'; }
  };
}

/* ---------- 學習數據 ---------- */
function pageData(page) {
  var units = gradesAll().reduce(function (a, g) { return a.concat(unitsIn(g)); }, []);
  if (!units.length) { page.innerHTML = '<p class="muted">還沒有單元。</p>'; return; }
  if (!unitById(S.dataUnit)) {
    var withA = units.filter(function (u) { return S.T.attempts.some(function (a) { return a.unitId === u.id; }); });
    S.dataUnit = (withA[0] || units[0]).id;
  }
  var u = unitById(S.dataUnit);
  var studs = S.T.students;
  var rows = studs.map(function (s) { return { s: s, r: stuUnit(s.name, u) }; });
  var active = rows.filter(function (x) { return x.r.any; });
  var avgP = active.length ? Math.round(active.reduce(function (a, x) { return a + x.r.pct; }, 0) / active.length) : 0;
  var bests = rows.filter(function (x) { return x.r.best !== null; });
  var avgB = bests.length ? Math.round(bests.reduce(function (a, x) { return a + x.r.best; }, 0) / bests.length) : '—';
  var pend = rows.reduce(function (a, x) { return a + x.r.pending; }, 0);
  var html = '<div class="page-h"><h1>學習數據</h1><select class="input" style="width:auto;min-width:320px" id="du">' +
    gradesAll().map(function (g) { return unitsIn(g).map(function (x) { return '<option value="' + x.id + '"' + (x.id === u.id ? ' selected' : '') + '>' + esc(g + '　' + x.title) + '</option>'; }).join(''); }).join('') +
    '</select><button class="btn" id="dl">下載成績總表</button></div>' +
    '<div class="stats"><div class="stat"><div class="muted">作答學生</div><div class="v">' + active.length + ' <small>/ ' + studs.length + '</small></div></div>' +
    '<div class="stat"><div class="muted">平均練習進度</div><div class="v">' + avgP + '%</div></div>' +
    '<div class="stat"><div class="muted">小考平均（最高分）</div><div class="v">' + avgB + '</div></div>' +
    '<div class="stat"><div class="muted">待批改</div><div class="v">' + pend + '</div></div></div>' +
    '<div class="card"><table class="tbl"><tr><th>姓名</th><th>練習進度</th><th class="num">小考最高分</th><th class="num">考過</th><th class="num">待批改</th><th>各級正確率<br><span class="small">基礎／標準／挑戰</span></th><th>狀態</th><th></th></tr>' +
    rows.map(function (x) {
      var r = x.r, st = !r.any ? ['warn', '未開始'] : r.returned ? ['red', '待重寫'] : r.pct >= 100 ? ['green', '完成'] : ['gray', '練習中'];
      return '<tr><td><b>' + esc(x.s.name) + '</b></td><td><div class="row" style="flex-wrap:nowrap"><div class="bar" style="width:180px"><i style="width:' + r.pct + '%"></i></div>' + r.pct + '%</div></td>' +
        '<td class="num">' + (r.best === null ? '—' : r.best) + '</td><td class="num">' + r.quizCount + '</td><td class="num">' + r.pending + '</td>' +
        '<td class="small">' + levelRates(x.s.name, u).join('／') + (levelSuggest(x.s.name) ? '<br><span class="badge warn">建議加上「' + LV_NAME[levelSuggest(x.s.name).to] + '」</span>' : '') + '</td>' +
        '<td><span class="badge ' + st[0] + '">' + st[1] + '</span></td><td>' + (r.any ? '<button class="btn sm" data-see="' + esc(x.s.name) + '">看作答</button>' : '') + '</td></tr>';
    }).join('') + '</table></div>';
  // 答錯最多的題
  var stat = {};
  S.T.attempts.filter(function (a) { return a.unitId === u.id && validAttempt(a); }).forEach(function (a) {
    var s = stat[a.qid] = stat[a.qid] || { n: 0, w: 0, ans: {} };
    s.n++;
    if (!effective(a)) { s.w++; s.ans[a.answer] = (s.ans[a.answer] || 0) + 1; }
  });
  var top = Object.keys(stat).map(function (k) { return { qid: k, s: stat[k] }; }).filter(function (x) { return x.s.w > 0 && qById(u, x.qid); })
    .sort(function (a, b) { return b.s.w / b.s.n - a.s.w / a.s.n || b.s.n - a.s.n; }).slice(0, 5);
  html += '<h2 style="margin:30px 0 12px">答錯最多的題</h2><div class="card wrong-list">' + (top.length ? top.map(function (x) {
    var q = qById(u, x.qid), rate = Math.round(x.s.w / x.s.n * 100);
    var common = Object.keys(x.s.ans).sort(function (a, b) { return x.s.ans[b] - x.s.ans[a]; })[0];
    return '<div class="item"><div><div class="score" style="color:var(--danger)">' + rate + '%</div><div class="muted small">' + x.s.w + '/' + x.s.n + ' 次錯</div></div>' +
      '<div><span class="badge gray">' + LV_NAME[levelOf(q)] + '・' + TYPE_NAME[q.type] + '</span> ' + tex(q.prompt) + '<div class="muted small" style="margin-top:6px">正解：' + correctHtml(q) + '</div></div>' +
      '<div><div class="muted small">最常見的錯誤答案</div>' + answerHtml(q.type, common) + '</div></div>';
  }).join('') : '<p class="muted">目前還沒有答錯的紀錄。</p>') + '</div>';
  page.innerHTML = html;
  $('#du').onchange = function () { S.dataUnit = this.value; renderTeacher(); };
  $('#dl').onclick = downloadCsv;
  $$('[data-see]').forEach(function (b) { b.onclick = function () { S.gf = { only: false, unit: u.id, name: b.dataset.see, mode: 'all' }; S.tab = 'grade'; renderTeacher(); }; });
}
function downloadCsv() {
  var units = gradesAll().reduce(function (a, g) { return a.concat(unitsIn(g)); }, []);
  var head = ['姓名'];
  units.forEach(function (u) { head.push(u.grade + ' ' + u.title + '｜練習%', u.grade + ' ' + u.title + '｜小考最高'); });
  var lines = [head];
  S.T.students.forEach(function (s) {
    var row = [s.name];
    units.forEach(function (u) { var r = stuUnit(s.name, u); row.push(r.pct, r.best === null ? '' : r.best); });
    lines.push(row);
  });
  var csv = '﻿' + lines.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  var d = new Date();
  a.download = '數學健身房成績總表_' + d.getFullYear() + (d.getMonth() + 1 + '').padStart(2, '0') + (d.getDate() + '').padStart(2, '0') + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- 批改 ---------- */
function pageGrade(page) {
  var f = S.gf;
  var gset = {};
  S.T.attempts.forEach(function (a) { if (validAttempt(a) && (f.unit === 'all' || a.unitId === f.unit)) gset[a.name] = 1; });
  S.T.sessions.forEach(function (x) { if (f.unit === 'all' || x.unitId === f.unit) gset[x.name] = 1; });
  var gnames = sortNames(Object.keys(gset));
  if (f.name !== 'all' && !gset[f.name]) f.name = 'all';
  var units = gradesAll().reduce(function (a, g) { return a.concat(unitsIn(g)); }, []);
  var atts = S.T.attempts.filter(validAttempt).filter(function (a) {
    return (f.unit === 'all' || a.unitId === f.unit) && (f.name === 'all' || a.name === f.name) && (f.mode === 'all' || a.mode === f.mode);
  });
  var pendSess = {}; S.T.sessions.forEach(function (s) { if (s.status !== 'graded') pendSess[s.id] = 1; });
  var nPend = atts.filter(function (a) { return (a.mode === 'quiz' && pendSess[a.sessionId]) || (a.mode === 'practice' && a.qtype === 'hand' && !a.verdict); }).length;
  var html = '<div class="page-h"><h1>批改</h1>' +
    '<button class="btn' + (f.only ? ' sel' : '') + '" id="gonly">只看待批改（' + nPend + '）</button>' +
    '<select class="input" style="width:auto" id="gu"><option value="all">全部單元</option>' + units.map(function (u) { return '<option value="' + u.id + '"' + (f.unit === u.id ? ' selected' : '') + '>' + esc(u.grade + '　' + u.title) + '</option>'; }).join('') + '</select>' +
    '<select class="input" style="width:auto" id="gn"><option value="all">全部學生</option>' + gnames.map(function (n) { return '<option' + (f.name === n ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>' +
    '<select class="input" style="width:auto" id="gm"><option value="all">小考＋練習</option><option value="quiz"' + (f.mode === 'quiz' ? ' selected' : '') + '>只看小考</option><option value="practice"' + (f.mode === 'practice' ? ' selected' : '') + '>只看練習手寫</option></select></div>' +
    '<p class="muted">小考要按「公布分數」學生才看得到。「判錯・要重寫」會讓學生下次練習先重寫那一題；手寫題點圖片可以用紅筆批改。</p>';
  var names = gnames;
  var cards = [], need = [], count = 0, LIMIT = 80;
  names.forEach(function (name) {
    if (count >= LIMIT) return;
    var mine = atts.filter(function (a) { return a.name === name; });
    var sess = S.T.sessions.filter(function (s) { return s.name === name && (f.unit === 'all' || s.unitId === f.unit) && f.mode !== 'practice' && (!f.only || s.status !== 'graded'); }).sort(function (a, b) { return b.ts - a.ts; });
    var prac = f.mode === 'quiz' ? [] : mine.filter(function (a) { return a.mode === 'practice' && a.qtype === 'hand' && (!f.only || !a.verdict); }).sort(function (a, b) { return b.ts - a.ts; });
    if (!sess.length && !prac.length) return;
    var h = '<div class="grade-h"><h2>' + esc(name) + '</h2><span class="muted">' + mine.length + ' 筆作答</span></div>';
    sess.forEach(function (s) {
      var u = unitById(s.unitId);
      var items = mine.filter(function (a) { return a.sessionId === s.id; });
      var preview = Math.round(items.filter(effective).length / (s.n || 1) * 100);
      h += '<div class="sess-h"><b>小考</b><span>' + esc(u ? u.title : '（已刪除的單元）') + '</span><span class="muted">' + fmtTime(s.ts) + '</span>' +
        (s.status === 'graded' ? '<span class="badge green">已公布 ' + s.score + ' 分</span>' : '<span class="badge warn">待公布（目前 ' + preview + ' 分）</span><span class="spacer"></span><button class="btn primary sm" data-pub="' + s.id + '">公布分數</button>') + '</div>';
      h += '<div class="ggrid">' + items.map(function (a) { count++; return itemCard(a, need); }).join('') + '</div>';
    });
    if (prac.length) {
      h += '<div class="sess-h"><b>練習・手寫</b></div><div class="ggrid">' + prac.slice(0, LIMIT).map(function (a) { count++; return itemCard(a, need); }).join('') + '</div>';
    }
    cards.push(h);
  });
  html += cards.join('') || '<div class="card" style="margin-top:20px">沒有符合的作答。</div>';
  if (count >= LIMIT) html += '<p class="muted">只顯示前 ' + LIMIT + ' 筆，請用上面的選單縮小範圍。</p>';
  page.innerHTML = html;
  $('#gonly').onclick = function () { f.only = !f.only; renderTeacher(); };
  $('#gu').onchange = function () { f.unit = this.value; renderTeacher(); };
  $('#gn').onchange = function () { f.name = this.value; renderTeacher(); };
  $('#gm').onchange = function () { f.mode = this.value; renderTeacher(); };
  $$('[data-pub]').forEach(function (b) {
    b.onclick = async function () {
      b.disabled = true;
      try { await queueIdle(); var r = await api('tPublish', { sessionId: b.dataset.pub }); var s = sessionOf(b.dataset.pub); s.status = 'graded'; s.score = r.score; renderTeacher(); toast('已公布：' + r.score + ' 分'); } catch (e) { errBox(e); b.disabled = false; }
    };
  });
  $$('[data-v]').forEach(function (b) { b.onclick = function () { setVerdict(b.dataset.id, b.dataset.v); }; });
  $$('[data-ann]').forEach(function (b) { b.onclick = function () { annotate(b.dataset.ann); }; });
  need = need.filter(function (id) { return !(id in S.imgCache); });
  if (need.length) loadImages(need).then(function () { if (S.tab === 'grade' && !S.editing) renderTeacher(); }, errBox);
}
function attById(id) { return S.T.attempts.filter(function (a) { return a.id === id; })[0]; }
function itemCard(a, need) {
  var u = unitById(a.unitId), q = qById(u, a.qid);
  var h = '<div class="gitem"><div class="row"><span class="badge gray">' + (a.mode === 'quiz' ? '小考' : '練習') + '・' + TYPE_NAME[a.qtype] + '</span>' +
    (a.redoOf ? '<span class="badge warn">重寫</span>' : '') + '<span class="muted small">' + fmtTime(a.ts) + '</span></div>' +
    '<div>' + (q ? tex(q.prompt) : '<span class="muted">（題目已刪除）</span>') + '</div>';
  if (a.qtype === 'hand') {
    var bgId = q && q.image && q.image.ref ? q.image.ref.slice(6) : '';
    [a.imageId, a.markId, bgId].forEach(function (id) { if (id && !(id in S.imgCache)) need.push(id); });
    var qq = q ? Object.assign({}, q, { image: q.image ? Object.assign({}, q.image, { src: qImageSrc(q) }) : null }) : null;
    h += '<div data-ann="' + a.id + '" title="點一下用紅筆批改">' + (S.imgCache[a.imageId] || !a.imageId ? stackHtml(qq, S.imgCache[a.imageId], a.markId ? S.imgCache[a.markId] : '') : '<div class="stack" style="display:flex;align-items:center;justify-content:center;color:#888">圖片載入中…</div>') + '</div>';
  }
  h += '<div class="small">學生：' + answerHtml(a.qtype, a.answer) + (q ? '　正解：' + correctHtml(q) : '') + '</div>' +
    '<div class="row"><span class="badge ' + (a.correct ? 'green' : 'red') + '">系統判' + (a.correct ? '對' : '錯') + '</span>' +
    (a.verdict ? '<span class="badge ' + (a.verdict === 'ok' ? 'green' : 'red') + '">老師判' + (a.verdict === 'ok' ? '對' : '錯・要重寫') + '</span>' : '') +
    (a.verdict === 'redo' && a.resolved ? '<span class="badge gray">學生已重寫</span>' : '') + '</div>' +
    (a.note ? '<div class="muted small">老師的話：' + tex(a.note) + '</div>' : '') +
    '<div class="row"><button class="btn sm' + (a.verdict === 'ok' ? ' sel' : '') + '" data-id="' + a.id + '" data-v="ok">判對</button><button class="btn sm' + (a.verdict === 'redo' ? ' sel' : '') + '" data-id="' + a.id + '" data-v="redo">判錯・要重寫</button>' +
    (a.qtype === 'hand' ? '<button class="btn sm" data-ann="' + a.id + '">紅筆批改</button>' : '') + '</div></div>';
  return h;
}
function setVerdict(id, v, extra) {
  var a = attById(id);
  var payload = Object.assign({ id: id, verdict: v }, extra || {});
  a.verdict = v; if (v === 'redo') a.resolved = false;
  if (extra && extra.note !== undefined) a.note = extra.note;
  if (extra && extra.mark) { var tmp = 'local' + Date.now(); S.imgCache[tmp] = extra.mark; a.markId = tmp; }
  if (extra && extra.clearMark) a.markId = '';
  var s = a.sessionId && sessionOf(a.sessionId);
  if (s && s.status === 'graded') { var items = S.T.attempts.filter(function (x) { return x.sessionId === s.id; }); s.score = Math.round(items.filter(effective).length / (s.n || 1) * 100); }
  var y = window.scrollY; renderTeacher(); window.scrollTo(0, y);
  toast(v === 'ok' ? '已判對' : '已退回，學生下次練習會先重寫');
  enqueue('tVerdict', payload).then(function (r) {
    if (extra && extra.mark && r && r.markId) { S.imgCache[r.markId] = extra.mark; if (a.markId && a.markId.indexOf('local') === 0) a.markId = r.markId; }
  }, errBox);
}
function annotate(id) {
  var a = attById(id), u = unitById(a.unitId), q = qById(u, a.qid);
  var bg = q && q.image && q.image.mode === 'bg' ? qImageSrc(q) : '';
  var m = modal('<div class="row" style="margin-bottom:10px"><h2 style="margin:0;margin-right:auto">紅筆批改・' + esc(a.name) + '</h2>' +
    '<button class="btn sm sel" data-tool="pen">紅筆</button><button class="btn sm" data-tool="circle">圈圈</button><button class="btn sm" data-tool="erase">橡皮擦</button>' +
    '<button class="btn sm" id="aundo">復原</button><button class="btn sm" id="aclr">全部清除</button></div>' +
    '<div style="margin-bottom:8px">' + (q ? tex(q.prompt) : '') + '　<span class="muted small">學生答案：' + answerHtml(a.qtype, a.answer) + (q ? '　正解：' + correctHtml(q) : '') + '</span></div>' +
    '<div class="padbox" style="border-color:#c44">' + (bg ? '<img class="bg" src="' + esc(bg) + '">' : '') + '<img class="layer" src="' + esc(S.imgCache[a.imageId] || '') + '"><canvas></canvas></div>' +
    '<label class="lbl">想對學生說的話（可以不寫）</label><input class="input" id="anote" value="' + esc(a.note) + '" placeholder="例如：負號不見了、要先通分">' +
    '<div class="row" style="margin-top:16px"><button class="btn" data-x>取消</button><span class="spacer"></span><button class="btn" id="aok">判對</button><button class="btn danger" id="aredo">判錯・要重寫</button></div>', { wide: true, dismiss: false });
  var pad = Pad($('canvas', m.el), { color: '#d93025', width: 7 });
  if (a.markId && S.imgCache[a.markId]) pad.setBase(S.imgCache[a.markId]);
  $$('[data-tool]', m.el).forEach(function (b) { b.onclick = function () { pad.setTool(b.dataset.tool); $$('[data-tool]', m.el).forEach(function (x) { x.classList.toggle('sel', x === b); }); }; });
  $('#aundo', m.el).onclick = pad.undo;
  $('#aclr', m.el).onclick = pad.clear;
  $('[data-x]', m.el).onclick = m.close;
  function go(v) {
    var extra = { note: $('#anote', m.el).value.trim() };
    if (pad.changed()) { if (pad.isEmpty()) extra.clearMark = true; else extra.mark = pad.toDataURL(); }
    m.close(); setVerdict(id, v, extra);
  }
  $('#aok', m.el).onclick = function () { go('ok'); };
  $('#aredo', m.el).onclick = function () { go('redo'); };
}

/* ---------- 設定 ---------- */
function pageSettings(page) {
  var list = clone(S.T.students).map(function (s) { s.seat = s.seat || ''; s.pin = s.pin || ''; return s; });
  async function saveList(msg) {
    var clean = list.filter(function (s) { return s.name; });
    var ns = clean.map(function (s) { return s.name; });
    if (new Set(ns).size !== ns.length) { toast('名字有重複'); return false; }
    var bad = clean.filter(function (s) { return s.pin && !/^\d{4}$/.test(s.pin); });
    if (bad.length) { toast('「' + bad[0].name + '」的密碼要是 4 位數字'); return false; }
    try { await api('tStudents', { students: clean }); S.T.students = clean; toast(msg || '名單已儲存'); renderTeacher(); return true; } catch (e) { errBox(e); return false; }
  }
  function draw() {
    var view = list.map(function (s, i) { return { s: s, i: i, name: s.name, seat: s.seat }; }).sort(function (x, y) {
      if (x.s.isNew !== y.s.isNew) return x.s.isNew ? -1 : 1;
      if (!x.name || !y.name) return (x.name ? 0 : 1) - (y.name ? 0 : 1);
      return seatCmp(x, y);
    });
    var nNew = list.filter(function (s) { return s.isNew; }).length;
    var sugg = {}; list.forEach(function (s) { if (s.name && !s.isNew && S.T.students.some(function (x) { return x.name === s.name; })) { var g = levelSuggest(s.name); if (g && (s.levels || ALL_LV).indexOf(g.to) < 0) sugg[s.name] = g; } });
    var nSug = Object.keys(sugg).length;
    var noPin = list.filter(function (s) { return !s.isNew && s.name && !s.pin; }).length;
    page.innerHTML = '<div class="page-h"><h1>設定</h1></div><div class="card"><div class="row"><h2 style="margin-right:auto">學生名單（' + list.length + ' 人）</h2><button class="btn" id="simport">批次匯入</button></div>' +
      '<p class="muted">每位學生要有 4 位數密碼才能登入。勾選的題型和難度（基礎／標準／挑戰）會出現在他的練習和小考裡，各至少要勾一種。學生登入畫面依座號排序。</p>' +
      (nSug ? '<div class="note">有 ' + nSug + ' 位學生在目前最高的難度最近答對八成以上，可以考慮讓他往上加一級（按「建議加上…」就會幫你勾好，記得再按「儲存名單」）。</div>' : '') +
      (nNew ? '<div class="note">有 ' + nNew + ' 位學生自己申請加入。確定是新學生：填座號和密碼後按「確認」。是同一個人：按「合併到…」。不認識：按「刪除」。</div>' : '') +
      (noPin ? '<div class="note">有 ' + noPin + ' 位學生還沒有密碼，他們目前無法登入。</div>' : '') +
      '<div id="sl">' +
      view.map(function (x) {
        var s = x.s, i = x.i;
        return '<div class="stu-row"' + (s.isNew ? ' style="border-color:var(--danger)"' : '') + '>' + (s.isNew ? '<span class="badge red">等待確認</span>' : '') +
          '<input class="input seat" data-seat="' + i + '" value="' + esc(s.seat) + '" placeholder="座號">' +
          '<input class="input" data-n="' + i + '" value="' + esc(s.name) + '" placeholder="學生姓名">' +
          '<input class="input pinin" data-pin="' + i + '" value="' + esc(s.pin) + '" placeholder="密碼" inputmode="numeric" maxlength="4">' +
          ALL_TYPES.map(function (t) { return '<label class="chip"><input type="checkbox" data-t="' + i + '" value="' + t + '"' + (s.types.indexOf(t) >= 0 ? ' checked' : '') + '>' + TYPE_NAME[t] + '</label>'; }).join('') +
          '<span class="lvset">' + ALL_LV.map(function (L) { return '<label class="chip lv' + L + '"><input type="checkbox" data-lv="' + i + '" value="' + L + '"' + ((s.levels || ALL_LV).indexOf(L) >= 0 ? ' checked' : '') + '>' + LV_NAME[L] + '</label>'; }).join('') + '</span>' +
          (sugg[s.name] ? '<button class="btn sm sel" data-up="' + i + '" title="最近 ' + sugg[s.name].n + ' 題「' + LV_NAME[sugg[s.name].from] + '」答對 ' + sugg[s.name].rate + '%">建議加上「' + LV_NAME[sugg[s.name].to] + '」</button>' : '') +
          (s.isNew ? '<button class="btn sm primary" data-ok="' + i + '">確認</button><button class="btn sm" data-merge="' + i + '">合併到…</button>' : '') +
          '<button class="btn sm danger" data-del="' + i + '">刪除</button></div>';
      }).join('') + '</div><div class="row" style="margin-top:12px"><button class="btn" id="sadd">＋ 新增學生</button><span class="spacer"></span><button class="btn primary" id="ssave">儲存名單</button></div></div>' +
      '<div class="card" style="margin-top:20px"><h2>老師密碼</h2><p class="muted" style="margin-bottom:0">密碼存在 Apps Script 的「指令碼屬性」TEACHER_PASSWORD。要改密碼請到 Apps Script →「專案設定」→「指令碼屬性」修改。</p></div>';
    $$('[data-n]').forEach(function (inp) { inp.oninput = function () { list[+inp.dataset.n].name = inp.value.trim(); }; });
    $$('[data-seat]').forEach(function (inp) { inp.oninput = function () { list[+inp.dataset.seat].seat = inp.value.trim(); }; });
    $$('[data-pin]').forEach(function (inp) { inp.oninput = function () { inp.value = inp.value.replace(/\D/g, '').slice(0, 4); list[+inp.dataset.pin].pin = inp.value; }; });
    $$('[data-t]').forEach(function (c) {
      c.onchange = function () {
        var s = list[+c.dataset.t];
        var ts = $$('[data-t="' + c.dataset.t + '"]').filter(function (x) { return x.checked; }).map(function (x) { return x.value; });
        if (!ts.length) { c.checked = true; return toast('至少要勾一種題型'); }
        s.types = ts;
      };
    });
    $$('[data-lv]').forEach(function (c) {
      c.onchange = function () {
        var s = list[+c.dataset.lv];
        var ls = $$('[data-lv="' + c.dataset.lv + '"]').filter(function (x) { return x.checked; }).map(function (x) { return +x.value; });
        if (!ls.length) { c.checked = true; return toast('至少要勾一種難度'); }
        s.levels = ls;
      };
    });
    $$('[data-up]').forEach(function (b) {
      b.onclick = function () { var s = list[+b.dataset.up], g = sugg[s.name]; s.levels = (s.levels || []).concat([g.to]).sort(); draw(); toast('已勾上「' + LV_NAME[g.to] + '」，記得按「儲存名單」'); };
    });
    $$('[data-ok]').forEach(function (b) {
      b.onclick = function () {
        var s = list[+b.dataset.ok];
        if (!/^\d{4}$/.test(s.pin)) return toast('請先幫「' + s.name + '」填 4 位數密碼');
        s.isNew = false; saveList('已確認，' + s.name + ' 可以用密碼登入了');
      };
    });
    $$('[data-merge]').forEach(function (b) {
      b.onclick = function () {
        var from = list[+b.dataset.merge].name;
        var others = list.filter(function (s) { return s.name && s.name !== from && !s.isNew; }).sort(seatCmp);
        var m = modal('<h2>把「' + esc(from) + '」合併到…</h2><p class="muted">「' + esc(from) + '」如果有作答紀錄，會搬到你選的名字底下，然後刪掉「' + esc(from) + '」。</p>' +
          '<select class="input" id="mto">' + others.map(function (s) { return '<option value="' + esc(s.name) + '">' + esc((s.seat ? s.seat + '　' : '') + s.name) + '</option>'; }).join('') + '</select>' +
          '<div class="row" style="margin-top:18px"><button class="btn" data-x>取消</button><span class="spacer"></span><button class="btn primary" id="mgo">合併</button></div>');
        $('[data-x]', m.el).onclick = m.close;
        $('#mgo', m.el).onclick = async function () {
          this.disabled = true; this.textContent = '合併中…';
          try { await api('tMerge', { from: from, to: $('#mto', m.el).value }); m.close(); await reloadT('已合併'); } catch (e) { errBox(e); this.disabled = false; this.textContent = '合併'; }
        };
      };
    });
    $$('[data-del]').forEach(function (b) {
      b.onclick = async function () {
        var s = list[+b.dataset.del];
        if (!s.name || !S.T.students.some(function (x) { return x.name === s.name; })) { list.splice(+b.dataset.del, 1); return draw(); }
        var n = S.T.attempts.filter(function (a) { return a.name === s.name; }).length;
        if (!(await confirmBox('永久刪除「' + s.name + '」？他的 ' + n + ' 筆作答、小考成績和雲端硬碟裡的手寫圖都會一起刪掉，無法復原。', '永久刪除', '取消'))) return;
        b.disabled = true;
        try {
          var r = await api('tDeleteStudent', { name: s.name });
          await reloadT('已刪除「' + s.name + '」（' + r.attempts + ' 筆作答、' + r.files + ' 張圖）');
        } catch (e) { errBox(e); b.disabled = false; }
      };
    });
    $('#sadd').onclick = function () { list.push({ name: '', seat: '', pin: '', types: ALL_TYPES.slice(), levels: ALL_LV.slice(), isNew: false }); draw(); var e = $('[data-n="' + (list.length - 1) + '"]'); if (e) e.focus(); };
    $('#ssave').onclick = function () { saveList(); };
    $('#simport').onclick = function () {
      var m = modal('<h2>批次匯入學生</h2><p class="muted">一行一位學生，依序是「座號、姓名、密碼」。可以直接從 Excel 選三欄複製貼上。已經在名單上的名字，會更新他的座號和密碼。</p>' +
        '<textarea class="input" id="bulk" rows="10" placeholder="701\t陳小明\t0621\n702\t王大華\t0315"></textarea>' +
        '<div class="row" style="margin-top:12px"><span class="muted small">只有姓名也可以，之後再補密碼</span><span class="spacer"></span><button class="btn" data-x>取消</button><button class="btn primary" id="bgo">匯入</button></div>', { wide: true });
      $('[data-x]', m.el).onclick = m.close;
      $('#bgo', m.el).onclick = async function () {
        var add = 0, upd = 0, errs = [];
        $('#bulk', m.el).value.split(/\r?\n/).forEach(function (line, k) {
          var t = line.split(/\t|,|，|\s{2,}|\s+(?=\d)|(?<=\d)\s+/).map(function (x) { return x.trim(); }).filter(String);
          if (!t.length) return;
          var seat = '', name = '', pin = '';
          if (t.length >= 3) { seat = t[0]; name = t[1]; pin = t[2]; }
          else if (t.length === 2) { if (/^\d+$/.test(t[0])) { seat = t[0]; name = t[1]; } else { name = t[0]; pin = t[1]; } }
          else name = t[0];
          name = name.replace(/\s+/g, '');
          if (pin && /^\d{1,4}$/.test(pin)) pin = ('0000' + pin).slice(-4);
          if (pin && !/^\d{4}$/.test(pin)) { errs.push('第 ' + (k + 1) + ' 行：密碼要是 4 位數字'); pin = ''; }
          var ex = list.filter(function (s) { return s.name === name; })[0];
          if (ex) { if (seat) ex.seat = seat; if (pin) ex.pin = pin; ex.isNew = false; upd++; }
          else { list.push({ name: name, seat: seat, pin: pin, types: ALL_TYPES.slice(), levels: ALL_LV.slice(), isNew: false }); add++; }
        });
        if (!add && !upd) return toast('沒有讀到名字');
        this.disabled = true;
        if (await saveList('新增 ' + add + ' 位、更新 ' + upd + ' 位' + (errs.length ? '（' + errs.length + ' 行密碼格式不對）' : ''))) m.close(); else this.disabled = false;
      };
    };
  }
  draw();
}

/* ---------- 啟動 ---------- */
viewLanding();
})();
