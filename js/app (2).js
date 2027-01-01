(function () {
  'use strict';

  var DATA = window.DATA || { occupations: [] };
  var CHANNEL = DATA.channel || 'https://www.youtube.com/@AmelGahez';
  var PASS_RATIO = 0.7;          // 35 من 50
  var QUESTIONS_PER_TEST = 50;
  var QUICK_COUNT = 10;
  var PROG_KEY = 'ag.progress';

  var state = {
    screen: 'welcome',
    occ: null,
    qs: [],
    idx: 0,
    answers: [],
    answered: false,
    mode: 'full',
    paused10: false
  };

  var el = function (id) { return document.getElementById(id); };
  var app = el('app');

  /* ---------------- analytics (GoatCounter) ----------------
     كل حدث بيتحول لمسار في لوحة العدّاد. لو سكربت العدّاد لسه مجاش، الحدث
     بيتحفظ في طابور ويتشحن أول ما السكربت يحمّل. أي خطأ هنا مش بيأثر على البرنامج. */
  function track(path, title) {
    try {
      if (window.goatcounter && typeof window.goatcounter.count === 'function') {
        window.goatcounter.count({ path: path, title: title, event: true });
      } else {
        (window.__agTrackQueue = window.__agTrackQueue || []).push({ path: path, title: title });
      }
    } catch (e) {}
  }

  /* حدث «أول مرة» لكل متصفح: علامة بسيطة في localStorage (قيمة true)،
     بيتسجل مرة واحدة بس ومن غير أي معرّف شخصي. */
  function firstOnce(event) {
    try {
      var key = 'ag.first.' + event;
      if (localStorage.getItem(key) === 'true') return;
      localStorage.setItem(key, 'true');
      track('first-' + event, event);
    } catch (e) {}
  }

  /* ---------------- حفظ التقدم ----------------
     بنحفظ المهنة ونوع الاختبار والأسئلة والإجابات ورقم السؤال في localStorage
     عشان لو القفل الصفحة أو رجع تاني يكمّل من نفس المكان. مفيش أي بيانات
     شخصية، ومفيش أي حاجة بتتبعت لسيرفر. */
  function saveProgress() {
    try {
      if (!state.occ || !state.qs.length) return;
      localStorage.setItem(PROG_KEY, JSON.stringify({
        v: 1,
        occ: state.occ.id,
        mode: state.mode,
        idx: state.idx,
        answers: state.answers,
        qs: state.qs,
        paused10: !!state.paused10
      }));
    } catch (e) {}
  }
  function readProgress() {
    try {
      var raw = localStorage.getItem(PROG_KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (!p || !p.occ || !p.qs || !p.qs.length) return null;
      return p;
    } catch (e) { return null; }
  }
  function clearProgress() {
    try { localStorage.removeItem(PROG_KEY); } catch (e) {}
  }

  /* ---------------- helpers ---------------- */
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  // أرقام لاتينية (50 مش ٥٠): أوضح على الموبايل ومفيش أي احتمال إنها تظهر مقلوبة
  function ar(n) { return String(n); }

  // صياغة «فاضل كام سؤال» بالعامية: واحد/سؤالين/أسئلة/سؤال
  function leftText(n) {
    if (n <= 0) return 'ده آخر سؤال';
    if (n === 1) return 'فاضل سؤال واحد';
    if (n === 2) return 'فاضل سؤالين';
    if (n <= 10) return 'فاضل ' + ar(n) + ' أسئلة';
    return 'فاضل ' + ar(n) + ' سؤال';
  }

  function bestOf(id) {
    var v = parseInt(localStorage.getItem('ag.best.' + id) || '0', 10);
    return isNaN(v) ? 0 : v;
  }
  function setBest(id, score) {
    if (score > bestOf(id)) localStorage.setItem('ag.best.' + id, String(score));
  }
  function best10Of(id) {
    var v = parseInt(localStorage.getItem('ag.best10.' + id) || '0', 10);
    return isNaN(v) ? 0 : v;
  }
  function setBest10(id, score) {
    if (score > best10Of(id)) localStorage.setItem('ag.best10.' + id, String(score));
  }

  function show(name) {
    state.screen = name;
    ['welcome', 'occupations', 'occupation', 'quiz', 'result'].forEach(function (s) {
      el('screen-' + s).hidden = (s !== name);
    });
    el('backBtn').hidden = (name === 'welcome');
    window.scrollTo(0, 0);
  }

  /* ---------------- welcome ---------------- */
  function initWelcome() {
    // من غير أعداد إجمالية: البرنامج بيكبر كل ما تنزل مهنة جديدة على القناة
    el('welcomeCount').textContent = 'البرنامج فيه مهن كتير، وبيزيد كل ما ينزل فيديو مهنة جديدة على القناة.';
  }

  /* ---------------- occupation list ---------------- */
  function renderOccList(filter) {
    var list = el('occList');
    var q = (filter || '').trim();
    var items = DATA.occupations.filter(function (o) {
      if (!q) return true;
      return (o.name + ' ' + (o.aliases || []).join(' ')).indexOf(q) !== -1;
    });
    if (!items.length) {
      list.innerHTML = '<li class="card">مفيش مهنة بالاسم ده. جرّب اسم تاني، أو اكتب اسم المهنة زي ما هي في التأشيرة.</li>';
      return;
    }
    list.innerHTML = items.map(function (o) {
      var ready = o.questions && o.questions.length >= 10;
      var best = bestOf(o.id);
      var sub = ready ? (ar(Math.min(QUESTIONS_PER_TEST, o.questions.length)) + ' سؤال تدريب' + (best ? ' · أحسن نتيجة ' + ar(best) + '/' + ar(QUESTIONS_PER_TEST) : '')) : 'الأسئلة لسه بتتجهز';
      var badge = ready
        ? (best >= Math.round(PASS_RATIO * QUESTIONS_PER_TEST)
            ? '<span class="occ-badge done">عديتها ✓</span>'
            : '<span class="occ-badge">جاهزة</span>')
        : '<span class="occ-badge">قريبًا</span>';
      var icons = window.AG_ICONS || {};
      var ico = icons[o.id] || '<span class="occ-ini">' + esc((o.name || '').replace(/^عامل\s+/, '').trim().charAt(0)) + '</span>';
      return '<li><button class="occ-item' + (ready ? '' : ' soon') + '" data-occ="' + esc(o.id) + '">' +
        '<span class="occ-ico" aria-hidden="true">' + ico + '</span>' +
        '<span class="occ-main"><span class="occ-name">' + esc(o.name) + '</span>' +
        '<span class="occ-sub">' + esc(sub) + '</span></span>' + badge + '</button></li>';
    }).join('');
  }

  /* ---------------- occupation screen ---------------- */
  function openOccupation(id) {
    var occ = DATA.occupations.filter(function (o) { return o.id === id; })[0];
    if (!occ) return;
    state.occ = occ;
    renderOccupation(occ);
    track('مهنة · ' + occ.name, occ.name);
    firstOnce('occupation');
  }

  function renderOccupation(occ) {
    el('occTitle').textContent = occ.name;

    var ready = occ.questions && occ.questions.length >= 10;
    el('occMeta').textContent = ready
      ? 'الاختبار ' + ar(Math.min(QUESTIONS_PER_TEST, occ.questions.length)) + ' سؤال · بعد كل سؤال تعرف الإجابة الصح وليه'
      : '';
    if (!occ.video) {
      el('occMeta').textContent += ' · فيديو المهنة لسه مش منشور على القناة';
    }

    var vc = el('videoCard');
    if (occ.video) {
      vc.hidden = false;
      vc.href = occ.video;
      vc.onclick = function () { track('شاهد الفيديو · ' + occ.name, occ.name); };
      el('videoThumb').src = 'https://i.ytimg.com/vi/' + occ.videoId + '/hqdefault.jpg';
      el('videoThumb').alt = 'صورة فيديو ' + occ.name;
      el('videoTitle').textContent = occ.videoTitle || ('فيديو ' + occ.name);
    } else {
      vc.hidden = true;
    }

    var best = bestOf(occ.id);
    var bc = el('bestCard');
    if (best) {
      bc.hidden = false;
      bc.innerHTML = '<h2>أحسن نتيجة ليك</h2><p style="margin:0"><b style="font-size:22px;color:var(--green)">' +
        ar(best) + ' من ' + ar(QUESTIONS_PER_TEST) + '</b> · ' +
        (best >= Math.round(PASS_RATIO * QUESTIONS_PER_TEST) ? 'عديت التدريب ✓' : 'محتاج مراجعة') + '</p>';
    } else {
      bc.hidden = true;
    }

    var startBtn = el('startQuizBtn');
    startBtn.hidden = !ready;
    startBtn.disabled = !ready;
    startBtn.textContent = ready ? 'ابدأ الاختبار (' + ar(Math.min(QUESTIONS_PER_TEST, occ.questions.length)) + ' سؤال)' : '';
    el('soonNote').hidden = ready;
    el('quizNote').hidden = !ready;
    el('watchFirst').hidden = !occ.video || !ready;

    // الاختبار السريع (10 أسئلة) من نفس بنك الأسئلة
    var quickBtn = el('quickQuizBtn');
    var canQuick = ready && occ.questions.length >= QUICK_COUNT;
    quickBtn.hidden = !canQuick;
    if (canQuick) {
      var b10 = best10Of(occ.id);
      quickBtn.textContent = 'اختبار سريع (' + ar(QUICK_COUNT) + ' أسئلة)' + (b10 ? ' · أحسن نتيجة ' + ar(b10) + '/' + ar(QUICK_COUNT) : '');
    } else {
      quickBtn.textContent = '';
    }

    // لو فيه اختبار مش مكمل لنفس المهنة: بانر واضح يكمّل أو يبدأ من الأول
    var saved = readProgress();
    var rc = el('resumeCard');
    var savedAnswered = saved ? (saved.answers || []).filter(function (a) { return !!a; }).length : 0;
    if (saved && saved.occ === occ.id && saved.qs && saved.qs.length && saved.idx < saved.qs.length && (saved.idx > 0 || savedAnswered > 0)) {
      var totalSaved = saved.qs.length;
      var kind = saved.mode === 'quick' ? 'الاختبار السريع' : 'الاختبار';
      el('resumeText').textContent = 'وقفت في ' + kind + ' عند سؤال ' + ar(saved.idx + 1) + ' من ' + ar(totalSaved) + '. تحب تكمّل من هناك، ولا تبدأ من الأول؟';
      el('resumeBtn').textContent = 'كمّل من سؤال ' + ar(saved.idx + 1);
      rc.hidden = false;
    } else {
      rc.hidden = true;
    }

    show('occupation');
  }

  /* ---------------- quiz ---------------- */
  function startQuiz(mode) {
    var occ = state.occ;
    if (!occ) return;
    var kind = (mode === 'quick') ? 'quick' : 'full';
    var count = Math.min(kind === 'quick' ? QUICK_COUNT : QUESTIONS_PER_TEST, occ.questions.length);
    var pool = shuffle(occ.questions).slice(0, count);
    state.qs = pool.map(function (q) {
      var idxs = shuffle(q.o.map(function (_, i) { return i; }));
      var opts = idxs.map(function (i) { return q.o[i]; });
      var correct = idxs.indexOf(q.c);
      return { q: q.q, o: opts, c: correct, why: q.why || '', extra: !!q.extra };
    });
    state.idx = 0;
    state.answers = [];
    state.mode = kind;
    state.paused10 = false;
    show('quiz');
    track((kind === 'quick' ? 'بدأ الاختبار السريع · ' : 'بدأ الاختبار · ') + occ.name, occ.name);
    firstOnce('test-start');
    saveProgress();
    renderQuestion();
  }

  function resumeQuiz() {
    var p = readProgress();
    if (!p) { renderOccupation(state.occ); return; }
    var occ = DATA.occupations.filter(function (o) { return o.id === p.occ; })[0];
    if (!occ) { clearProgress(); return; }
    state.occ = occ;
    state.mode = (p.mode === 'quick') ? 'quick' : 'full';
    state.qs = p.qs;
    state.idx = Math.min(p.idx || 0, p.qs.length - 1);
    state.answers = (p.answers || []).slice();
    state.paused10 = !!p.paused10;
    show('quiz');
    if (state.paused10 && state.idx === 10 && countAnswered() === 10) {
      showPause();
    } else {
      renderQuestion();
    }
  }

  function countAnswered() {
    return state.answers.filter(function (a) { return !!a; }).length;
  }

  function renderQuestion() {
    var q = state.qs[state.idx];
    state.answered = false;

    el('pauseCard').hidden = true;
    el('qText').hidden = false;
    el('qOptions').hidden = false;
    el('quizActions').hidden = false;
    el('qReview').hidden = true;
    el('nextBtn').hidden = true;

    el('progressFill').style.width = (state.idx / state.qs.length * 100) + '%';
    el('qCounter').textContent = 'سؤال ' + ar(state.idx + 1) + ' من ' + ar(state.qs.length);
    el('qLeft').textContent = leftText(state.qs.length - state.idx - 1);
    var right = state.answers.filter(function (a) { return a && a.correct; }).length;
    el('qScore').textContent = 'صح: ' + ar(right);
    el('qText').textContent = q.q;
    el('qExtra').hidden = !q.extra;

    var letters = ['أ', 'ب', 'ج', 'د', 'هـ'];
    el('qOptions').innerHTML = q.o.map(function (opt, i) {
      return '<button class="option" data-i="' + i + '">' +
        '<span class="mark">' + letters[i] + '</span><span>' + esc(opt) + '</span></button>';
    }).join('');

    el('qReview').hidden = true;
    el('nextBtn').hidden = true;
    el('nextBtn').textContent = (state.idx === state.qs.length - 1) ? 'شوف نتيجتك' : 'السؤال اللي بعده';
    el('quitBtn').hidden = false;
    window.scrollTo(0, 0);

    // استكمال بعد قفل الصفحة: لو السؤال ده متجاوب قبل كده، نرجّع شكله زي ما كان
    if (state.answers.length > state.idx && state.answers[state.idx]) {
      paintAnswer(state.answers[state.idx]);
    }
  }

  function answer(i) {
    if (state.answered) return;
    var q = state.qs[state.idx];
    var rec = { i: i, c: q.c, correct: (i === q.c), q: q.q, o: q.o, why: q.why };
    state.answers[state.idx] = rec;
    paintAnswer(rec);
    saveProgress();
  }

  function paintAnswer(rec) {
    state.answered = true;
    var q = state.qs[state.idx];
    var buttons = el('qOptions').querySelectorAll('.option');
    Array.prototype.forEach.call(buttons, function (b) {
      var bi = parseInt(b.getAttribute('data-i'), 10);
      b.classList.add('locked');
      if (bi === q.c) b.classList.add('right');
      if (bi === rec.i && !rec.correct) b.classList.add('wrong');
      if (bi === rec.i) b.classList.add('chosen');
    });

    var head = el('reviewHead');
    head.className = 'review-head ' + (rec.correct ? 'ok' : 'bad');
    head.textContent = rec.correct ? 'إجابة صح ✓' : 'إجابة غلط ✕ · الصح: ' + ['أ', 'ب', 'ج', 'د', 'هـ'][q.c];
    el('reviewWhy').textContent = q.why || '';
    el('qReview').hidden = false;
    el('nextBtn').hidden = false;
    el('nextBtn').textContent = (state.idx === state.qs.length - 1) ? 'شوف نتيجتك' : 'السؤال اللي بعده';

    var right = state.answers.filter(function (a) { return a && a.correct; }).length;
    el('qScore').textContent = 'صح: ' + ar(right);
    el('nextBtn').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function next() {
    if (state.idx < state.qs.length - 1) {
      state.idx++;
      // وقفة بعد أول 10 أسئلة في الاختبار الكامل
      if (state.mode === 'full' && state.idx === 10 && !state.paused10) {
        showPause();
        return;
      }
      saveProgress();
      renderQuestion();
    } else {
      finish({ partial: false });
    }
  }

  function showPause() {
    state.paused10 = true;
    var left = state.qs.length - state.idx;
    el('pauseTitle').textContent = 'خلّصت أول ' + ar(state.idx) + ' أسئلة';
    el('pauseText').textContent = 'تحب تكمّل لآخر الاختبار (' + leftText(left) + ')، ولا تشوف نتيجتك على اللي حلته لحد دلوقتي؟';
    el('qText').hidden = true;
    el('qExtra').hidden = true;
    el('qOptions').hidden = true;
    el('qReview').hidden = true;
    el('quizActions').hidden = true;
    el('pauseCard').hidden = false;
    el('progressFill').style.width = (state.idx / state.qs.length * 100) + '%';
    el('qCounter').textContent = 'سؤال ' + ar(state.idx + 1) + ' من ' + ar(state.qs.length);
    el('qLeft').textContent = leftText(left);
    saveProgress();
    window.scrollTo(0, 0);
  }

  /* ---------------- result ---------------- */
  function finish(opts) {
    opts = opts || {};
    var partial = !!opts.partial;
    var answered = state.answers.filter(function (a) { return !!a; });
    var total = partial ? answered.length : state.qs.length;
    var score = answered.filter(function (a) { return a.correct; }).length;
    var passMark = Math.round(PASS_RATIO * total);
    var passed = total > 0 && score >= passMark;
    var mistakes = answered.filter(function (a) { return !a.correct; });
    var isQuick = (state.mode === 'quick');

    if (!partial) {
      if (isQuick) { setBest10(state.occ.id, score); } else { setBest(state.occ.id, score); }
      clearProgress();
    }

    var letters = ['أ', 'ب', 'ج', 'د', 'هـ'];
    var html = '';

    var subText;
    if (partial) {
      subText = 'دي نتيجتك على أول ' + ar(total) + ' أسئلة من ' + ar(state.qs.length) + '. تقدر تكمّل من سؤال ' + ar(state.idx + 1) + ' في أي وقت.';
    } else if (isQuick) {
      subText = 'اختبار سريع على ' + ar(total) + ' أسئلة عشان تشوف مستواك بسرعة. لو عايز تدريب كامل، جرّب اختبار الـ' + ar(Math.min(QUESTIONS_PER_TEST, state.occ.questions.length)) + ' سؤال.';
    } else if (passed) {
      subText = 'عديت التدريب في ' + esc(state.occ.name) + '. لو عايز تتطمن أكتر، راجع النقط اللي تحت وبعدين جرّب تاني.';
    } else {
      subText = 'لسه محتاج مراجعة في ' + esc(state.occ.name) + '. شوف أخطاءك تحت، وارجع للفيديو، وبعدين جرّب تاني.';
    }

    html += '<div class="result-hero">' +
      '<div class="result-badge ' + (passed ? 'pass celebrate' : 'fail') + '">' + (passed ? '✓' : '!') + '</div>' +
      '<p class="result-score ' + (passed ? '' : 'fail') + '">' + ar(score) + ' من ' + ar(total) + '</p>' +
      '<p class="result-sub">' + subText + '</p>' +
      '</div>';

    if (isQuick && !partial) {
      html += '<p class="tiny" style="text-align:center;margin:-6px 0 14px">اختبار سريع (' + ar(total) + ' أسئلة) — النتيجة دي مش نتيجة الاختبار الكامل.</p>';
    }

    html += '<div class="card"><h2>إيه معنى النتيجة دي</h2>' +
      '<p style="margin:0" class="tiny">النجاح في التدريب عندنا ' + ar(passMark) + ' من ' + ar(total) +
      ' (٧٠ بالميّة). ده رقم تدريبي احنا حاطينه، ومش معناه إنك عديت الاختبار الرسمي أو إنك رسبت فيه. ' +
      'النتيجة الحقيقية بتيجي من الجهة الرسمية بس.</p></div>';

    if (mistakes.length) {
      html += '<h2 style="margin-top:20px">الأخطاء (' + ar(mistakes.length) + ')</h2>';
      html += mistakes.map(function (a, k) {
        return '<div class="mistake">' +
          '<p class="mistake-q">' + ar(k + 1) + '. ' + esc(a.q) + '</p>' +
          '<p class="mistake-line your"><span class="lbl">إجابتك:</span> ' + esc(a.o[a.i]) + '</p>' +
          '<p class="mistake-line correct"><span class="lbl">الصح:</span> ' + esc(a.o[a.c]) + '</p>' +
          (a.why ? '<div class="mistake-why">' + esc(a.why) + '</div>' : '') +
          '</div>';
      }).join('');
    }

    var points = mistakes.slice(0, 8).map(function (a) { return a.o[a.c]; });
    html += '<div class="card"><h2>' + (mistakes.length ? 'راجع النقط دي قبل ما تعيد' : 'خطوات تثبيت') + '</h2>' +
      (points.length
        ? '<ul class="review-points">' + points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>'
        : '<p style="margin:0">كل الأسئلة صح. راجع الفيديو مرة سريعة، وجرّب تاني عشان تثبّت.</p>') +
      (state.occ.video ? '<p style="margin:12px 0 0"><a class="ylink" href="' + esc(state.occ.video) + '" target="_blank" rel="noopener">▶ اتفرج على فيديو ' + esc(state.occ.name) + ' على يوتيوب</a></p>' : '') +
      '</div>';

    html += '<div class="quiz-actions">';
    if (partial) {
      html += '<button class="btn primary big" id="continueBtn">كمّل الاختبار من سؤال ' + ar(state.idx + 1) + '</button>';
    } else {
      html += '<button class="btn primary big" id="retryBtn">جرّب تاني</button>';
      if (isQuick) {
        html += '<button class="btn gold" id="fullBtn">الاختبار الكامل (' + ar(Math.min(QUESTIONS_PER_TEST, state.occ.questions.length)) + ' سؤال)</button>';
      }
    }
    html += '<button class="btn ghost" id="otherOccBtn">اختار مهنة تانية</button>' +
      '</div>';

    el('resultBody').innerHTML = html;
    show('result');
    if (partial) {
      track('نتيجة مؤقتة · ' + state.occ.name, state.occ.name);
    } else if (isQuick) {
      track('خلص الاختبار السريع · ' + state.occ.name, state.occ.name);
      firstOnce('test-finish');
    } else {
      track('خلص الاختبار · ' + state.occ.name, state.occ.name);
      firstOnce('test-finish');
    }
    if (passed && !partial) confetti();

    var continueBtn = el('continueBtn');
    if (continueBtn) continueBtn.onclick = function () { show('quiz'); renderQuestion(); };
    var retryBtn = el('retryBtn');
    if (retryBtn) retryBtn.onclick = function () { startQuiz(state.mode); };
    var fullBtn = el('fullBtn');
    if (fullBtn) fullBtn.onclick = function () { startQuiz('full'); };
    el('otherOccBtn').onclick = function () { show('occupations'); renderOccList(''); };
  }

  function confetti() {
    var wrap = document.createElement('div');
    wrap.className = 'confetti';
    var colors = ['#E8A72B', '#0F5138', '#1B7F4B', '#FBF0D6', '#0B2436'];
    for (var i = 0; i < 60; i++) {
      var p = document.createElement('i');
      p.style.left = Math.random() * 100 + 'vw';
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = (1.6 + Math.random() * 1.6) + 's';
      p.style.animationDelay = (Math.random() * 0.5) + 's';
      wrap.appendChild(p);
    }
    document.body.appendChild(wrap);
    setTimeout(function () { wrap.remove(); }, 4000);
  }

  /* ---------------- wiring ---------------- */
  el('startBtn').onclick = function () { show('occupations'); renderOccList(''); };
  el('backBtn').onclick = function () {
    if (state.screen === 'occupation' || state.screen === 'occupations') { show('welcome'); }
    else if (state.screen === 'quiz') { confirmQuit(); }
    else if (state.screen === 'result') { show('occupations'); renderOccList(''); }
  };
  el('occList').addEventListener('click', function (e) {
    var btn = e.target.closest('.occ-item');
    if (btn) openOccupation(btn.getAttribute('data-occ'));
  });
  el('occSearch').addEventListener('input', function (e) { renderOccList(e.target.value); });
  el('startQuizBtn').onclick = function () { startQuiz('full'); };
  el('quickQuizBtn').onclick = function () { startQuiz('quick'); };
  el('qOptions').addEventListener('click', function (e) {
    var btn = e.target.closest('.option');
    if (btn) answer(parseInt(btn.getAttribute('data-i'), 10));
  });
  el('nextBtn').onclick = next;
  el('quitBtn').onclick = confirmQuit;
  el('pauseContinue').onclick = function () { renderQuestion(); };
  el('pauseResult').onclick = function () { finish({ partial: true }); };
  el('resumeBtn').onclick = resumeQuiz;
  el('restartBtn').onclick = function () {
    clearProgress();
    if (state.occ) renderOccupation(state.occ);
  };

  function confirmQuit() {
    if (window.confirm('تطلع من الاختبار؟ تقدمك محفوظ، وهتلاقي زرار «كمّل» في صفحة المهنة لما ترجع.')) {
      if (state.occ) renderOccupation(state.occ); else show('occupation');
    }
  }

  // لينك القناة في الهيدر والفوتر وصفحة المهنة: مصدر واحد من البيانات
  ['ytTop', 'ytFoot', 'occChannel'].forEach(function (id) {
    var a = el(id);
    if (a) a.href = CHANNEL;
  });

  initWelcome();
  show('welcome');

  // hook صغير للتشخيص والتجربة الآلية (مش بيأثر على الاستخدام)
  window.__AG = {
    state: state,
    startQuiz: startQuiz,
    openOccupation: openOccupation,
    resumeQuiz: resumeQuiz,
    renderQuestion: renderQuestion,
    finish: finish,
    saveProgress: saveProgress
  };

  /* ---------------- PWA ---------------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
})();
