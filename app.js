/* CyberOps Trainer — Cisco Cybersecurity Essentials 3.0 */
(function () {
  'use strict';
  var MODS = (window.MODS || []).slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; });
  var BYID = {}; MODS.forEach(function (m, i) { m.n = parseInt(m.id.slice(1), 10); m.idx = i; BYID[m.id] = m; });
  var POOL = [];
  MODS.forEach(function (m) {
    (m.questions || []).forEach(function (q, i) { q.qid = m.id + '-' + i; q.mod = m.id; POOL.push(q); });
  });
  var QBYID = {}; POOL.forEach(function (q) { QBYID[q.qid] = q; });
  var A1 = MODS.filter(function (m) { return m.att === 1; });
  var A2 = MODS.filter(function (m) { return m.att === 2; });

  /* ---------- storage ---------- */
  var KEY = 'cyberops_v1', SKEY = 'cyberops_sess_v1';
  function load(k, def) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  var S = load(KEY, null) || {};
  S.read = S.read || {}; S.best = S.best || {}; S.last = S.last || {}; S.tries = S.tries || {};
  S.wrong = S.wrong || {}; S.hist = S.hist || []; S.tab = S.tab || 'a1';
  function persist() { save(KEY, S); }

  /* ---------- utils ---------- */
  var $app = document.getElementById('app');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function inline(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
  }
  function rich(s) {
    var lines = String(s || '').split(/\n/), out = [], list = false, para = [];
    function flush() { if (para.length) { out.push('<p>' + para.join('<br>') + '</p>'); para = []; } }
    lines.forEach(function (ln) {
      var t = ln.trim();
      if (/^[-•]\s+/.test(t)) { flush(); if (!list) { out.push('<ul>'); list = true; } out.push('<li>' + inline(t.replace(/^[-•]\s+/, '')) + '</li>'); return; }
      if (list) { out.push('</ul>'); list = false; }
      if (!t) { flush(); return; }
      para.push(inline(t));
    });
    flush(); if (list) out.push('</ul>');
    return out.join('');
  }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function pct(x) { return Math.round(x) + '%'; }
  function cls(p) { return p == null ? '' : p >= 80 ? 'ok' : p >= 60 ? 'mid' : 'bad'; }
  function toast(t) { var el = document.getElementById('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(function () { el.classList.remove('on'); }, 1800); }
  function fmtTime(s) { s = Math.max(0, Math.round(s)); var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  function L(m) { return m.id.replace('M0', 'M'); }

  /* ---------- readiness ---------- */
  function modScore(m) { var b = S.best['mod:' + m.id]; return (S.read[m.id] ? 15 : 0) + (b == null ? 0 : b * 0.85); }
  function attReady(list, fk) {
    if (!list.length) return 0;
    var avg = list.reduce(function (s, m) { return s + modScore(m); }, 0) / list.length;
    var f = S.best[fk] || 0;
    return avg * 0.8 + f * 0.2;
  }
  function overall() {
    var a1 = attReady(A1, 'a1'), a2 = attReady(A2, 'a2'), f = S.best.final || 0;
    return (a1 + a2) / 2 * 0.8 + f * 0.2;
  }
  function paintTop() {
    var o = overall();
    document.getElementById('topbar').style.width = o + '%';
    document.getElementById('toppct').textContent = pct(o);
  }

  /* ---------- EN toggle ---------- */
  var enbtn = document.getElementById('enbtn');
  function applyEn() { document.body.classList.toggle('showen', !!S.en); enbtn.classList.toggle('on', !!S.en); }
  enbtn.onclick = function () { S.en = !S.en; persist(); applyEn(); toast(S.en ? 'Английский оригинал: показан' : 'Английский оригинал: скрыт'); };
  applyEn();

  /* ---------- quiz definitions ---------- */
  function pick(list, n) { return shuffle(list).slice(0, n); }
  function spread(mods, n) {
    // even spread across modules, then fill randomly
    var per = Math.floor(n / mods.length), chosen = [], rest = [];
    mods.forEach(function (m) {
      var qs = shuffle(m.questions || []);
      chosen = chosen.concat(qs.slice(0, per)); rest = rest.concat(qs.slice(per));
    });
    chosen = chosen.concat(shuffle(rest).slice(0, Math.max(0, n - chosen.length)));
    return shuffle(chosen);
  }
  function defQuiz(key) {
    var p = key.split(':'), t = p[0];
    if (t === 'mod') {
      var m = BYID[p[1]]; if (!m) return null;
      return { title: m.id + ' · ' + m.title_en, sub: 'Тест модуля', qs: shuffle(m.questions), mode: 'practice', back: '#/m/' + m.id };
    }
    if (t === 'cum') {
      var a = +p[1], b = +p[2];
      var mods = MODS.filter(function (m) { return m.n >= a && m.n <= b; });
      var newest = BYID[mods[mods.length - 1].id], older = mods.slice(0, -1);
      var qs = pick(newest.questions, 6).concat(spread(older, Math.min(14, older.length * 12)));
      return { title: 'Накопительный M' + a + '–M' + b, sub: (b - a + 1) + ' модулей · ' + qs.length + ' вопросов', qs: shuffle(qs), mode: 'practice', back: '#/' };
    }
    if (t === 'a1') return { title: 'Attestation 1 — Final', sub: 'M1–M13 · 30 вопросов · 40 мин', qs: spread(A1, 30), mode: 'exam', time: 40 * 60, back: '#/' };
    if (t === 'a2') return { title: 'Attestation 2 — Final', sub: 'M14–M27 · 30 вопросов · 40 мин', qs: spread(A2, 30), mode: 'exam', time: 40 * 60, back: '#/' };
    if (t === 'final') return { title: 'Final Exam Simulator', sub: 'M1–M27 · 50 questions · 60 min', qs: spread(MODS, 50), mode: 'exam', time: 60 * 60, back: '#/' };
    if (t === 'wrong') {
      var ids = Object.keys(S.wrong).filter(function (k) { return QBYID[k]; });
      if (!ids.length) return null;
      return { title: 'Работа над ошибками', sub: 'вопросы, где ты ошибался', qs: shuffle(ids).slice(0, 20).map(function (k) { return QBYID[k]; }), mode: 'practice', back: '#/' };
    }
    if (t === 'quick') {
      var src = MODS.filter(function (m) { return S.read[m.id] || S.best['mod:' + m.id] != null; });
      if (!src.length) src = MODS;
      var qq = []; src.forEach(function (m) { qq = qq.concat(m.questions); });
      return { title: 'Быстрые 10', sub: 'случайные вопросы из пройденного', qs: pick(qq, 10), mode: 'practice', back: '#/' };
    }
    return null;
  }

  /* ---------- session ---------- */
  var Q = null, timerInt = null;
  function newSession(key) {
    var d = defQuiz(key); if (!d) return null;
    var s = {
      key: key, title: d.title, sub: d.sub, mode: d.mode, back: d.back, time: d.time || 0, start: Date.now(), i: 0, done: false,
      items: d.qs.map(function (q) {
        var it = { qid: q.qid };
        if (q.type === 'match') it.rord = shuffle(range(q.pairs.length)); else it.ord = shuffle(range(q.options.length));
        return it;
      })
    };
    s.items.forEach(function (it) { it.ans = null; it.checked = false; it.score = null; });
    return s;
  }
  function saveSess() { if (Q) save(SKEY, Q); }
  function grade(q, ans) {
    if (ans == null) return 0;
    if (q.type === 'mc') return ans === q.answer ? 1 : 0;
    if (q.type === 'multi') {
      var need = q.answer, hits = 0, bad = 0;
      ans.forEach(function (a) { if (need.indexOf(a) >= 0) hits++; else bad++; });
      return Math.max(0, (hits - bad) / need.length);
    }
    if (q.type === 'match') {
      var ok = 0; q.pairs.forEach(function (p, i) { if (ans[i] === i) ok++; });
      return ok / q.pairs.length;
    }
    return 0;
  }
  function answered(it) {
    var q = QBYID[it.qid]; if (it.ans == null) return false;
    if (q.type === 'multi') return it.ans.length > 0;
    if (q.type === 'match') return it.ans.every(function (x) { return x != null; });
    return true;
  }
  function trackWrong(it) {
    if (it.score < 1) S.wrong[it.qid] = (S.wrong[it.qid] || 0) + 1;
    else if (S.wrong[it.qid]) delete S.wrong[it.qid];
  }

  /* ---------- views ---------- */
  function stopTimer() { if (timerInt) { clearInterval(timerInt); timerInt = null; } }

  function viewHome() {
    stopTimer();
    var o = overall(), a1 = attReady(A1, 'a1'), a2 = attReady(A2, 'a2');
    var wrongN = Object.keys(S.wrong).filter(function (k) { return QBYID[k]; }).length;
    var next = MODS.filter(function (m) { return (S.best['mod:' + m.id] || 0) < 80; })[0];
    var h = '';
    h += '<div class="hero"><div class="row"><div><div class="muted small" style="font-family:var(--mono)">readiness</div><div class="big">' + pct(o) + '</div><div class="muted small">готовность к экзамену</div></div>';
    h += '<div class="bars">' + bar('Att 1', a1) + bar('Att 2', a2) + bar('Final', S.best.final || 0) + '</div></div>';
    h += '<div class="btns" style="margin-bottom:0">';
    if (next) h += '<a class="btn" href="#/m/' + next.id + '">▶ ' + (S.read[next.id] ? 'Продолжить' : 'Начать') + ' ' + L(next) + '</a>';
    h += '<a class="btn sec" href="#/quiz/quick">⚡ Быстрые 10</a>';
    if (wrongN) h += '<a class="btn sec" href="#/quiz/wrong">✗ Ошибки (' + wrongN + ')</a>';
    h += '</div></div>';
    h += '<div class="tabs">' + tabBtn('a1', 'Аттестация 1') + tabBtn('a2', 'Аттестация 2') + tabBtn('ex', 'Экзамен') + tabBtn('me', 'Прогресс') + '</div>';
    if (S.tab === 'a1' || S.tab === 'a2') {
      var list = S.tab === 'a1' ? A1 : A2, att = S.tab === 'a1' ? 1 : 2;
      h += '<h2 class="prompt">modules</h2><div class="grid">' + list.map(modCard).join('') + '</div>';
      if (list.length > 1) {
        h += '<h2 class="prompt">cumulative</h2><p class="muted small">Накопительные тесты: новый модуль + повторение предыдущих. Проходи после каждого модуля.</p><div class="grid">';
        for (var k = 1; k < list.length; k++) {
          var a = list[0].n, b = list[k].n, key = 'cum:' + a + ':' + b, best = S.best[key];
          h += '<a class="card special" href="#/quiz/' + key + '"><div class="id">CUM</div><div class="ttl">M' + a + ' – M' + b + '</div><div class="ru">' + (k + 1) + ' модулей · 20 вопросов</div>' + stLine(best) + '</a>';
        }
        h += '</div>';
      }
      var fk = 'a' + att, fb = S.best[fk];
      h += '<h2 class="prompt">attestation ' + att + ' final</h2><a class="card exam" href="#/quiz/' + fk + '"><div class="id">EXAM · 40 MIN</div><div class="ttl">Attestation ' + att + ' — Final test</div><div class="ru">30 вопросов из ' + (att === 1 ? 'M1–M13' : 'M14–M27') + ', на время, ответы после сдачи</div>' + stLine(fb) + '</a>';
    } else if (S.tab === 'ex') {
      h += '<h2 class="prompt">final exam simulator</h2><a class="card exam" href="#/quiz/final"><div class="id">EXAM · 60 MIN</div><div class="ttl">Final Exam Simulator</div><div class="ru">50 questions from all 27 modules, English only, timer, results at the end</div>' + stLine(S.best.final) + '</a>';
      h += '<div class="block"><h3>Как готовиться</h3>' + rich('- Сначала **конспект** модуля → **тест модуля** до 80%+\n- После каждого модуля — **накопительный тест** (держит в памяти прошлые темы)\n- В конце аттестации — **финал аттестации** на время\n- За 1–2 дня до экзамена — **Final Exam Simulator** 2–3 раза и **работа над ошибками**\n- Вопросы и варианты каждый раз перемешиваются') + '</div>';
      h += '<div class="grid"><a class="card exam" href="#/quiz/a1"><div class="id">A1</div><div class="ttl">Attestation 1 Final</div>' + stLine(S.best.a1) + '</a><a class="card exam" href="#/quiz/a2"><div class="id">A2</div><div class="ttl">Attestation 2 Final</div>' + stLine(S.best.a2) + '</a></div>';
    } else {
      h += viewStats();
    }
    h += '<div class="foot">Cisco Cybersecurity Essentials 3.0 · study notes · works offline<br>' + MODS.length + ' modules · ' + POOL.length + ' questions</div>';
    $app.innerHTML = h;
    $app.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { S.tab = b.getAttribute('data-tab'); persist(); viewHome(); }; });
    var rs = document.getElementById('reset');
    if (rs) rs.onclick = function () {
      if (rs.dataset.armed) { S = { read: {}, best: {}, last: {}, tries: {}, wrong: {}, hist: [], tab: 'a1', en: S.en }; persist(); del(SKEY); paintTop(); viewHome(); toast('Прогресс сброшен'); }
      else { rs.dataset.armed = '1'; rs.textContent = 'Точно сбросить? Нажми ещё раз'; }
    };
    paintTop();
  }
  function bar(name, v) { return '<div class="bar"><span>' + name + '</span><div class="t"><i style="width:' + v + '%"></i></div><b>' + pct(v) + '</b></div>'; }
  function tabBtn(k, t) { return '<button class="tab' + (S.tab === k ? ' on' : '') + '" data-tab="' + k + '">' + t + '</button>'; }
  function stLine(best) {
    return '<div class="st">' + (best == null ? '<span class="pill">не пройден</span>' : '<span class="pill ' + cls(best) + '">best ' + pct(best) + '</span><div class="mini"><i style="width:' + best + '%"></i></div>') + '</div>';
  }
  function modCard(m) {
    var b = S.best['mod:' + m.id];
    return '<a class="card" href="#/m/' + m.id + '"><div class="id">' + m.id + (S.read[m.id] ? ' · ✓ конспект' : '') + '</div><div class="ttl">' + esc(m.title_en) + '</div><div class="ru">' + esc(m.title_ru) + '</div>' + stLine(b) + '</a>';
  }
  function viewStats() {
    var h = '<h2 class="prompt">progress</h2><div class="block"><div class="tscroll"><table><tr><th>Модуль</th><th>Конспект</th><th>Тест</th><th>Попыток</th></tr>';
    MODS.forEach(function (m) {
      var b = S.best['mod:' + m.id];
      h += '<tr><td><a href="#/m/' + m.id + '">' + m.id + '</a> <span class="muted small">' + esc(m.title_ru) + '</span></td><td>' + (S.read[m.id] ? '✓' : '—') + '</td><td>' + (b == null ? '—' : '<span class="pill ' + cls(b) + '">' + pct(b) + '</span>') + '</td><td>' + (S.tries['mod:' + m.id] || 0) + '</td></tr>';
    });
    h += '</table></div></div>';
    if (S.hist.length) {
      h += '<h2 class="prompt">history</h2><div class="block">' + S.hist.slice(-15).reverse().map(function (x) {
        return '<div class="hrow"><span>' + esc(x.t) + '</span><span class="pill ' + cls(x.s) + '">' + pct(x.s) + '</span></div>';
      }).join('') + '</div>';
    }
    h += '<h2 class="prompt">settings</h2><div class="block settings"><p class="muted small">Прогресс хранится только на этом устройстве (в браузере).</p><button class="btn ghost" id="reset">Сбросить весь прогресс</button></div>';
    return h;
  }

  function viewModule(id, tab) {
    stopTimer();
    var m = BYID[id]; if (!m) return viewHome();
    tab = tab || 'theory';
    var list = m.att === 1 ? A1 : A2, pos = list.indexOf(m);
    var prev = MODS[m.idx - 1], next = MODS[m.idx + 1];
    var h = '<div class="crumbs"><a href="#/">~/</a> attestation-' + m.att + ' / ' + m.id + '</div>';
    h += '<h1>' + m.id + ' · ' + esc(m.title_en) + '</h1><div class="muted">' + esc(m.title_ru) + '</div>';
    if (m.summary_ru) h += '<p class="muted small">' + inline(m.summary_ru) + '</p>';
    h += '<div class="tabs">' + mtab('theory', 'Конспект') + (m.labs && m.labs.length ? mtab('labs', 'Лабы (' + m.labs.length + ')') : '') + mtab('traps', 'Ловушки') + mtab('test', 'Тест') + '</div>';
    function mtab(k, t) { return '<a class="tab' + (tab === k ? ' on' : '') + '" href="#/m/' + m.id + '/' + k + '" style="text-decoration:none">' + t + '</a>'; }
    if (tab === 'theory') {
      if (!S.en) h += '<p class="muted small">Совет: кнопка <b>EN</b> сверху показывает формулировки Cisco на английском под каждым блоком.</p>';
      (m.theory || []).forEach(function (b, i) {
        h += '<div class="block"><h3>' + (i + 1) + '. ' + esc(b.h_ru) + '</h3>' + (b.h_en ? '<div class="hen">' + esc(b.h_en) + '</div>' : '') + rich(b.ru);
        if (b.en) h += '<div class="en">' + rich(b.en) + '</div>';
        if (b.terms && b.terms.length) h += '<div class="terms">' + b.terms.map(function (t) { return '<div class="term"><b>' + esc(t[0]) + '</b> <span>— ' + esc(t[1]) + '</span></div>'; }).join('') + '</div>';
        h += '</div>';
      });
      (m.tables || []).forEach(function (t) {
        h += '<div class="block"><h3>' + esc(t.title) + '</h3><div class="tscroll"><table><tr>' + t.head.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr>' +
          t.rows.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + inline(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div></div>';
      });
    } else if (tab === 'labs') {
      h += '<p class="muted small">Лабораторные и Packet Tracer по этому модулю — что делали и что из этого спрашивают.</p>';
      (m.labs || []).forEach(function (l) {
        h += '<div class="block"><h3>' + esc(l.name) + '</h3>' + rich(l.ru);
        if (l.cmds && l.cmds.length) h += '<div class="cmds">' + l.cmds.map(function (c) { return '<span class="cmd">' + esc(c) + '</span>'; }).join('') + '</div>';
        h += '</div>';
      });
    } else if (tab === 'traps') {
      h += '<div class="block"><h3>Типичные ловушки на экзамене</h3>' + (m.traps || []).map(function (t) { return '<div class="trap"><span>' + inline(t) + '</span></div>'; }).join('') + '</div>';
      var kws = {}; (m.questions || []).forEach(function (q) { (q.keywords || []).forEach(function (k) { kws[k[0]] = k[1]; }); });
      var ks = Object.keys(kws);
      if (ks.length) h += '<div class="block"><h3>Словарь ключевых слов (EN → RU)</h3><div class="terms">' + ks.map(function (k) { return '<div class="term"><b>' + esc(k) + '</b> <span>— ' + esc(kws[k]) + '</span></div>'; }).join('') + '</div></div>';
    } else {
      var b = S.best['mod:' + m.id];
      h += '<div class="block"><h3>Тест модуля · ' + m.questions.length + ' вопросов</h3><p class="muted">Вопросы на английском, как на экзамене. После каждого ответа — разбор на русском. Порядок вопросов и вариантов каждый раз новый.</p>' + stLine(b) + '<div class="btns"><a class="btn" href="#/quiz/mod:' + m.id + '">▶ Начать тест</a></div></div>';
      if (pos > 0) {
        var key = 'cum:' + list[0].n + ':' + m.n;
        h += '<div class="block"><h3>Накопительный M' + list[0].n + '–M' + m.n + '</h3><p class="muted">20 вопросов: 6 по этому модулю + повторение предыдущих.</p>' + stLine(S.best[key]) + '<div class="btns"><a class="btn ghost" href="#/quiz/' + key + '">▶ Накопительный тест</a></div></div>';
      }
    }
    h += '<div class="sticky-actions">';
    if (tab !== 'test') h += S.read[m.id] ? '<a class="btn" href="#/m/' + m.id + '/test">▶ Тест модуля</a>' : '<button class="btn" id="markread">✓ Изучил → к тесту</button>';
    if (prev) h += '<a class="btn sec" href="#/m/' + prev.id + '">← ' + L(prev) + '</a>';
    if (next) h += '<a class="btn sec" href="#/m/' + next.id + '">' + L(next) + ' →</a>';
    h += '</div>';
    $app.innerHTML = h;
    var mr = document.getElementById('markread');
    if (mr) mr.onclick = function () { S.read[m.id] = true; persist(); paintTop(); location.hash = '#/m/' + m.id + '/test'; };
    paintTop();
  }

  function startQuiz(key) {
    stopTimer();
    var saved = load(SKEY, null);
    if (saved && saved.key === key && !saved.done && saved.items.every(function (it) { return QBYID[it.qid]; })) { Q = saved; toast('Продолжаем с места остановки'); }
    else { Q = newSession(key); }
    if (!Q) { $app.innerHTML = '<h1>Нет вопросов</h1><p class="muted">Здесь пока пусто. <a href="#/">На главную</a></p>'; return; }
    saveSess();
    renderQ();
    if (Q.mode === 'exam' && Q.time) {
      timerInt = setInterval(function () {
        var left = Q.time - (Date.now() - Q.start) / 1000, el = document.getElementById('timer');
        if (el) { el.textContent = '⏱ ' + fmtTime(left); el.classList.toggle('low', left < 300); }
        if (left <= 0) { toast('Время вышло'); finish(); }
      }, 1000);
    }
  }

  function renderQ() {
    var it = Q.items[Q.i], q = QBYID[it.qid], m = BYID[q.mod], exam = Q.mode === 'exam';
    var done = Q.items.filter(function (x) { return exam ? answered(x) : x.checked; }).length;
    var h = '<div class="crumbs"><a href="' + Q.back + '" id="quit">← выйти</a> · ' + esc(Q.title) + '</div>';
    h += '<div class="qhead"><span>Question ' + (Q.i + 1) + ' / ' + Q.items.length + '</span>' + (exam && Q.time ? '<span class="timer" id="timer">⏱ ' + fmtTime(Q.time - (Date.now() - Q.start) / 1000) + '</span>' : '<span>' + done + ' отвечено</span>') + '</div>';
    h += '<div class="qprog"><i style="width:' + (done / Q.items.length * 100) + '%"></i></div>';
    h += '<div class="qcard"><div class="qsrc">' + m.id + ' · ' + esc(m.title_en) + '</div><div class="qtext">' + inline(q.q).replace(/\n/g, '<br>') + '</div>';
    var lock = !exam && it.checked;
    if (q.type === 'match') {
      h += '<div class="match">' + q.pairs.map(function (p, li) {
        var v = it.ans ? it.ans[li] : null, st = '';
        if (lock) st = v === li ? ' right' : ' wrong';
        return '<div class="mrow' + st + '"><div class="l">' + esc(p[0]) + '</div><select data-l="' + li + '"' + (lock ? ' disabled' : '') + '><option value="">— выбери —</option>' +
          it.rord.map(function (ri) { return '<option value="' + ri + '"' + (v === ri ? ' selected' : '') + '>' + esc(q.pairs[ri][1]) + '</option>'; }).join('') + '</select>' +
          (lock && v !== li ? '<div class="fix">✓ ' + esc(p[1]) + '</div>' : '') + '</div>';
      }).join('') + '</div>';
    } else {
      var multi = q.type === 'multi';
      h += '<div class="opts">' + it.ord.map(function (oi, k) {
        var sel = multi ? (it.ans || []).indexOf(oi) >= 0 : it.ans === oi, c = '';
        if (lock) {
          var right = multi ? q.answer.indexOf(oi) >= 0 : q.answer === oi;
          if (right) c = ' right'; else if (sel) c = ' wrong';
        } else if (sel) c = ' sel';
        return '<button class="opt' + c + '" data-o="' + oi + '"' + (lock ? ' disabled' : '') + '><span class="k">' + (multi ? (sel ? '■' : '□') : String.fromCharCode(65 + k)) + '</span><span>' + inline(q.options[oi]) + '</span></button>';
      }).join('') + '</div>';
    }
    if (lock) {
      var ok = it.score >= 1;
      h += '<div class="fb ' + (ok ? 'ok' : 'no') + '"><div class="v">' + (ok ? '✓ Верно' : it.score > 0 ? '◐ Частично (' + Math.round(it.score * 100) + '%)' : '✗ Неверно') + '</div>' + rich(q.explain_ru);
      if (q.keywords && q.keywords.length) h += '<div class="kw">' + q.keywords.map(function (k) { return '<div class="term"><b>' + esc(k[0]) + '</b> <span>— ' + esc(k[1]) + '</span></div>'; }).join('') + '</div>';
      h += '</div>';
    }
    h += '</div>';
    h += '<div class="sticky-actions">';
    if (exam) {
      if (Q.i > 0) h += '<button class="btn sec" id="prev">←</button>';
      h += Q.i < Q.items.length - 1 ? '<button class="btn" id="next">Next →</button>' : '';
      h += '<button class="btn ' + (Q.i < Q.items.length - 1 ? 'ghost' : '') + '" id="submit">Сдать (' + done + '/' + Q.items.length + ')</button>';
    } else if (!it.checked) {
      if (q.type !== 'mc') h += '<button class="btn" id="check"' + (answered(it) ? '' : ' disabled') + '>Проверить</button>';
      h += '<button class="btn sec" id="skip">Пропустить</button>';
    } else {
      h += Q.i < Q.items.length - 1 || Q.items.some(function (x) { return !x.checked; }) ? '<button class="btn" id="next">Дальше →</button>' : '<button class="btn" id="submit">Результат</button>';
    }
    h += '</div>';
    if (exam) h += '<div class="navgrid">' + Q.items.map(function (x, k) { return '<button data-go="' + k + '" class="' + (k === Q.i ? 'cur' : answered(x) ? 'a' : '') + '">' + (k + 1) + '</button>'; }).join('') + '</div>';
    $app.innerHTML = h;
    window.scrollTo(0, 0);
    bindQ(it, q);
  }

  function bindQ(it, q) {
    var exam = Q.mode === 'exam';
    $app.querySelectorAll('.opt').forEach(function (b) {
      b.onclick = function () {
        var oi = +b.getAttribute('data-o');
        if (q.type === 'multi') {
          var a = (it.ans || []).slice(), k = a.indexOf(oi);
          if (k >= 0) a.splice(k, 1); else a.push(oi);
          it.ans = a;
        } else {
          it.ans = oi;
          if (!exam) { check(it, q); return; }
        }
        saveSess(); renderQ();
      };
    });
    $app.querySelectorAll('select[data-l]').forEach(function (s) {
      s.onchange = function () {
        if (!it.ans) it.ans = q.pairs.map(function () { return null; });
        it.ans[+s.getAttribute('data-l')] = s.value === '' ? null : +s.value;
        saveSess();
        var c = document.getElementById('check'); if (c) c.disabled = !answered(it);
        var sb = document.getElementById('submit'); if (sb) renderQ();
      };
    });
    var el;
    if ((el = document.getElementById('check'))) el.onclick = function () { check(it, q); };
    if ((el = document.getElementById('skip'))) el.onclick = function () { gotoNext(); };
    if ((el = document.getElementById('next'))) el.onclick = function () { gotoNext(); };
    if ((el = document.getElementById('prev'))) el.onclick = function () { Q.i--; saveSess(); renderQ(); };
    if ((el = document.getElementById('submit'))) el.onclick = function () {
      var left = Q.items.filter(function (x) { return !(exam ? answered(x) : x.checked); }).length;
      if (left && !el.dataset.armed) { el.dataset.armed = 1; el.textContent = 'Без ответа: ' + left + '. Сдать?'; return; }
      finish();
    };
    $app.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { Q.i = +b.getAttribute('data-go'); saveSess(); renderQ(); }; });
  }
  function check(it, q) { it.checked = true; it.score = grade(q, it.ans); trackWrong(it); persist(); saveSess(); renderQ(); }
  function gotoNext() {
    var n = Q.items.length;
    if (Q.mode === 'practice') {
      for (var k = 1; k <= n; k++) { var j = (Q.i + k) % n; if (!Q.items[j].checked) { Q.i = j; saveSess(); renderQ(); return; } }
      finish(); return;
    }
    if (Q.i < n - 1) { Q.i++; saveSess(); renderQ(); }
  }

  function finish() {
    stopTimer();
    var exam = Q.mode === 'exam';
    Q.items.forEach(function (it) {
      var q = QBYID[it.qid];
      if (exam || !it.checked) { it.score = grade(q, it.ans); if (exam) trackWrong(it); }
    });
    var sum = Q.items.reduce(function (s, it) { return s + (it.score || 0); }, 0);
    var sc = Math.round(sum / Q.items.length * 100);
    Q.done = true; Q.scorePct = sc;
    var bk = Q.key.indexOf('mod:') === 0 || Q.key.indexOf('cum:') === 0 || ['a1', 'a2', 'final'].indexOf(Q.key) >= 0 ? Q.key : null;
    if (bk) { S.best[bk] = Math.max(S.best[bk] || 0, sc); S.tries[bk] = (S.tries[bk] || 0) + 1; S.last[bk] = sc; }
    if (Q.key.indexOf('mod:') === 0) S.read[Q.key.slice(4)] = S.read[Q.key.slice(4)] || sc >= 60;
    S.hist.push({ t: Q.title, s: sc, d: Date.now() }); if (S.hist.length > 100) S.hist = S.hist.slice(-100);
    persist(); del(SKEY);
    var right = Q.items.filter(function (it) { return it.score >= 1; }).length;
    var used = Math.round((Date.now() - Q.start) / 1000);
    var h = '<div class="crumbs"><a href="' + Q.back + '">← назад</a> · ' + esc(Q.title) + '</div>';
    h += '<div class="result"><div class="muted small" style="font-family:var(--mono)">score</div><div class="score ' + cls(sc) + '">' + sc + '%</div>';
    h += '<p>' + right + ' из ' + Q.items.length + ' полностью верно · время ' + fmtTime(used) + '</p>';
    h += '<p class="muted">' + (sc >= 85 ? 'Отлично, тема закрыта. Иди дальше.' : sc >= 70 ? 'Хорошо. Просмотри ошибки ниже и пройди ещё раз.' : 'Нужно повторить конспект и пройти заново — вопросы перемешаются.') + '</p>';
    h += '<div class="btns" style="justify-content:center"><a class="btn" href="#/quiz/' + Q.key + '" id="again">↻ Ещё раз</a><a class="btn sec" href="' + Q.back + '">Назад</a></div></div>';
    h += '<h2 class="prompt">review</h2><div class="review">';
    Q.items.forEach(function (it, k) {
      var q = QBYID[it.qid], ok = it.score >= 1;
      h += '<div class="rv' + (ok ? '' : ' no') + '"><div class="qsrc">' + (k + 1) + ' · ' + q.mod + '</div><div class="q">' + inline(q.q) + '</div><div class="a">' + ansText(q, it) + '</div>';
      if (!ok || exam) h += '<div class="e">' + rich(q.explain_ru) + '</div>';
      h += '</div>';
    });
    h += '</div>';
    $app.innerHTML = h;
    document.getElementById('again').onclick = function (e) { e.preventDefault(); startQuiz(Q.key); history.replaceState(null, '', '#/quiz/' + Q.key); };
    window.scrollTo(0, 0);
    paintTop();
  }
  function ansText(q, it) {
    if (q.type === 'match') {
      return q.pairs.map(function (p, i) {
        var v = it.ans ? it.ans[i] : null, ok = v === i;
        return '<div><b>' + esc(p[0]) + '</b> → <span class="' + (ok ? 'ok' : 'no') + '">' + (v == null ? '—' : esc(q.pairs[v][1])) + '</span>' + (ok ? '' : ' <span class="ok">✓ ' + esc(p[1]) + '</span>') + '</div>';
      }).join('');
    }
    var corr = q.type === 'multi' ? q.answer : [q.answer];
    var mine = it.ans == null ? [] : q.type === 'multi' ? it.ans : [it.ans];
    var s = '<div>Твой ответ: ' + (mine.length ? mine.map(function (i) { return '<span class="' + (corr.indexOf(i) >= 0 ? 'ok' : 'no') + '">' + inline(q.options[i]) + '</span>'; }).join(', ') : '<span class="no">нет ответа</span>') + '</div>';
    if (it.score < 1) s += '<div>Правильно: <span class="ok">' + corr.map(function (i) { return inline(q.options[i]); }).join(', ') + '</span></div>';
    return s;
  }

  /* keyboard */
  document.addEventListener('keydown', function (e) {
    if (!/#\/quiz\//.test(location.hash) || e.target.tagName === 'SELECT') return;
    var n = parseInt(e.key, 10), opts = $app.querySelectorAll('.opt:not(:disabled)');
    if (n >= 1 && n <= opts.length) { opts[n - 1].click(); return; }
    if (e.key === 'Enter') { var b = document.getElementById('check') || document.getElementById('next'); if (b && !b.disabled) b.click(); }
  });

  /* ---------- router ---------- */
  function route() {
    var h = location.hash.replace(/^#\/?/, ''), p = h.split('/');
    if (p[0] === 'm' && p[1]) viewModule(p[1], p[2]);
    else if (p[0] === 'quiz' && p[1]) startQuiz(decodeURIComponent(p[1]));
    else viewHome();
  }
  window.addEventListener('hashchange', route);
  paintTop();
  route();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(function () {});
  }
})();
