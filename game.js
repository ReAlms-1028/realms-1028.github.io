/* ============================================================
 * 《教室生存：留堂倒计时》—— 游戏引擎
 * 原生 JS，无依赖。读取 data.js 的配置并驱动 index.html。
 * URL 参数：?speed=10 可加速计时（用于调试/自动化测试）。
 * ============================================================ */
(function () {
  "use strict";

  var CFG = window.GAME_CONFIG;
  var CHARS = window.CHARACTERS;
  var ITEMS = window.ITEM_DEFS;
  var ACTIONS = window.BASE_ACTIONS;
  var EVENTS = window.EVENTS;
  var OWNERS = ["zhang", "chen", "ai", "yiteng", "jiaxin"];
  var ALL_STUDENTS = OWNERS.concat(["player"]);
  // 主要人物 = 开始页「人物概览」和图鉴里出现的全部角色。
  // 新角色加入 data.js 后还要放进 MAIN_CAST；学生需补齐简介/好感/事件/收藏品/故事。
  // 老师用 teacher: true 标记：展示简介与机制，但不设好感条、不参与好感结算与解锁。
  var MAIN_CAST = (Array.isArray(window.MAIN_CAST) && window.MAIN_CAST.length ? window.MAIN_CAST : OWNERS.slice()).filter(function (k) { return !!CHARS[k]; });
  OWNERS.forEach(function (k) { if (MAIN_CAST.indexOf(k) === -1) MAIN_CAST.push(k); });
  // 有常驻好感条的人物：只有学生；任何带 teacher: true 的老师自动排除。
  var NO_AFFECTION = MAIN_CAST.filter(function (k) { return CHARS[k] && CHARS[k].teacher === true; });
  var AFFECTION_KEYS = MAIN_CAST.filter(function (k) { return NO_AFFECTION.indexOf(k) === -1; });
  var RING_LEN = 314.16;
  var params = new URLSearchParams(location.search);
  var SPEED = Math.max(1, Math.min(60, Number(params.get("speed")) || 1));

  var $ = function (id) { return document.getElementById(id); };
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function charName(key) { return CHARS[key] ? CHARS[key].name : key; }
  function fmt(n) { return n > 0 ? "+" + n : String(n); }

  function makeClassPlan() {
    // 一周共 9 节：生物 3、英语 4、音乐 2。全部放进池子里打乱，再按每天 [2,2,2,2,1] 节切分；
    // 因此每周的科目总数固定，但顺序、日期和节次全部随机。
    var pool = [];
    var weights = CFG.SUBJECT_WEIGHTS || { biology: 3, english: 4, music: 2 };
    Object.keys(weights).forEach(function (key) {
      for (var i = 0; i < Number(weights[key]) || 0; i++) pool.push(key);
    });
    var total = 0;
    for (var d0 = 0; d0 < CFG.DAYS; d0++) total += CFG.PERIODS_BY_DAY[d0];
    while (pool.length < total) pool.push("english");
    pool = pool.slice(0, total);
    shuffleArray(pool);
    var plan = [];
    var idx = 0;
    for (var d = 0; d < CFG.DAYS; d++) {
      var day = [];
      for (var p = 0; p < CFG.PERIODS_BY_DAY[d]; p++) day.push(pool[idx++]);
      plan.push(day);
    }
    return plan;
  }
  function subjectKeyAt(day, period) {
    return S.classPlan[day - 1][period];
  }
  function subjectAt(day, period) { return CFG.SUBJECTS[subjectKeyAt(day, period)]; }
  function subjectNow() { return subjectAt(S.day, S.period); }
  function isMusicClass() { return S && subjectKeyAt(S.day, S.period) === "music"; }
  function isBioClass() { return S && subjectKeyAt(S.day, S.period) === "biology"; }
  function teacherKeyFor(subject) { return subject === "music" ? "music" : subject === "biology" ? "feng" : "teacher"; }
  function teacherKeyNow() { return teacherKeyFor(subjectKeyAt(S.day, S.period)); }
  function teacherNameNow() { return CHARS[teacherKeyNow()].name; }
  function teacherIdleState() { return isMusicClass() ? "随时拖堂" : isBioClass() ? "盯着纪律" : "巡视中"; }
  function periodsToday() { return CFG.PERIODS_BY_DAY[S.day - 1]; }
  function isLastPeriodOfDay() { return S.period >= periodsToday() - 1; }
  function weekdayName(day) { return (CFG.WEEKDAY_NAMES && CFG.WEEKDAY_NAMES[day - 1]) || ("第 " + day + " 天"); }

  /* ---------------- 状态 ---------------- */
  var S = null;
  var inRun = false;
  var generation = 0;
  var lastPlayerName = "";
  var compTab = "zhang";
  var storyReturn = "compendium";   // "compendium"：读完回角色图鉴；"ending"：读完回结局页

  // 计时器
  var remainingMs = 0;
  var timerTotal = 1;
  var timerActive = false;
  var pausedByModal = false;
  var timeoutCb = null;
  var lastTs = 0;
  var rafStarted = false;
  // null：按 DICTATION_CHANCE 随机；true / false：下一次英语课强制有 / 没有听写（测试用）。
  var forceNextDictation = null;
  // null：按 BIO_DETAIN_CHANCE 随机；true / false：下一次生物课强制拖堂 / 不拖堂（测试用）。
  var forceNextFengDetain = null;
  var bigShoutTimer = null;
  var standFlow = null;   // 当前起立问答结束后的续接动作 { mode: "class"|"bio-detain", nextWindow: number }

  function createState(name) {
    return {
      name: name || "同学",
      day: 1,
      period: 0,
      windowIndex: 0,
      windowKind: "",
      phase: "idle",
      focus: CFG.INITIAL.focus,
      discipline: CFG.INITIAL.discipline,
      study: CFG.INITIAL.study,
      allowance: CFG.INITIAL.allowance,
      affection: Object.assign({}, CFG.INITIAL.affection),
      items: Object.assign({}, CFG.STARTING_ITEMS),
      tokenReady: false,
      bombs: [],
      watchNotes: 0,
      lectureDay: 0,
      buffs: { vibe: false, luck: false },
      coverNext: false,
      coverActive: false,
      suspicion: 0,
      classCaught: 0,
      caughtReasons: [],
      classEventsUsed: [],
      lastEventId: "",
      standDone: false,
      stand: null,
      fengDetainRolled: false,
      fengDetain: null,
      classStart: { study: 0, focus: CFG.INITIAL.focus, discipline: CFG.INITIAL.discipline },
      unlockedSecrets: [],
      lastNote: "",
      currentEvent: null,
      dictation: null,
      classPlan: makeClassPlan(),
      classSubject: "english",
      detain: null,
      musicDetainDone: false,
      musicShares: 0,
      musicDetains: 0,
      stats: {
        classes: 0, caught: 0, patrolCaught: 0, gold: 0, miss: 0, bombs: 0,
        lectures: 0, reports: 0, covers: 0, playedCards: 0, timeouts: 0,
        watch: 0, homeworkUsed: 0, mouseUsed: 0, charmUsed: 0, voucherUsed: 0,
        detainRounds: 0, shares: 0,
        dictations: 0, dictationQuestions: 0, dictationCorrect: 0,
        fengDetains: 0, bioQuestions: 0, bioCorrect: 0, bioStands: 0, bioStandsCorrect: 0
      }
    };
  }

  /* ============================================================
   * 计时器（rAF；SPEED 仅影响流逝速度）
   * ============================================================ */
  function frame(ts) {
    if (timerActive) {
      var dt = Math.min(300, ts - lastTs) * SPEED;
      remainingMs -= dt;
      if (remainingMs <= 0) {
        remainingMs = 0;
        timerActive = false;
        updateTimerUI();
        var cb = timeoutCb;
        timeoutCb = null;
        if (cb) cb();
      } else {
        updateTimerUI();
      }
    }
    lastTs = ts;
    requestAnimationFrame(frame);
  }
  function ensureLoop() {
    if (rafStarted) return;
    rafStarted = true;
    lastTs = performance.now();
    requestAnimationFrame(frame);
  }
  function startTimer(ms, cb) {
    timerTotal = ms;
    remainingMs = ms;
    timeoutCb = cb;
    timerActive = true;
    pausedByModal = false;
    lastTs = performance.now();
    ensureLoop();
    updateTimerUI();
  }
  function stopTimer() {
    timerActive = false;
    timeoutCb = null;
    pausedByModal = false;
    updateTimerUI();
  }
  function pauseTimer() {
    if (timerActive) { timerActive = false; pausedByModal = true; }
  }
  function resumeTimer() {
    if (pausedByModal) {
      pausedByModal = false;
      if (inRun && S && S.phase === "window") {
        timerActive = true;
        lastTs = performance.now();
      }
    }
  }
  function updateTimerUI() {
    var timerEl = $("timer");
    var numEl = $("timer-num");
    var ringEl = $("timer-ring");
    if (!timerEl) return;
    timerEl.classList.remove("idle", "warn", "danger");
    if (!timerActive) {
      timerEl.classList.add("idle");
      if (numEl) numEl.textContent = Math.ceil(remainingMs / 1000);
    } else {
      numEl.textContent = Math.ceil(remainingMs / 1000);
      var ratio = remainingMs / timerTotal;
      if (ratio <= 0.25) timerEl.classList.add("danger");
      else if (ratio <= 0.5) timerEl.classList.add("warn");
    }
    if (ringEl) ringEl.style.strokeDashoffset = String(RING_LEN * clamp(1 - remainingMs / timerTotal, 0, 1));
  }

  /* ============================================================
   * 音效（WebAudio 合成点击声，无外部素材）
   * ============================================================ */
  var audioCtx = null;
  var soundOn = true;
  function beep(kind) {
    if (!soundOn) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      var o = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      var now = audioCtx.currentTime;
      var freq = kind === "good" ? 720 : kind === "bad" ? 190 : 440;
      o.type = kind === "bad" ? "sawtooth" : "sine";
      o.frequency.setValueAtTime(freq, now);
      if (kind === "good") o.frequency.exponentialRampToValueAtTime(980, now + 0.08);
      if (kind === "bad") o.frequency.exponentialRampToValueAtTime(120, now + 0.12);
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(now); o.stop(now + 0.14);
    } catch (e) { /* 音频不可用时静默 */ }
  }
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest(".btn, .choice-btn, .act-btn, .sub-item, .comp-tab") : null;
    if (t && !t.disabled) beep("click");
  });

  /* ============================================================
   * 艾斯贼的《艾文昊全家之歌》真实录音
   * 当前音源开头即人声，默认从 0 秒开播；CFG.SONG_VOCAL_START 可调整进唱秒数。
   * ============================================================ */
  var songEl = null;
  var songWanted = false;
  function getSongEl() {
    if (!songEl) songEl = $("family-song");
    return songEl;
  }
  function songStartOffset() {
    var v = Number(CFG.SONG_VOCAL_START);
    return isFinite(v) && v > 0 ? v : 0;
  }
  function seekToVocalStart(a) {
    var offset = songStartOffset();
    try {
      if (a.readyState >= 1) a.currentTime = Math.min(offset, Math.max(0, (a.duration || offset) - 0.1));
    } catch (e) { /* 元数据未就绪时，等 play 后再定位 */ }
  }
  function startSinging() {
    var a = getSongEl();
    if (!a) return;
    songWanted = true;
    if (!soundOn || !a.paused) return;
    var offset = songStartOffset();
    try {
      seekToVocalStart(a);
      var p = a.play();
      if (p && typeof p.then === "function") {
        p.then(function () {
          // 如果 play 之前还没读出时长，这里补一次精确定位。
          if (a.currentTime < offset - 0.08) { try { a.currentTime = offset; } catch (e) { /* ignore */ } }
        }).catch(function () { /* 浏览器拦截自动播放时静默，不打断游戏 */ });
      } else if (a.currentTime < offset - 0.08) {
        try { a.currentTime = offset; } catch (e) { /* ignore */ }
      }
    } catch (e) { /* 音频不可用时静默 */ }
  }
  function stopSinging() {
    songWanted = false;
    var a = getSongEl();
    if (!a) return;
    try {
      a.pause();
      a.currentTime = songStartOffset();
    } catch (e) { /* ignore */ }
  }
  function muteSinging() {
    // 只是被“音效：关”静音；当前窗口内重新打开开关时接着唱。
    var a = getSongEl();
    if (!a) return;
    try { a.pause(); } catch (e) { /* ignore */ }
  }

  /* ============================================================
   * 屏幕 / 弹窗
   * ============================================================ */
  function showScreen(id) {
    var screens = document.querySelectorAll(".screen");
    for (var i = 0; i < screens.length; i++) screens[i].classList.toggle("active", screens[i].id === id);
  }
  var PAUSE_MODAL_IDS = { "modal-compendium": true, "modal-help": true, "modal-affection": true, "modal-story": true };
  function isPauseModal(id) { return !!PAUSE_MODAL_IDS[id]; }
  function openModal(id) {
    var m = $(id);
    if (!m) return;
    if (isPauseModal(id) && inRun && S && (S.phase === "window" || S.phase === "detain")) pauseTimer();
    m.classList.add("open");
  }
  function closeModal(id) {
    var m = $(id);
    if (!m) return;
    m.classList.remove("open");
    if (isPauseModal(id) && inRun) resumeTimer();
  }
  function closeAllModals() {
    var modals = document.querySelectorAll(".modal.open");
    for (var i = 0; i < modals.length; i++) modals[i].classList.remove("open");
    pausedByModal = false;
  }
  function anyOverlayOpen() {
    return !!document.querySelector(".modal.open");
  }

  /* ============================================================
   * 反馈：实录、飘字、气泡、HUD
   * ============================================================ */
  function feed(text, tone) {
    var list = $("feed");
    if (!list) return;
    var li = document.createElement("li");
    li.className = tone || "info";
    li.textContent = text;
    list.appendChild(li);
    while (list.children.length > 40) list.removeChild(list.firstChild);
    list.scrollTop = list.scrollHeight;
  }
  function clearFeed() { var list = $("feed"); if (list) list.innerHTML = ""; }

  function fx(text, tone) {
    var layer = $("fx-layer");
    if (!layer) return;
    while (layer.children.length >= 7) layer.removeChild(layer.firstChild);
    var d = document.createElement("div");
    d.className = "fx " + (tone || "info");
    d.textContent = text;
    d.style.left = "50%";
    d.style.top = (28 + Math.floor(Math.random() * 18)) + "%";
    layer.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1350);
  }

  /* 持续 5 秒的教室大字提示：嘉欣收作业、冯老师让全班起立时使用。 */
  function showBigShout(text, ms) {
    var layer = $("big-shout");
    if (!layer) {
      var host = $("classroom");
      if (!host) return;
      layer = document.createElement("div");
      layer.id = "big-shout";
      layer.className = "big-shout";
      layer.setAttribute("role", "status");
      layer.setAttribute("aria-live", "assertive");
      host.appendChild(layer);
    }
    if (bigShoutTimer) clearTimeout(bigShoutTimer);
    layer.textContent = text;
    layer.classList.remove("show");
    void layer.offsetWidth;
    layer.classList.add("show");
    bigShoutTimer = setTimeout(function () {
      var el = $("big-shout");
      if (el) el.classList.remove("show");
      bigShoutTimer = null;
    }, Math.max(0, Number(ms) || CFG.BIG_SHOUT_MS || 5000) / SPEED);
  }
  function hideBigShout() {
    if (bigShoutTimer) { clearTimeout(bigShoutTimer); bigShoutTimer = null; }
    var el = $("big-shout");
    if (el) el.classList.remove("show");
  }

  var toastTimer = null;
  function toast(text) {
    var el = $("game-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "game-toast";
      el.className = "game-toast";
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.toggle("ending", !!$("screen-ending").classList.contains("active"));
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  var bubbleTimers = {};
  function say(who, text) {
    if (!text) return;
    if (who === "teacher") {
      var tb = $("teacher-bubble");
      if (!tb) return;
      tb.textContent = text;
      tb.classList.remove("pop");
      void tb.offsetWidth;
      tb.classList.add("pop");
      return;
    }
    var bubble = $("bubble-" + who);
    if (!bubble) return;
    bubble.textContent = text;
    bubble.classList.add("show");
    var stu = $("stu-" + who);
    if (stu) {
      stu.classList.remove("highlight");
      void stu.offsetWidth;
      stu.classList.add("highlight");
    }
    if (bubbleTimers[who]) clearTimeout(bubbleTimers[who]);
    bubbleTimers[who] = setTimeout(function () {
      bubble.classList.remove("show");
      if (stu) stu.classList.remove("highlight");
    }, 3400);
  }
  function setTeacherState(text, alert) {
    var el = $("teacher-state");
    if (el) el.textContent = text;
    var fig = $("teacher-figure");
    if (fig) fig.classList.toggle("alert", !!alert);
  }
  function flashClassroom() {
    var c = $("classroom");
    if (!c) return;
    c.classList.remove("alert-mode");
    void c.offsetWidth;
    c.classList.add("alert-mode");
  }
  function sceneBanner(text) { var b = $("scene-banner"); if (b) b.textContent = text; }

  var lastHotState = false;
  function updateHUD() {
    if (!S) return;
    var subj = subjectNow();
    var subjectKey = subjectKeyAt(S.day, S.period);
    var musicNow = subjectKey === "music";
    var bioNow = subjectKey === "biology";
    var tKey = teacherKeyFor(subjectKey);
    $("hud-day").textContent = weekdayName(S.day);
    $("hud-period").textContent = "第 " + (S.period + 1) + " 节 · " + subj.name;
    $("board-title").textContent = subj.boardTitle;
    $("board-day").textContent = weekdayName(S.day);
    $("board-text").textContent = subj.boardMain;
    $("board-sub").textContent = subj.boardSub;
    $("board-doodle").textContent = subj.boardDoodle;
    $("teacher-name").textContent = CHARS[tKey].name;
    var headEl = document.querySelector("#teacher-figure .teacher-head");
    if (headEl) headEl.textContent = CHARS[tKey].emoji;
    $("teacher-figure").classList.toggle("music", musicNow);
    $("teacher-figure").classList.toggle("feng", bioNow);
    $("classroom").classList.toggle("music-class", musicNow);
    $("classroom").classList.toggle("bio-class", bioNow);
    $("name-player").textContent = S.name;
    $("val-focus").textContent = S.focus;
    $("bar-focus").style.width = S.focus + "%";
    $("bar-focus").classList.toggle("low", S.focus < 30);
    $("val-study").textContent = S.study;
    $("val-money").textContent = S.allowance;
    $("val-disc").textContent = S.discipline;
    $("bar-disc").style.width = clamp(S.discipline, 0, 100) + "%";
    var d = S.discipline;
    $("bar-disc").classList.toggle("warm", d >= 60 && d < CFG.DISCIPLINE_THRESHOLD);
    $("bar-disc").classList.toggle("hot", d >= CFG.DISCIPLINE_THRESHOLD);
    $("bar-disc").parentNode.classList.toggle("hot", d >= CFG.DISCIPLINE_THRESHOLD);
    var alertEl = $("disc-alert");
    alertEl.classList.remove("warn", "hot");
    if (d >= CFG.DISCIPLINE_THRESHOLD) {
      alertEl.classList.add("hot");
      alertEl.textContent = "🚨 已过线！下节课前要留堂了！";
    } else if (d >= 60) {
      alertEl.classList.add("warn");
      alertEl.textContent = "⚠️ 黄老师" + (musicNow ? "（隔壁班主任）" : "") + "已经盯着我们班了";
    } else {
      alertEl.textContent = "✅ 纪律在线内";
    }
    $("val-warnings").textContent = "本节被点名 " + S.classCaught + " 次";
    AFFECTION_KEYS.forEach(function (k) {
      var sc = $("score-" + k);
      if (sc) sc.textContent = S.affection[k];
      var el = $("hud-aff-" + k);
      if (el) el.textContent = S.affection[k];
      var ab = $("bar-aff-" + k);
      if (ab) ab.style.width = clamp(S.affection[k], 0, 100) + "%";
      var ov = $("ov-val-" + k);
      if (ov) ov.textContent = S.affection[k];
      var ob = $("ov-bar-" + k);
      if (ob) ob.style.width = clamp(S.affection[k], 0, 100) + "%";
    });

    // 飘红提示
    var hot = d >= CFG.DISCIPLINE_THRESHOLD;
    if (hot && !lastHotState) flashClassroom();
    lastHotState = hot;

    // buff / 道具
    var row = $("hud-buffs");
    if (row) {
      row.innerHTML = "";
      function chip(text, cls, title) {
        var c = document.createElement("span");
        c.className = "buff-chip" + (cls ? " " + cls : "");
        c.textContent = text;
        if (title) c.title = title;
        row.appendChild(c);
      }
      if (S.buffs.vibe) chip("⚡ 下窗口收益 +50%", "", "陈弘政的大屏 vibe coding 成功：下一行动窗口的收益提升 50%");
      if (S.buffs.luck) chip("🍀 下窗口学习/摸鱼 +5", "", "抽卡出金：下一行动窗口的记笔记/摸鱼额外 +5");
      if (S.tokenReady) chip("🎫 令牌生效：记笔记 +50% ×" + S.items.token, "", ITEMS.token.desc);
      else if (S.items.token > 0) chip("🎫 白嫖令牌 ×" + S.items.token, "", ITEMS.token.desc);
      if (S.items.charm > 0) chip("🧸 护身符 ×" + S.items.charm, "", ITEMS.charm.desc);
      if (S.items.mouse > 0) chip("🖱️ 备用鼠标 ×" + S.items.mouse, "", ITEMS.mouse.desc);
      if (S.items.homework > 0) chip("📒 艾斯冯的作业本 ×" + S.items.homework, "", ITEMS.homework.desc);
      if (S.items.voucher > 0) {
        var vb = document.createElement("button");
        vb.type = "button";
        vb.className = "buff-chip item-use";
        vb.textContent = "🎤 点歌券 ×" + S.items.voucher + " · 点击使用";
        vb.title = ITEMS.voucher.desc;
        vb.id = "btn-use-voucher";
        vb.addEventListener("click", function () { useVoucher(); });
        row.appendChild(vb);
      }
      if (S.lectureDay === S.day) chip("📢 留堂余威：今日回专注减半", "bad", "昨天纪律爆表欠下的留堂：当天所有“恢复专注”效果减半");
      if (S.coverActive) chip("🛡️ 掩护生效：本窗口回马枪落空", "good", "有人帮你打了掩护，黄老师这个窗口不会回马枪");
      if (S.classSubject === "music") chip("🎹 音乐课：下课后还有 3 个拖堂回合", "", "音乐老师 100% 拖堂，每个回合 15 秒");
      else if (S.classSubject === "biology") {
        if (S.phase === "stand" || S.phase === "bio-detain") chip("🧬 冯老师：全班起立！答对才能坐下", "bad", "纪律已过 60 线，冯老师让全班站起来，回答生物题才能坐下");
        else if (S.discipline >= CFG.STAND_THRESHOLD) chip("🧬 纪律过 60 线：冯老师马上要让全班起立", "bad", "生物课上，纪律达到 60 就会触发全班起立答题");
        else chip("🧬 生物课：下课后 75% 概率拖堂 2 回合", "", "冯老师有 75% 概率拖堂，持续 2 个回合，每回合 15 秒");
      }
    }
    var bombRow = $("hud-bombs");
    if (bombRow) {
      bombRow.innerHTML = "";
      if (S.bombs.length > 0) {
        S.bombs.forEach(function (r, i) {
          var c = document.createElement("span");
          c.className = "bomb-chip";
          c.textContent = "💣 留堂雷 " + (i + 1) + (r ? "：" + r : "");
          c.title = "纪律达到 80 埋下的留堂雷。下一个上学日中午吃饭前，黄老师会找全班算账。";
          bombRow.appendChild(c);
        });
      }
    }
    // 场景里的小角色：张哥光环之类的提示交给气泡与实录
  }

  /* ============================================================
   * 工具对象 g：供 data.js 的 choice.resolve(g) 调用
   * ============================================================ */
  function grantAffection(key, delta, bubble) {
    if (!CHARS[key] || !delta || AFFECTION_KEYS.indexOf(key) === -1) return;
    var before = S.affection[key];
    S.affection[key] = clamp(before + delta, 0, 100);
    var diff = S.affection[key] - before;
    if (diff !== 0) {
      var label = delta > 0 ? "❤️ " + charName(key) + " 好感 +" + diff : "💔 " + charName(key) + " 好感 " + diff;
      fx(label, delta > 0 ? "good" : "bad");
    }
    if (bubble) say(key, bubble);
    checkUnlocks(key);
    updateHUD();
  }

  function changeState(delta) {
    if (!delta) return;
    var notes = [];
    // 先处理纪律（护身符可能抵消一次上涨）
    if (typeof delta.discipline === "number" && delta.discipline !== 0) {
      var dd = delta.discipline;
      if (dd > 0 && S.items.charm > 0) {
        S.items.charm -= 1;
        S.stats.charmUsed += 1;
        S.focus = clamp(S.focus - CFG.WATCH_PENALTY, 0, 100);
        feed("🧸 原味护身符生效：替你挡下了一次纪律 +" + dd + "！不过那股味道让你社死了一下（专注 −" + CFG.WATCH_PENALTY + "）。", "good");
        fx("🧸 护身符挡灾（专注 −5）", "good");
        notes.push("护身符挡下一次纪律上涨");
      } else {
        var dbefore = S.discipline;
        S.discipline = clamp(S.discipline + dd, 0, 100);
        notes.push("纪律 " + fmt(S.discipline - dbefore));
        fx("纪律 " + fmt(S.discipline - dbefore), dd > 0 ? "bad" : "good");
      }
    }
    if (typeof delta.focus === "number" && delta.focus !== 0) {
      var f = delta.focus;
      if (f > 0 && S.lectureDay === S.day) {
        f = Math.max(1, Math.floor(f / 2));
        feed("📢 留堂余威：今天的回专注效果减半。", "info");
      }
      var fbefore = S.focus;
      S.focus = clamp(S.focus + f, 0, 100);
      notes.push("专注 " + fmt(S.focus - fbefore));
      fx("专注 " + fmt(S.focus - fbefore), f > 0 ? "good" : "bad");
    }
    if (typeof delta.study === "number" && delta.study !== 0) {
      var sbefore = S.study;
      S.study = Math.max(0, S.study + delta.study);
      notes.push("学力 " + fmt(S.study - sbefore));
      fx("学力 " + fmt(S.study - sbefore), delta.study > 0 ? "good" : "bad");
    }
    if (typeof delta.allowance === "number" && delta.allowance !== 0) {
      var abefore = S.allowance;
      S.allowance = Math.max(0, S.allowance + delta.allowance);
      notes.push("零花钱 " + fmt(S.allowance - abefore));
      fx("零花钱 " + fmt(S.allowance - abefore), delta.allowance > 0 ? "good" : "bad");
    }
    if (delta.aff) {
      Object.keys(delta.aff).forEach(function (k) { grantAffection(k, delta.aff[k]); });
    }
    if (notes.length > 1) {
      // 单个飘字太多时，实录里补一条汇总，保证变化可追溯
    }
    updateHUD();
  }

  function addBomb(n, reason) {
    var placed = 0;
    for (var i = 0; i < n; i++) {
      if (S.bombs.length >= CFG.MAX_PENDING_BOMBS) {
        feed("💣 留堂雷已经攒到上限（" + CFG.MAX_PENDING_BOMBS + " 颗）了，黄老师懒得再记了。", "info");
        break;
      }
      S.bombs.push(reason || "纪律爆表");
      S.stats.bombs += 1;
      placed += 1;
    }
    if (placed > 0) {
      feed("💣 埋下留堂雷 ×" + placed + "：", "bad");
      var tail = S.bombs[S.bombs.length - 1];
      fx("💣 留堂雷 +" + placed, "bad");
      flashClassroom();
      if (S.day < CFG.DAYS) feed("   黄老师合上纪律本：“明天中午吃饭前，全班留堂十分钟。”", "bad");
      else feed("   黄老师：“下周一中午，我等你们。”（本局结束时会扣分）", "bad");
    }
    updateHUD();
    return placed;
  }

  function markCaught(reason) {
    S.classCaught += 1;
    S.stats.caught += 1;
    S.suspicion = Math.min(CFG.SUSPICION_MAX, S.suspicion + 1);
    S.caughtReasons.push(reason || "");
    feed("👩‍🏫 被黄老师记名（本节第 " + S.classCaught + " 次）：" + (reason || "上课不老实"), "bad");
    updateHUD();
  }

  function checkUnlocks(key) {
    var ch = CHARS[key];
    if (!ch || !ch.secrets) return;
    ch.secrets.forEach(function (sec) {
      if (S.affection[key] >= sec.threshold && S.unlockedSecrets.indexOf(sec.id) === -1) {
        S.unlockedSecrets.push(sec.id);
        var isToken = sec.kind === "token" || (sec.item && sec.threshold >= 80);
        var label = isToken ? "角色信物故事" : "角色故事";
        feed("🎉 解锁了" + ch.name + "的" + label + "《" + sec.title + "》！", "event");
        toast("🎉 解锁" + label + "：《" + sec.title + "》");
        if (sec.item) {
          S.items[sec.item] = (S.items[sec.item] || 0) + 1;
          feed((ITEMS[sec.item].collectible ? "🔖 收藏角色信物：" : "📦 获得道具：") + ITEMS[sec.item].icon + "【" + ITEMS[sec.item].name + "】——" + ITEMS[sec.item].desc, "good");
        }
        updateHUD();
      }
    });
  }

  function makeG() {
    return {
      state: S,
      change: changeState,
      aff: function (key, val, bubble) { grantAffection(key, val, bubble); },
      say: say,
      note: function (text, tone) {
        S.lastNote = text;
        feed(text, tone || "info");
        updateHUD();
      },
      roll: function (p) { return Math.random() < p; },
      grantBuff: function (name) {
        if (name === "vibe") { S.buffs.vibe = true; }
        if (name === "luck") { S.buffs.luck = true; }
        updateHUD();
      },
      giveItem: function (id, n) {
        n = n || 1;
        if (!ITEMS[id]) return;
        S.items[id] = (S.items[id] || 0) + n;
        feed("📦 获得道具：" + ITEMS[id].icon + "【" + ITEMS[id].name + "】——" + ITEMS[id].desc, "good");
        fx("📦 " + ITEMS[id].icon + " " + ITEMS[id].name, "good");
        updateHUD();
      },
      pay: function (n) {
        if (S.allowance < n) return false;
        S.allowance -= n;
        fx("零花钱 −" + n, "bad");
        feed("💰 你花了 " + n + " 零花钱。", "info");
        updateHUD();
        return true;
      },
      addBomb: addBomb,
      markCaught: markCaught,
      bump: function (stat, n) { if (S.stats[stat] !== undefined) S.stats[stat] += n; }
    };
  }

  /* ============================================================
   * 流程：开局 → 一节课（5 个窗口）→ 结算 → 留堂 → 结局
   * ============================================================ */
  function startRun(name) {
    generation++;
    stopTimer();
    stopSinging();
    hideBigShout();
    closeAllModals();
    S = createState(name || "同学");
    inRun = true;
    lastHotState = false;
    lastPlayerName = S.name;
    try { localStorage.setItem("classroom_survival_last_name", S.name); } catch (e) { /* ignore */ }
    clearFeed();
    $("name-player").textContent = S.name;
    $("fx-layer").innerHTML = "";
    ALL_STUDENTS.forEach(function (k) {
      var b = $("bubble-" + k);
      if (b) b.classList.remove("show");
      var s = $("stu-" + k);
      if (s) s.classList.remove("highlight", "acting");
    });
    showScreen("screen-game");
    $("detain-panel").classList.add("hidden");
    updateHUD();
    startPeriod();
  }

  function startPeriod() {
    if (!inRun) return;
    generation++;
    stopTimer();
    stopSinging();
    S.windowIndex = 0;
    S.classSubject = subjectKeyAt(S.day, S.period);
    S.detain = null;
    S.musicDetainDone = false;
    S.musicShares = 0;
    S.classCaught = 0;
    S.caughtReasons = [];
    S.suspicion = 0;
    S.classEventsUsed = [];
    S.lastEventId = "";
    S.buffs.vibe = false;
    S.buffs.luck = false;
    S.coverNext = false;
    S.coverActive = false;
    S.currentEvent = null;
    S.lastNote = "";
    S.standDone = false;
    S.stand = null;
    S.fengDetainRolled = false;
    S.fengDetain = null;
    S.fengDetainDone = false;
    S.fengDetainRound = 0;
    S.fengDetainTotal = 0;
    standFlow = null;
    S.classStart = { study: S.study, focus: S.focus, discipline: S.discipline };
    S.dictation = null;
    if (S.classSubject === "english" && rollDictation()) S.dictation = buildDictation();
    S.phase = "intro";
    clearFeed();
    resetBubblesForNewClass();
    var subj = CFG.SUBJECTS[S.classSubject];
    var isMusic = S.classSubject === "music";
    var isBio = S.classSubject === "biology";
    var introSource = isMusic ? window.MUSIC_INTROS : isBio ? window.FENG_INTROS : window.TEACHER_INTROS;
    var introLine = pick(introSource && introSource.length ? introSource : window.TEACHER_INTROS);
    feed("—— " + weekdayName(S.day) + " · 第 " + (S.period + 1) + " 节 " + subj.name + " ——", "event");
    feed((isMusic ? "🎹 " : isBio ? "🧬 " : "👩‍🏫 ") + introLine, "info");
    say("teacher", introLine);
    setTeacherState(teacherIdleState(), false);
    sceneBanner(weekdayName(S.day) + " · 第 " + (S.period + 1) + " 节 " + subj.name);

    // 白嫖令牌：下节课起生效
    if (S.items.token > 0 && !S.tokenReady) {
      S.tokenReady = true;
      feed("🎫 白嫖令牌生效：本节第一次“记笔记”学力 +50%。", "good");
    }

    // 张哥的邋遢光环
    if (S.focus > 0) {
      var fBefore = S.focus;
      S.focus = clamp(S.focus + CFG.AURA_FOCUS_PENALTY, 0, 100);
      if (S.focus !== fBefore) {
        feed("🐻 张哥的邋遢光环：" + pick(window.TEACHER_AURA_LINES) + " 专注 −" + (fBefore - S.focus) + "。", "bad");
        fx("张哥光环：专注 −" + (fBefore - S.focus), "bad");
      }
      say("zhang", pick(["沐浴露？那是什么？", "这件睡衣还能穿一个月！", "谁看见我的兽装尾巴了？"]));
    }

    // 清空旧面板
    $("event-panel").classList.add("hidden");
    $("action-panel").classList.add("hidden");
    $("detain-panel").classList.add("hidden");
    $("submenu").classList.add("hidden");
    $("action-panel").classList.remove("sub-open");
    $("event-choices").innerHTML = "";
    $("action-grid").innerHTML = "";
    showWait(isMusic ? "音乐老师坐到钢琴前，教室里慢慢安静下来……"
      : isBio ? "冯老师抱着细胞模型走进教室，把纪律本放在讲台上……"
      : "黄老师走进教室，把课本往讲台上一放……");
    $("turn-title").textContent = "上课铃响了";
    $("turn-dot").className = "turn-dot wait";
    $("turn-step").textContent = "0 / " + CFG.WINDOW_COUNT;
    updateHUD();
    updateTimerUI();
    // 嘉欣的课间催作业：每节课前 100% 开嗓，整个走廊都听得见。
    schedule(900, function () {
      if (S.phase !== "intro") return;
      var shout = pick(window.JIAXIN_SHOUT_LINES || ["作——业——！"]);
      say("jiaxin", shout);
      feed("📢 嘉欣又开嗓了：" + shout, "info");
      showBigShout(shout, CFG.BIG_SHOUT_MS);
    });
    schedule(CFG.INTRO_MS, function () {
      if (S.classSubject === "biology" && maybeBioStand(0)) return;
      beginWindow(0);
    });
  }

  // 新一节课只清掉上节课的气泡与高亮；学生台词改为真有事发生时再说，保持界面干净。
  function resetBubblesForNewClass() {
    ALL_STUDENTS.forEach(function (k) {
      if (bubbleTimers[k]) { clearTimeout(bubbleTimers[k]); bubbleTimers[k] = null; }
      var b = $("bubble-" + k);
      if (b) b.classList.remove("show");
      var s = $("stu-" + k);
      if (s) s.classList.remove("highlight", "acting");
    });
    setTeacherState(teacherIdleState(), false);
  }

  function schedule(ms, fn) {
    var gen = generation;
    return setTimeout(function () {
      if (gen !== generation || !inRun) return;
      fn();
    }, Math.max(0, ms / SPEED));
  }

  function showWait(text) {
    $("wait-panel").classList.remove("hidden");
    $("wait-text").textContent = text;
  }
  function showPanel(which) {
    $("event-panel").classList.toggle("hidden", which !== "event");
    $("action-panel").classList.toggle("hidden", which !== "action");
    $("wait-panel").classList.toggle("hidden", which !== "wait");
    $("detain-panel").classList.toggle("hidden", which !== "detain");
  }

  // 抽牌权重：普通牌 1；A02《艾文昊全家之歌》基础 3，纪律≥60 时再加 3。
  function eventWeight(ev) {
    var base = (CFG.EVENT_WEIGHTS && CFG.EVENT_WEIGHTS[ev.id]) || 1;
    if (ev.id === "A02" && S.discipline >= 60) base += Number(CFG.SINGING_EXTRA_WEIGHT) || 0;
    return Math.max(0, base);
  }
  function pickWeighted(list) {
    if (!list || list.length === 0) return null;
    var total = 0;
    for (var i = 0; i < list.length; i++) total += eventWeight(list[i]);
    if (!(total > 0)) return pick(list);
    var roll = Math.random() * total;
    for (var j = 0; j < list.length; j++) {
      roll -= eventWeight(list[j]);
      if (roll < 0) return list[j];
    }
    return list[list.length - 1];
  }

  function pickEvent() {
    // 第一节英语课：保证原三位活宝各登场一次；第一节音乐课：保证两只音乐老师事件都出现。
    var firstEng = null, firstMus = null, firstBio = null;
    for (var d = 0; d < CFG.DAYS; d++) {
      for (var p = 0; p < S.classPlan[d].length; p++) {
        var kind = S.classPlan[d][p];
        if (kind === "english" && !firstEng) firstEng = { day: d + 1, period: p };
        if (kind === "music" && !firstMus) firstMus = { day: d + 1, period: p };
        if (kind === "biology" && !firstBio) firstBio = { day: d + 1, period: p };
      }
    }
    if (firstEng && S.day === firstEng.day && S.period === firstEng.period) {
      var guaranteed = ["Z01", "C01", "A01"];
      var gi = Math.floor(S.windowIndex / 2);
      if (guaranteed[gi] && EVENTS[guaranteed[gi]]) return EVENTS[guaranteed[gi]];
    }
    if (firstMus && S.day === firstMus.day && S.period === firstMus.period) {
      if (S.windowIndex === 0 && EVENTS.M01) return EVENTS.M01;
      if (S.windowIndex === 2 && EVENTS.M02) return EVENTS.M02;
    }
    if (firstBio && S.day === firstBio.day && S.period === firstBio.period) {
      var bioGuaranteed = ["B01", "B02", "B03"];
      var bi = Math.floor(S.windowIndex / 2);
      if (bioGuaranteed[bi] && EVENTS[bioGuaranteed[bi]]) return EVENTS[bioGuaranteed[bi]];
    }
    var all = Object.keys(EVENTS).map(function (k) { return EVENTS[k]; }).filter(function (e) {
      return !e.classes || e.classes.indexOf(S.classSubject) >= 0;
    });
    var cand = all.filter(function (e) { return S.classEventsUsed.indexOf(e.id) === -1 && e.id !== S.lastEventId; });
    if (cand.length === 0) {
      // 本班内不重复；如果只剩上一次的，就重置已用集合
      S.classEventsUsed = [];
      cand = all.filter(function (e) { return e.id !== S.lastEventId; });
    }
    if (cand.length === 0) cand = all;
    return pickWeighted(cand);
  }

  /* ============================================================
   * 英语听写小游戏：每节英语课按概率触发。
   * 2 道四选一，每题答对 +2 学力；答错不扣分，不占行动窗口。
   * ============================================================ */
  function shuffleArray(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }
  function rollDictation() {
    var forced = forceNextDictation;
    forceNextDictation = null;
    if (forced === true) return true;
    if (forced === false) return false;
    return Math.random() < (Number(CFG.DICTATION_CHANCE) || 0);
  }
  function buildDictation() {
    var bank = (CFG.DICTATION_BANK || []).slice();
    if (!bank.length) return null;
    var want = Math.max(1, Math.min(bank.length, Number(CFG.DICTATION_WORDS_PER_ROUND) || 2));
    var words = shuffleArray(bank.slice()).slice(0, want);
    var questions = words.map(function (w) {
      var distractors = shuffleArray(bank.filter(function (x) { return x.en !== w.en; })).slice(0, 3);
      var optionWords = shuffleArray([w].concat(distractors));
      return {
        zh: w.zh,
        en: w.en,
        options: optionWords.map(function (x) { return x.en; }),
        answer: optionWords.indexOf(w)
      };
    });
    return {
      words: questions.map(function (q) { return { zh: q.zh, en: q.en }; }),
      options: questions.map(function (q) { return q.options; }),
      answers: questions.map(function (q) { return q.answer; }),
      picks: questions.map(function () { return -1; }),
      submitted: false, correct: 0, gained: 0
    };
  }
  function showDictation() {
    if (!inRun || !S || !S.dictation) return;
    var d = S.dictation;
    var per = Number(CFG.DICTATION_STUDY_PER_WORD) || 2;
    $("dictation-lead").textContent = "黄老师把课本往讲台上一扣：“合上书。随堂听写，两——道——题。”根据中文意思，选出拼写正确的英文。";
    $("dictation-score").textContent = "答对 1 题 学力 +" + per + " · 答错不扣分";
    $("dictation-score").className = "dictation-score";
    var res = $("dictation-result");
    res.hidden = true;
    res.className = "dictation-result";
    res.textContent = "";
    var btn = $("btn-dictation-submit");
    btn.textContent = "交卷";
    btn.disabled = false;
    var list = $("dictation-list");
    list.innerHTML = "";
    d.words.forEach(function (item, qi) {
      var q = document.createElement("div");
      q.className = "dictation-q";
      q.dataset.q = String(qi);
      var head = document.createElement("div");
      head.className = "dictation-q-head";
      var num = document.createElement("span");
      num.className = "dictation-num";
      num.textContent = String(qi + 1);
      var word = document.createElement("span");
      word.className = "dictation-word";
      word.textContent = item.zh;
      var tip = document.createElement("small");
      tip.textContent = "选出正确拼写";
      head.appendChild(num); head.appendChild(word); head.appendChild(tip);
      var opts = document.createElement("div");
      opts.className = "dictation-options";
      d.options[qi].forEach(function (en, oi) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "dictation-opt";
        b.dataset.q = String(qi);
        b.dataset.opt = String(oi);
        var k = document.createElement("span");
        k.className = "opt-key";
        k.textContent = "ABCD".charAt(oi);
        var t = document.createElement("span");
        t.className = "opt-text";
        t.textContent = en;
        b.appendChild(k); b.appendChild(t);
        b.addEventListener("click", function () {
          if (d.submitted) return;
          d.picks[qi] = oi;
          var sibs = opts.querySelectorAll(".dictation-opt");
          for (var i = 0; i < sibs.length; i++) sibs[i].classList.toggle("picked", i === oi);
          res.hidden = true;
        });
        opts.appendChild(b);
      });
      q.appendChild(head); q.appendChild(opts);
      list.appendChild(q);
    });
    openModal("modal-dictation");
  }
  function submitDictation() {
    if (!inRun || !S || !S.dictation || S.dictation.submitted) return;
    var d = S.dictation;
    var res = $("dictation-result");
    for (var i = 0; i < d.picks.length; i++) {
      if (d.picks[i] < 0) {
        res.hidden = false;
        res.className = "dictation-result bad";
        res.textContent = "第 " + (i + 1) + " 题还没选。黄老师敲了敲黑板：“别空着。”";
        return;
      }
    }
    d.submitted = true;
    var per = Number(CFG.DICTATION_STUDY_PER_WORD) || 2;
    var correct = 0;
    var qEls = $("dictation-list").querySelectorAll(".dictation-q");
    for (var qi = 0; qi < d.words.length; qi++) {
      var chosen = d.picks[qi], right = d.answers[qi];
      var got = chosen === right;
      if (got) correct++;
      qEls[qi].classList.add(got ? "right" : "wrong");
      var btns = qEls[qi].querySelectorAll(".dictation-opt");
      for (var b = 0; b < btns.length; b++) {
        btns[b].disabled = true;
        btns[b].classList.toggle("correct", b === right);
        btns[b].classList.toggle("wrong", b === chosen && !got);
      }
    }
    var gained = correct * per;
    S.study += gained;
    d.correct = correct;
    d.gained = gained;
    S.stats.dictations += 1;
    S.stats.dictationQuestions += d.words.length;
    S.stats.dictationCorrect += correct;

    $("dictation-score").className = "dictation-score " + (correct === d.words.length ? "good" : correct === 0 ? "bad" : "");
    $("dictation-score").textContent = "答对 " + correct + " / " + d.words.length + " 题 · 学力 +" + gained;
    res.hidden = false;
    res.className = "dictation-result " + (correct === d.words.length ? "good" : correct === 0 ? "bad" : "soso");
    var verdict;
    if (correct === d.words.length) verdict = "全对！黄老师难得点了点头：“这才像话。”";
    else if (correct === 0) verdict = "全错……黄老师把听写本往讲台上一拍：“下课后来办公室喝茶。”";
    else verdict = "答对 " + correct + " / " + d.words.length + " 题。黄老师哼了一声：“勉强放过你。”";
    res.textContent = verdict + " 学力 +" + gained + "。";
    feed("📝 英语听写：答对 " + correct + " / " + d.words.length + " 题，学力 +" + gained + "。", correct > 0 ? "good" : "bad");
    if (gained > 0) fx("📝 英语听写：学力 +" + gained, "good");
    else fx("📝 英语听写：这题白给了", "bad");
    var btn = $("btn-dictation-submit");
    btn.textContent = "收好卷子，开始上课 ▶";
    btn.disabled = false;
    updateHUD();
  }

  function beginWindow(i) {
    if (!inRun) return;
    // 英语听写插在开场后、第一个窗口前：学生交卷后才开始 15 秒倒计时。
    if (i === 0 && S.phase === "intro" && S.dictation && !S.dictation.submitted) {
      showDictation();
      return;
    }
    // 生物课：纪律过 60 线（或拖堂回合）时，冯老师先让全班起立答题，答完才回到这一窗口。
    if (S.classSubject === "biology" && maybeBioStand(i)) return;
    generation++;
    stopSinging();
    S.windowIndex = i;
    S.resolving = false;
    S.phase = "window";
    S.windowKind = i % 2 === 0 ? "event" : "action";
    S.coverActive = S.coverNext;
    S.coverNext = false;
    S.lastNote = "";
    $("submenu").classList.add("hidden");
    $("action-panel").classList.remove("sub-open");
    $("turn-step").textContent = (i + 1) + " / " + CFG.WINDOW_COUNT;

    if (S.windowKind === "event") {
      var ev = pickEvent();
      S.currentEvent = ev;
      S.classEventsUsed.push(ev.id);
      S.lastEventId = ev.id;
      S.stats.playedCards += 1;
      renderEventWindow(ev);
      $("turn-title").textContent = "突发事件";
      $("turn-dot").className = "turn-dot event";
      showPanel("event");
    } else {
      renderActionGrid();
      $("turn-title").textContent = "行动窗口";
      $("turn-dot").className = "turn-dot";
      var prompts = S.classSubject === "music" ? [
        "音乐老师正在琴凳上翻谱——趁现在，干点什么？",
        "音乐老师转身去调音了。现在，是你的回合。",
        "琴声停下的间隙，教室里安静得能听见铅笔声——你打算怎么用这十几秒？"
      ] : S.classSubject === "biology" ? [
        "冯老师正低头摆弄显微镜——趁现在，干点什么？",
        "冯老师转身去写板书了。现在，是你的回合。",
        "教室里只剩下细胞模型被碰倒的声音……你打算怎么用这十几秒？"
      ] : [
        "黄老师正在黑板上写例句——抓紧时间，干点什么？",
        "黄老师转身去翻教案了。现在，是你的回合。",
        "教室里只有粉笔的声音……你打算怎么用这十几秒？"
      ];
      $("action-prompt").textContent = pick(prompts);
      showPanel("action");
    }
    startTimer(CFG.WINDOW_MS + (S.windowBonusMs || 0), onWindowTimeout);
    S.windowBonusMs = 0;
  }

  /* ---------- 提示里的变量变化：彩色加粗小标签 + 迷你变量条增减预览 ---------- */
  function makeEffectChip(label, rawDelta, ownerName) {
    var n = parseInt(rawDelta.replace(/＋/g, "+").replace(/[−–]/g, "-"), 10) || 0;
    var cls = "", value = null, max = 100, grow = false, targetName = label;
    if (label === "全员好感") {
      cls = "eff-all grad";
    } else if (/好感$/.test(label)) {
      var who = label.slice(0, -2);
      var key = who || ownerName || "";
      var affKeys = { "张哥": "zhang", "陈弘政": "chen", "艾斯贼": "ai", "张艺腾": "yiteng", "嘉欣": "jiaxin" };
      if (affKeys[key]) {
        cls = "eff-" + affKeys[key];
        value = S.affection[affKeys[key]];
        targetName = key + "好感";
      } else {
        cls = "eff-any grad";
      }
    } else if (label === "专注") {
      cls = "eff-focus" + (S.focus < 30 ? " low" : "");
      value = S.focus; targetName = "专注";
    } else if (label === "纪律") {
      cls = "eff-disc" + (S.discipline >= CFG.DISCIPLINE_THRESHOLD ? " hot" : S.discipline >= 60 ? " warm" : "");
      value = S.discipline; targetName = "班级纪律";
    } else if (label === "学力") {
      cls = "eff-study"; value = S.study; max = 60; grow = true;
    } else if (label === "怀疑等级") {
      cls = "eff-susp"; value = S.suspicion; max = CFG.SUSPICION_MAX;
    } else if (label === "零花钱") {
      cls = "eff-cash"; value = S.allowance; max = 100; grow = true;
    } else {
      cls = "eff-any grad";
    }
    if (grow && value !== null) max = Math.max(max, value + Math.max(0, n));
    var cur = value === null ? null : Math.max(0, Math.min(max, value));
    var next = value === null ? null : Math.max(0, Math.min(max, value + n));

    var chip = document.createElement("span");
    chip.className = "eff-chip " + cls + (n < 0 ? " down" : " up");
    if (value !== null) {
      chip.title = targetName + "：" + cur + " → " + next + "（满 " + max + "）";
      if (next === cur && n !== 0) {
        chip.classList.add("capped");
        chip.title += " · 已达上限，不会再" + (n > 0 ? "增加" : "减少");
      }
    } else {
      chip.title = targetName + " " + (n >= 0 ? "+" : "−") + Math.abs(n) + "（按 0–100 预估）";
    }
    var top = document.createElement("span");
    top.className = "eff-top";
    var nameEl = document.createElement("b");
    nameEl.textContent = label;
    var valueEl = document.createElement("strong");
    valueEl.textContent = (n >= 0 ? "+" : "−") + Math.abs(n);
    top.appendChild(nameEl); top.appendChild(valueEl);

    var track = document.createElement("span");
    track.className = "eff-track";
    var base = document.createElement("span");
    base.className = "eff-base";
    var change = document.createElement("span");
    change.className = "eff-change";
    if (value === null) {
      base.style.display = "none";
      change.style.left = "0%";
      change.style.width = Math.min(100, Math.abs(n) / max * 100) + "%";
    } else {
      var lo = Math.min(cur, next);
      base.style.width = (lo / max * 100) + "%";
      change.style.left = (lo / max * 100) + "%";
      change.style.width = (Math.abs(next - cur) / max * 100) + "%";
    }
    track.appendChild(base); track.appendChild(change);
    chip.appendChild(top); chip.appendChild(track);
    return chip;
  }

  function renderEffectHint(el, text, ownerName) {
    el.innerHTML = "";
    if (!text) return;
    // 以“·”分段，每段做成不可拆开的整体，避免自适应时把间隔点单独甩到行尾。
    // 段内只把“变量名 + 带符号数字”做成变量条，其余风险说明原样保留为加粗文字。
    var parts = text.split(/\s*·\s*/);
    for (var p = 0; p < parts.length; p++) {
      var partEl = document.createElement("span");
      partEl.className = "eff-part";
      var part = parts[p];
      var pattern = /(全员好感|(?:张哥|陈弘政|艾斯贼|张艺腾|嘉欣|该同学|对方|同桌)?好感|专注|纪律|学力|怀疑等级|零花钱)\s*([+＋\-−–]\d+)/g;
      var last = 0, m;
      while ((m = pattern.exec(part)) !== null) {
        if (m.index > last) partEl.appendChild(document.createTextNode(part.slice(last, m.index)));
        partEl.appendChild(makeEffectChip(m[1], m[2], ownerName));
        last = pattern.lastIndex;
      }
      if (last < part.length) partEl.appendChild(document.createTextNode(part.slice(last)));
      el.appendChild(partEl);
    }
  }

  function renderEventWindow(ev) {
    var owner = CHARS[ev.owner];
    $("event-icon").textContent = ev.icon;
    $("event-owner").textContent = "突发事件 · " + owner.emoji + " " + owner.name + " · " + owner.role;
    $("event-title").textContent = ev.title;
    $("event-desc").textContent = ev.desc;
    var wrap = $("event-choices");
    wrap.innerHTML = "";
    var g = makeG();
    ev.choices.forEach(function (c, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn" + (c.tone === "good" ? " good" : c.tone === "danger" ? " danger" : "");
      btn.dataset.index = String(idx);
      var key = document.createElement("span");
      key.className = "choice-key";
      key.textContent = String(idx + 1);
      var txt = document.createElement("span");
      txt.className = "choice-text";
      var b = document.createElement("b");
      b.textContent = c.label;
      var hint = document.createElement("span");
      hint.className = "choice-hint";
      txt.appendChild(b);
      txt.appendChild(hint);
      btn.appendChild(key);
      btn.appendChild(txt);
      renderEffectHint(hint, c.hint || "", owner.name);
      var disabled = false;
      if (typeof c.disabled === "function") { try { disabled = !!c.disabled(g); } catch (e) { disabled = false; } }
      if (disabled) {
        btn.disabled = true;
        if (c.disabledHint) renderEffectHint(hint, c.disabledHint, owner.name);
      }
      btn.addEventListener("click", function () { chooseEventOption(idx); });
      wrap.appendChild(btn);
    });
    var ownerStudent = $("stu-" + ev.owner);
    if (ownerStudent) {
      ownerStudent.classList.add("highlight");
      setTimeout(function () { if (ownerStudent) ownerStudent.classList.remove("highlight"); }, 1200);
    }
    var ob = $("bubble-" + ev.owner);
    if (ev.owner === "music") {
      say("teacher", ev.icon + " " + ev.title);
    } else if (ob) {
      ob.textContent = ev.icon + " " + ev.title;
      ob.classList.add("show");
      if (bubbleTimers[ev.owner]) clearTimeout(bubbleTimers[ev.owner]);
      bubbleTimers[ev.owner] = setTimeout(function () { if (ob) ob.classList.remove("show"); }, 3000);
    }
    if (ev.id === "A02") startSinging();
  }

  function chooseEventOption(idx) {
    if (!inRun || S.phase !== "window" || S.windowKind !== "event" || S.resolving || !timerActive) return;
    var ev = S.currentEvent;
    if (!ev) return;
    var c = ev.choices[idx];
    if (!c) return;
    var g = makeG();
    if (typeof c.disabled === "function" && c.disabled(g)) return;
    stopTimer();
    // 让艾斯贼闭嘴那一项要真的把录音停掉。
    if (ev.id === "A02" && idx === 1) stopSinging();
    S.resolving = true;
    var btns = $("event-choices").querySelectorAll("button");
    for (var i = 0; i < btns.length; i++) btns[i].disabled = true;
    S.lastNote = "";
    try {
      c.resolve(g);
    } catch (err) {
      console.error("[教室生存] 事件处理出错：", err);
      feed("（这段剧情好像卡了一下……）", "info");
    }
    if (!S.lastNote) S.lastNote = "你做出了选择。";
    finishWindow();
  }

  var ACTION_HINTS = {
    cover: "该同学好感 +10 · 下窗口回马枪落空",
    study: "专注 −5 · 学力 +8（专注<30 时减半）",
    slack: "专注 +10 · 纪律 +5 · 有回马枪风险",
    talk: "纪律 +12 · 同桌好感 +10 · 有回马枪风险",
    report: "纪律 −10 · 该同学好感 −15",
    perform: "学力 +5 · 怀疑等级 −1"
  };

  function renderActionGrid() {
    var wrap = $("action-grid");
    wrap.innerHTML = "";
    ACTIONS.forEach(function (a, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "act-btn" + (a.risky ? " risky" : "");
      btn.dataset.action = a.id;
      var ico = document.createElement("span");
      ico.className = "act-ico";
      ico.textContent = a.icon;
      var txt = document.createElement("span");
      txt.className = "act-txt";
      var b = document.createElement("b");
      b.appendChild(ico);
      b.appendChild(document.createTextNode((idx + 1) + ". " + a.label));
      var em = document.createElement("em");
      renderEffectHint(em, ACTION_HINTS[a.id] || a.hint, null);
      txt.appendChild(b); txt.appendChild(em);
      btn.appendChild(txt);
      btn.addEventListener("click", function () {
        if (a.needsTarget) showSubmenu(a.id);
        else chooseBasicAction(a.id);
      });
      wrap.appendChild(btn);
    });
  }

  function showSubmenu(actionId) {
    if (!inRun || S.phase !== "window" || S.windowKind !== "action" || S.resolving || !timerActive) return;
    var a = ACTIONS.filter(function (x) { return x.id === actionId; })[0];
    if (!a) return;
    var menu = window.BASE_SUBMENUS[actionId];
    if (!menu) return;
    $("submenu-title").textContent = menu.title;
    renderEffectHint($("submenu-hint"), menu.hint, null);
    var list = $("submenu-list");
    list.innerHTML = "";
    OWNERS.forEach(function (key, idx) {
      var ch = CHARS[key];
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sub-item";
      btn.dataset.target = key;
      var ava = document.createElement("span");
      ava.className = "sub-ava";
      ava.textContent = ch.emoji;
      var nm = document.createElement("span");
      nm.textContent = (idx + 1) + ". " + ch.name + "（" + ch.role + "）";
      var sm = document.createElement("small");
      sm.textContent = "好感 " + S.affection[key];
      btn.appendChild(ava); btn.appendChild(nm); btn.appendChild(sm);
      btn.addEventListener("click", function () { chooseBasicAction(actionId, key); });
      list.appendChild(btn);
    });
    $("submenu").classList.remove("hidden");
    $("action-panel").classList.add("sub-open");
  }

  function hideSubmenu() {
    $("submenu").classList.add("hidden");
    $("action-panel").classList.remove("sub-open");
  }

  /* 回马枪判定；返回 true 表示被抓住（本次行动收益取消） */
  function patrolCheck(reason) {
    var tn = teacherNameNow();
    var p = CFG.PATROL_CHANCE + S.suspicion * CFG.PATROL_PER_SUSPICION;
    if (Math.random() >= p) return false;
    if (S.coverActive) {
      feed("🛡️ " + tn + "突然回头——但你早有准备（帮人打掩护留下的好名声），她只是扫了你一眼就走了。", "good");
      fx("🛡️ 掩护生效", "good");
      say("teacher", "嗯……好像没什么事。继续上课。");
      return false;
    }
    if (S.items.mouse > 0) {
      S.items.mouse -= 1;
      S.stats.mouseUsed += 1;
      feed("🖱️ 备用鼠标生效：你双击了两下，" + tn + "盯着屏幕看了半天，忘了刚才要说什么。回马枪落空！", "good");
      fx("🖱️ 备用鼠标救命", "good");
      say("teacher", "咦？刚才那个窗口是什么？……算了，继续。");
      updateHUD();
      return false;
    }
    // 被点名
    S.stats.patrolCaught += 1;
    say("teacher", pick([
      "回马枪！" + S.name + "，你以为我转过身就看不见了？",
      "我就知道。" + S.name + "，站起来说一下刚才讲到哪了。",
      "抓到了。" + S.name + "，下课来我办公室。"
    ]));
    setTeacherState("回马枪！", true);
    flashClassroom();
    S.coverActive = false;
    var beforeD = S.discipline;
    changeState({ focus: -10, discipline: 15 });
    markCaught(reason);
    feed("💥 回马枪命中：专注 −10 · 纪律 " + fmt(S.discipline - beforeD) + "。这次行动的收益被取消了。", "bad");
    setTeacherState("正在盯你", true);
    setTimeout(function () { if (inRun) setTeacherState(isMusicClass() ? "随时拖堂" : "巡视中", false); }, 2600 / SPEED);
    return true;
  }

  function applyGainFocus(base) {
    var gain = base;
    if (S.tokenReady === true && false) { /* 令牌只作用于记笔记 */ }
    if (S.buffs.vibe) gain = Math.round(gain * 1.5);
    if (S.buffs.luck) gain += 5;
    return gain;
  }

  function chooseBasicAction(actionId, target) {
    if (!inRun || S.phase !== "window" || S.windowKind !== "action" || S.resolving || !timerActive) return;
    var a = ACTIONS.filter(function (x) { return x.id === actionId; })[0];
    if (!a) return;
    if (a.needsTarget) {
      if (!target || OWNERS.indexOf(target) === -1) { showSubmenu(actionId); return; }
    }
    stopTimer();
    S.resolving = true;
    hideSubmenu();
    var g = makeG();
    S.lastNote = "";

    if (actionId === "study") {
      var gain = 8;
      var parts = [];
      if (S.tokenReady) {
        gain = Math.round(gain * 1.5);
        S.tokenReady = false;
        S.items.token -= 1;
        parts.push("🎫 白嫖令牌生效：学力 +50%");
        feed("🎫 白嫖令牌消耗：第一次记笔记的学力 +50%。", "good");
      }
      gain = applyGainFocus(gain);
      if (S.focus < 30) {
        gain = Math.max(1, Math.floor(gain / 2));
        parts.push("专注不足 30，学力减半");
      }
      changeState({ focus: -CFG.STUDY_FOCUS_COST, study: gain });
      feed("✏️ 你低头奋笔疾书，把黑板上的重点抄了下来。学力 +" + gain + (parts.length ? "（" + parts.join("；") + "）" : "") + "。", "good");
      S.lastNote = "✏️ 记笔记：专注 −" + CFG.STUDY_FOCUS_COST + "，学力 +" + gain + "。";
      say("player", pick(["这题重点，记下来。", "have + done……记住了。", "稳住，我在学习。"]));
    } else if (actionId === "slack") {
      var caught = patrolCheck("摸鱼被回马枪抓个正着");
      if (!caught) {
        var sg = applyGainFocus(CFG.SLACK_FOCUS_GAIN);
        changeState({ focus: sg, discipline: CFG.SLACK_DISCIPLINE_COST });
        feed("🐟 你撑着下巴望向窗外，顺便和路过的风对了对眼神。专注 +" + sg + " · 纪律 +" + CFG.SLACK_DISCIPLINE_COST + "。", "info");
        S.lastNote = "🐟 摸鱼成功：专注 +" + sg + " · 纪律 +" + CFG.SLACK_DISCIPLINE_COST + "。";
        say("player", pick(["好想回宿舍睡觉……", "窗外的云真白啊。", "这节课怎么这么长。"]));
      } else {
        S.lastNote = "💥 摸鱼被回马枪抓了个正着：专注 −10 · 纪律 +15，这次没摸成。";
      }
    } else if (actionId === "talk") {
      var caughtTalk = patrolCheck("和" + charName(target) + "讲话被回马枪抓个正着");
      changeState({ discipline: 12 });
      if (!caughtTalk) {
        grantAffection(target, 10, pick({
          zhang: ["嘿嘿，你也觉得我睡衣好看？", "下课一起回宿舍啊！"],
          chen: ["我教你一手 vibe coding？", "看这个大屏，帅不帅？"],
          ai: ["你也玩？那我们是好兄弟了！", "今晚卡池更新，冲不冲？"],
          yiteng: ["你也想读下一章？下课借你！", "这条蓝色内裤，可是限量款。"],
          jiaxin: ["算你识相，作业交得挺快嘛。", "这还差不多，下次收作业先收你的。"]
        }[target]));
        feed("💬 你凑过去和" + charName(target) + "小声聊了几句。" + charName(target) + "好感 +10 · 纪律 +12。", "info");
        S.lastNote = "💬 和" + charName(target) + "讲话：其好感 +10 · 纪律 +12。";
        say("player", pick(["哎，下课一起去小卖部？", "你昨晚几点睡的？", "这题你听懂了没？"]));
      } else {
        S.lastNote = "💥 讲话被回马枪抓包：纪律又 +15、专注 −10，好感没涨成。";
      }
    } else if (actionId === "cover") {
      S.coverNext = true;
      S.stats.covers += 1;
      grantAffection(target, 10, pick({
        zhang: ["好兄弟！下次我分你半块……哦不，半张纸。", "有你在我就不慌了。"],
        chen: ["够意思，下次我写个脚本罩着你。", "兄弟，回头教你白嫖 token。"],
        ai: ["你是我异父异母的亲兄弟！", "就冲这个，下次出金分你一半！"],
        yiteng: ["够义气！这本小说先给你看。", "下次我把战袍也借你穿一天……如果你敢的话。"],
        jiaxin: ["行啊，以后收作业我晚点喊你。", "哼，算你有点良心，这个给你颗润喉糖。"]
      }[target]));
      feed("🛡️ 你朝" + charName(target) + "使了个眼色，替对方挡住了老师的视线。其好感 +10；下一个窗口的回马枪对你无效。", "good");
      S.lastNote = "🛡️ 帮" + charName(target) + "打掩护：其好感 +10，下一窗口回马枪对你落空。";
      say("teacher", "我怎么觉得刚才那边有点不对劲……");
    } else if (actionId === "report") {
      changeState({ discipline: -10 });
      S.stats.reports += 1;
      grantAffection(target, -15, pick({
        zhang: ["你……你竟然举报我！", "绝交！这周不跟你说话了！"],
        chen: ["好啊，背刺我是吧。", "行，下次别想抄我笔记。"],
        ai: ["我的护盾没了……你赔我！", "叛徒！我记你一輩子！"],
        yiteng: ["你居然举报我……小说不借你了！", "绝交！蓝色战袍不给你摸了！"],
        jiaxin: ["好啊，你敢告我的状！以后作业我先查你！", "行，你等着，明天收作业我喊最大声！"]
      }[target]));
      feed("🚨 你举起手：“老师，" + charName(target) + "在底下搞小动作！”老师满意地走去处理：纪律 −10，" + charName(target) + "好感 −15。", "info");
      say("teacher", pick(["反映情况可以，但同学之间要互助。", "嗯，知道了。" + charName(target) + "，注意点。", "我看见了，不用你说。"]));
      S.lastNote = "🚨 举报" + charName(target) + "：纪律 −10，其好感 −15。";
    } else if (actionId === "perform") {
      changeState({ study: 5 });
      var dSusp = 0;
      if (S.suspicion > 0) { S.suspicion -= 1; dSusp = 1; }
      feed("🙋 你主动举手回答了老师的提问。学力 +5，怀疑等级 −" + dSusp + "。", "good");
      say("teacher", pick(S.classSubject === "music"
        ? ["音准不错。坐下吧。", "嗯，耳朵很灵。", "终于有人认真听讲了。"]
        : ["Very good. Sit down, please.", "嗯，回答得不错。", "不错，这才像个学生的样子。"]));
      say("player", pick(["I have finished my homework!", "（自信地站起来）", "这题我会！"]));
      S.lastNote = "🙋 主动表现：学力 +5，怀疑等级 −" + dSusp + "。";
    } else {
      S.lastNote = "你做了点什么，但好像什么也没发生。";
    }
    updateHUD();
    finishWindow();
  }

  function onWindowTimeout() {
    if (!inRun || S.phase !== "window" || S.resolving) return;
    S.resolving = true;
    S.stats.timeouts += 1;
    changeState({ focus: -3 });
    feed("💤 你走神了……等你回过神来，时间已经溜走了。专注 −3。", "info");
    say("teacher", pick(window.TEACHER_IDLE_LINES));
    S.lastNote = "💤 倒计时结束，你走神了：专注 −3。";
    finishWindow();
  }

  function finishWindow() {
    if (!inRun) return;
    if (S.windowKind === "action") {
      S.buffs.vibe = false;
      S.buffs.luck = false;
    }
    S.phase = "pause";
    stopTimer();
    var msg = S.lastNote || "这一回合结束了。";
    showPanel("wait");
    showWait(msg);
    updateHUD();
    var isLast = S.windowIndex >= CFG.WINDOW_COUNT - 1;
    S.windowIndex = S.windowIndex; // 保留索引用于显示
    $("turn-title").textContent = isLast ? "马上要下课了……" : "等待几秒，继续上课……";
    $("turn-dot").className = "turn-dot wait";
    schedule(CFG.RESULT_PAUSE_MS, function () {
      if (isLast) {
        if (S.classSubject === "biology" && maybeBioStand(S.windowIndex + 1)) return;
        endPeriod();
      }
      else beginWindow(S.windowIndex + 1);
    });
  }

  function endPeriod() {
    if (!inRun) return;
    stopTimer();
    stopSinging();
    S.phase = "settle";
    S.resolving = true;
    S.stats.classes += 1;
    var disAt = S.discipline;
    var bombPlaced = false;
    if (S.discipline >= CFG.DISCIPLINE_THRESHOLD) {
      var before = S.bombs.length;
      addBomb(1, "第 " + S.day + " 天第 " + (S.period + 1) + " 节 · 纪律 " + S.discipline);
      bombPlaced = S.bombs.length > before;
    }
    var watch = false;
    if (S.classCaught >= 2) {
      if (S.items.homework > 0) {
        S.items.homework -= 1;
        S.stats.homeworkUsed += 1;
        feed("📒 艾斯冯的作业本自动上交：你的字迹工整得让黄老师消了气——免于被记“重点关注”。", "good");
        fx("📒 作业本挡下重点关注", "good");
      } else {
        watch = true;
        S.watchNotes += 1;
        S.stats.watch += 1;
      }
    }
    var quote;
    if (bombPlaced) quote = pick(window.TEACHER_SETTLE_LINES.bomb);
    else if (watch) quote = pick(window.TEACHER_SETTLE_LINES.watch);
    else quote = pick(window.TEACHER_SETTLE_LINES.clear);

    // 下课后纪律部分回落
    var after = Math.max(CFG.DISCIPLINE_MIN_AFTER_CLASS, disAt - CFG.DISCIPLINE_RECOVER);
    S.discipline = after;
    S.lectureDayResetCheck = S.lectureDay; // 仅记录
    updateHUD();

    $("result-stamp").textContent = bombPlaced ? "又埋雷了" : watch ? "被盯上了" : "平安下课";
    $("result-stamp").className = "result-stamp " + (bombPlaced ? "bad" : watch ? "" : "good");
    $("result-title").textContent = weekdayName(S.day) + " · 第 " + (S.period + 1) + " 节 下课";
    $("result-quote").textContent = quote;

    var lines = $("result-lines");
    lines.innerHTML = "";
    function addLine(label, value, cls) {
      var d = document.createElement("div");
      d.className = "result-line" + (cls ? " " + cls : "");
      var a = document.createElement("span");
      a.textContent = label;
      var b = document.createElement("b");
      b.textContent = value;
      d.appendChild(a); d.appendChild(b);
      lines.appendChild(d);
    }
    var studyGain = S.study - S.classStart.study;
    addLine("📚 本节学力", (studyGain >= 0 ? "+" : "") + studyGain, studyGain > 0 ? "good" : "");
    addLine("😵 当前专注", String(S.focus), S.focus < 30 ? "bad" : "");
    addLine("👩‍🏫 下课纪律", String(disAt), disAt >= CFG.DISCIPLINE_THRESHOLD ? "bad" : "good");
    addLine("📣 本节被点名", S.classCaught + " 次", S.classCaught >= 2 ? "bad" : "");
    addLine("❤️ 同学好感（" + AFFECTION_KEYS.map(function (k) { return CHARS[k].name; }).join(" / ") + "）",
      AFFECTION_KEYS.map(function (k) { return S.affection[k]; }).join(" / "), "wide");

    var next = $("result-next");
    next.innerHTML = "";
    var n1 = document.createElement("div");
    n1.textContent = "下课后纪律回落到 " + after + "（" + teacherNameNow() + "暂时合上了纪律本）。";
    next.appendChild(n1);
    if (bombPlaced) {
      var nb = document.createElement("div");
      nb.innerHTML = "<b>💣 纪律达到 " + CFG.DISCIPLINE_THRESHOLD + "，黄老师合本算账：" + (S.day === CFG.DAYS ? "下周一" : "明天") + "中午吃饭前，全班留堂！</b>";
      next.appendChild(nb);
    }
    if (watch) {
      var nw = document.createElement("div");
      nw.innerHTML = "<b>👀 本节被点名 " + S.classCaught + " 次：你被记入了黄老师的“重点关注”。</b>";
      next.appendChild(nw);
    }
    if (S.items.homework === 0 && S.stats.homeworkUsed > 0 && S.classCaught >= 2) {
      // 作业本已经拦下关注点
    }

    var btn = $("btn-result-continue");
    var lastToday = S.period === periodsToday() - 1;
    if (S.day === CFG.DAYS && lastToday) {
      btn.textContent = "一周结束，看结局 ▶";
    } else if (lastToday) {
      btn.textContent = "进入" + weekdayName(S.day + 1) + " ▶";
    } else {
      btn.textContent = "下一节 ▶";
    }
    openModal("modal-result");
  }

  function onResultContinue() {
    if (!inRun) return;
    if (S.phase !== "settle") return;
    closeModal("modal-result");
    // 音乐课 100% 拖堂：下课后额外进行 3 个“拖堂回合”，再进入下一节。
    if (S.classSubject === "music" && !S.musicDetainDone && Number(CFG.DETAIN_ROUNDS) > 0) {
      startDetain();
      return;
    }
    // 生物课：冯老师有 75% 概率拖堂 2 个回合。
    if (S.classSubject === "biology" && !S.fengDetainDone) {
      if (rollFengDetain()) {
        startBioDetain();
        return;
      }
      S.fengDetainDone = true;
      feed("🧬 冯老师看了一眼挂钟，今天居然准点下课了。", "good");
    }
    advanceAfterClass();
  }

  function advanceAfterClass() {
    if (S.period < periodsToday() - 1) {
      S.period += 1;
      startPeriod();
      return;
    }
    if (S.day < CFG.DAYS) {
      S.day += 1;
      S.period = 0;
      if (S.bombs.length > 0) {
        showLecture();
      } else {
        S.lectureDay = 0;
        startPeriod();
      }
      return;
    }
    showEnding();
  }

  /* ============================================================
   * 生物老师冯老师：拖堂 2 回合 + 纪律过 60 线起立答题
   * ============================================================ */
  function pickBioQuestion() {
    var bank = window.BIO_QUESTIONS || [];
    if (!bank.length) {
      return { q: "细胞进行有氧呼吸的主要场所是？", options: ["线粒体", "叶绿体", "核糖体", "液泡"], answer: 0, tip: "线粒体是有氧呼吸的主要场所。" };
    }
    return bank[Math.floor(Math.random() * bank.length)];
  }

  function rollFengDetain() {
    S.fengDetainRolled = true;
    var forced = forceNextFengDetain;
    forceNextFengDetain = null;
    var yes = forced === true ? true : forced === false ? false
      : Math.random() < (Number(CFG.BIO_DETAIN_CHANCE) || 0.75);
    S.fengDetain = yes;
    S.fengDetainDone = false;
    return yes;
  }

  function maybeBioStand(nextWindow) {
    if (!inRun || !S || S.classSubject !== "biology") return false;
    if (S.phase !== "intro" && S.phase !== "window" && S.phase !== "pause") return false;
    if (S.standDone || S.discipline < CFG.STAND_THRESHOLD) return false;
    generation++;
    stopTimer();
    stopSinging();
    S.standDone = true;
    S.phase = "stand";
    S.stats.bioStands += 1;
    S.stats.bioQuestions += 1;
    S.stand = { kind: "class", q: pickBioQuestion(), picked: -1, submitted: false, nextWindow: nextWindow, correct: false };
    hideSubmenu();
    $("action-panel").classList.remove("sub-open");
    setTeacherState("起立问答中", true);
    say("teacher", pick(window.FENG_STAND_LINES || ["全班起立！答对这道题，才有资格坐下。"]));
    showBigShout("全班起立！答对生物题才能坐下！", CFG.BIG_SHOUT_MS);
    feed("🧬 纪律 " + S.discipline + " 过了 60 线：冯老师让全班站起来，回答生物题才能坐下。", "bad");
    renderStandModal();
    openModal("modal-stand");
    updateHUD();
    return true;
  }

  function startBioDetain() {
    if (!inRun) return;
    generation++;
    stopTimer();
    stopSinging();
    S.phase = "bio-detain";
    S.fengDetainDone = true;
    S.fengDetainRound = 0;
    S.fengDetainTotal = Number(CFG.BIO_DETAIN_ROUNDS) || 2;
    S.stats.fengDetains += 1;
    hideSubmenu();
    $("action-panel").classList.remove("sub-open");
    setTeacherState("拖堂中", true);
    feed("🔔 下课铃响了。冯老师合上教案：“别急，显微镜还没收呢。”——生物课拖堂开始。", "event");
    say("teacher", pick(["别急着跑。再讲两道题，耽误不了你们几分钟。", "铃响了？我这边还没讲完。全都坐好。", "下课铃是学校的，讲台是我的。继续。"]));
    nextBioDetainRound();
  }

  function nextBioDetainRound() {
    if (!inRun) return;
    if (S.fengDetainRound >= S.fengDetainTotal) { endBioDetain(); return; }
    var round = S.fengDetainRound + 1;
    S.fengDetainRound = round;
    S.stats.detainRounds += 1;
    S.stats.bioQuestions += 1;
    S.phase = "bio-detain";
    S.stand = { kind: "bio-detain", q: pickBioQuestion(), picked: -1, submitted: false, round: round, total: S.fengDetainTotal, correct: false };
    setTeacherState("拖堂中", true);
    say("teacher", pick(window.FENG_STAND_LINES || ["全班起立！答对这道题，才有资格坐下。"]));
    showBigShout("全班起立！冯老师拖堂问答 " + round + " / " + S.fengDetainTotal + "！", CFG.BIG_SHOUT_MS);
    renderStandModal();
    openModal("modal-stand");
    updateHUD();
  }

  function endBioDetain() {
    if (!inRun) return;
    generation++;
    stopTimer();
    S.phase = "pause";
    var endLine = pick(window.FENG_DETAIN_END_LINES || ["好了，今天就到这儿。"]);
    say("teacher", endLine);
    feed("🔔 冯老师的拖堂结束：" + endLine, "good");
    fx("🔔 终于真的下课了", "good");
    showPanel("wait");
    showWait("拖堂结束了……" + endLine);
    $("turn-title").textContent = "拖堂结束";
    $("turn-dot").className = "turn-dot wait";
    schedule(650, function () { advanceAfterClass(); });
  }

  function renderStandModal() {
    var st = S.stand;
    if (!st) return;
    var isClass = st.kind === "class";
    $("stand-badge").textContent = isClass ? "🧬 生物课 · 全班起立" : "🧬 冯老师 · 拖堂问答 " + st.round + " / " + st.total;
    $("stand-title").textContent = isClass ? "全班起立！答对才能坐下" : "拖堂加时：起立抢答";
    $("stand-lead").textContent = isClass
      ? "纪律来到了 " + S.discipline + "，已经过了 60 线。冯老师合上书：“全班站起来。答对这道题的人，才有资格坐下。”"
      : "冯老师敲了敲讲台：“别急着坐。拖堂回合 " + st.round + " / " + st.total + "，这道题答对才能坐下。”";
    $("stand-round").textContent = isClass ? "课堂提问" : "拖堂第 " + st.round + " 回合";
    $("stand-question").textContent = st.q.q;
    var box = $("stand-options");
    box.innerHTML = "";
    st.q.options.forEach(function (opt, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "stand-opt";
      b.dataset.i = String(i);
      if (st.submitted) {
        if (i === st.q.answer) b.classList.add("correct");
        if (i === st.picked && i !== st.q.answer) b.classList.add("wrong");
        b.disabled = true;
      } else if (i === st.picked) {
        b.classList.add("picked");
      }
      var letter = document.createElement("span");
      letter.className = "stand-opt-letter";
      letter.textContent = "ABCD".charAt(i);
      var txt = document.createElement("span");
      txt.textContent = opt;
      b.appendChild(letter); b.appendChild(txt);
      b.addEventListener("click", function () {
        if (st.submitted) return;
        st.picked = i;
        renderStandModal();
      });
      box.appendChild(b);
    });
    var res = $("stand-result");
    res.hidden = !st.submitted;
    if (st.submitted) {
      res.className = "stand-result " + (st.correct ? "good" : "bad");
      res.textContent = (st.correct ? "✅ 答对了！" : "❌ 答错了，正确答案是 " + "ABCD".charAt(st.q.answer) + "。")
        + (st.q.tip ? " " + st.q.tip : "")
        + (isClass ? (st.correct ? " 你可以坐下了。" : " 再站一会儿，听冯老师讲完。") : "");
    } else {
      res.textContent = "";
    }
    var btn = $("btn-stand-continue");
    if (!st.submitted) {
      btn.disabled = st.picked < 0;
      btn.textContent = st.picked < 0 ? "请选择一个答案" : "交卷";
    } else {
      btn.disabled = false;
      btn.textContent = isClass ? "坐下，继续上课 ▶"
        : (st.round < st.total ? "下一题，继续站着 ▶" : "坐下，放学 ▶");
    }
  }

  function submitStandAnswer() {
    var st = S.stand;
    if (!inRun || !st || st.submitted || st.picked < 0) return;
    st.correct = st.picked === st.q.answer;
    st.submitted = true;
    var isClass = st.kind === "class";
    if (isClass) {
      if (st.correct) {
        S.stats.bioStandsCorrect += 1;
        S.stats.bioCorrect += 1;
        changeState({ study: 3, focus: 3 });
        say("teacher", pick(window.FENG_ANSWER_RIGHT || ["答对了，坐下吧。"]));
        feed("🧬 起立答题：答对了！学力 +3 · 专注 +3。你可以坐下了。", "good");
      } else {
        changeState({ focus: -3 });
        say("teacher", pick(window.FENG_ANSWER_WRONG || ["答错了，站着听。"]));
        feed("🧬 起立答题：答错了。专注 −3，继续站着听冯老师讲评。", "bad");
      }
    } else {
      if (st.correct) {
        S.stats.bioCorrect += 1;
        changeState({ study: 2, focus: 1 });
        say("teacher", pick(window.FENG_DETAIN_CORRECT_LINES || ["答对了，坐下吧。"]));
        feed("🧬 拖堂起立答题：答对了！学力 +2 · 专注 +1。", "good");
      } else {
        changeState({ focus: -2 });
        say("teacher", pick(window.FENG_DETAIN_WRONG_LINES || ["答错了，站着听。"]));
        feed("🧬 拖堂起立答题：答错了。专注 −2。", "bad");
      }
    }
    updateHUD();
    renderStandModal();
  }

  function onStandContinue() {
    if (!inRun || !S.stand) return;
    var st = S.stand;
    if (!st.submitted) { submitStandAnswer(); return; }
    closeModal("modal-stand");
    if (st.kind === "class") {
      var next = st.nextWindow;
      S.stand = null;
      S.phase = "pause";
      if (next >= CFG.WINDOW_COUNT) endPeriod();
      else beginWindow(next);
    } else {
      var round = st.round, total = st.total;
      S.stand = null;
      if (round < total) nextBioDetainRound();
      else endBioDetain();
    }
  }

  /* ============================================================
   * 音乐课拖堂：下课后 3 个回合，每回合随机请一位同学上台分享
   * ============================================================ */
  function startDetain() {
    if (!inRun) return;
    generation++;
    stopTimer();
    stopSinging();
    S.phase = "detain";
    S.musicDetainDone = true;
    S.detain = { round: 0, called: [], lastCalled: null, total: Number(CFG.DETAIN_ROUNDS) || 3 };
    S.musicDetains += 1;
    hideSubmenu();
    $("action-panel").classList.remove("sub-open");
    setTeacherState("拖堂中", true);
    feed("🔔 下课铃响了。音乐老师按住琴盖：“别急，我们再把这一段听完。”——音乐课拖堂开始。", "event");
    say("teacher", pick(["别急着收书包。下课铃只是我的开场白。", "再留一会儿。接下来请几位同学聊聊音乐鉴赏。", "坐下坐下，铃声响了不代表结束。"]));
    nextDetainRound();
  }

  function nextDetainRound() {
    if (!inRun || S.phase !== "detain" && S.phase !== "pause") return;
    if (!S.detain) return;
    if (S.detain.round >= S.detain.total) { endDetain(); return; }
    var d = S.detain;
    var round = d.round;
    d.round += 1;
    S.stats.detainRounds += 1;
    var pool = ALL_STUDENTS.filter(function (k) { return d.called.indexOf(k) === -1; });
    if (pool.length === 0) { pool = ALL_STUDENTS.slice(); d.called = []; }
    var key = pick(pool);
    d.called.push(key);
    d.lastCalled = key;
    var calledName = key === "player" ? (S.name + "（你）") : charName(key);
    var roleText = key === "player" ? "今天的主角 · 轮到你上台" : (CHARS[key].role + " · 被点名上台");
    $("detain-owner").textContent = "音乐老师 · 拖堂回合 " + (round + 1) + " / " + d.total;
    $("detain-title").textContent = "上台分享音乐鉴赏";
    $("detain-emoji").textContent = key === "player" ? "🙋" : CHARS[key].emoji;
    $("detain-emoji").style.background = key === "player" ? "var(--green)" : (CHARS[key].color || "#ffe6a0");
    $("detain-called-name").textContent = calledName;
    $("detain-called-role").textContent = roleText;
    $("detain-badge").textContent = key === "player" ? "轮到你啦" : "被临时点名";
    var share = pick((window.DETAIN_SHARES && window.DETAIN_SHARES[key]) || ["……我听着呢。"]);
    var point = (window.DETAIN_POINT_LINES && (window.DETAIN_POINT_LINES[round] || window.DETAIN_POINT_LINES[0])) || "来，请这位同学说说感受。";
    $("detain-desc").textContent = "“" + share + "” 音乐老师补了一句：“" + point + "”";
    var wrap = $("detain-choices");
    wrap.innerHTML = "";
    (window.DETAIN_CHOICES || []).forEach(function (c, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn" + (c.tone === "good" ? " good" : c.tone === "danger" ? " danger" : "");
      btn.dataset.index = String(idx);
      var num = document.createElement("span"); num.className = "choice-key"; num.textContent = String(idx + 1);
      var txt = document.createElement("span"); txt.className = "choice-text";
      var b = document.createElement("b"); b.textContent = c.label;
      var hint = document.createElement("span"); hint.className = "choice-hint";
      var hintText = (idx === 0 && key === "player") ? "学力 +3 · 专注 −2" : (c.hint || "");
      renderEffectHint(hint, hintText, key === "player" ? S.name : charName(key));
      txt.appendChild(b); txt.appendChild(hint);
      btn.appendChild(num); btn.appendChild(txt);
      btn.addEventListener("click", function () { chooseDetainChoice(idx); });
      wrap.appendChild(btn);
    });
    if (key !== "player") {
      var stu = $("stu-" + key);
      if (stu) { stu.classList.add("highlight"); setTimeout(function () { stu.classList.remove("highlight"); }, 1400); }
    }
    say("teacher", point);
    if (window.sayJiaxin) { /* no-op: 保留 */ }
    $("turn-title").textContent = "音乐课 · 拖堂回合";
    $("turn-dot").className = "turn-dot event";
    $("turn-step").textContent = (round + 1) + " / " + d.total;
    S.resolving = false;
    showPanel("detain");
    sceneBanner("拖堂回合 " + (round + 1) + " / " + d.total + " · 上台分享");
    updateHUD();
    startTimer(CFG.DETAIN_WINDOW_MS, onDetainTimeout);
    updateTimerUI();
  }

  function chooseDetainChoice(idx) {
    if (!inRun || S.phase !== "detain" || S.resolving || !timerActive || !S.detain) return;
    var c = (window.DETAIN_CHOICES || [])[idx];
    if (!c) return;
    stopTimer();
    S.resolving = true;
    var btns = $("detain-choices").querySelectorAll("button");
    for (var i = 0; i < btns.length; i++) btns[i].disabled = true;
    S.lastNote = "";
    try { c.resolve(makeG()); } catch (err) { console.error("[教室生存] 拖堂事件出错：", err); feed("（拖堂的剧情好像卡了一下……）", "info"); }
    if (!S.lastNote) S.lastNote = "你接住了音乐老师的话。";
    if (S.detain && S.detain.lastCalled && S.detain.lastCalled !== "player") {
      S.musicShares += 1;
      S.stats.shares += 1;
    }
    finishDetainRound();
  }

  function onDetainTimeout() {
    if (!inRun || S.phase !== "detain" || S.resolving || !S.detain) return;
    S.resolving = true;
    S.stats.timeouts += 1;
    changeState({ focus: -2 });
    feed("💤 你张了张嘴，没接上话。音乐老师看了你一眼：“下次认真听。”专注 −2。", "info");
    S.lastNote = "💤 拖堂回合走神：专注 −2。";
    finishDetainRound();
  }

  function finishDetainRound() {
    if (!inRun || !S.detain) return;
    stopTimer();
    S.phase = "pause";
    S.resolving = true;
    showPanel("wait");
    showWait(S.lastNote || "这回合结束了。");
    $("turn-title").textContent = "拖堂还在继续……";
    $("turn-dot").className = "turn-dot wait";
    updateHUD();
    var gen = generation;
    var done = S.detain.round >= S.detain.total;
    schedule(CFG.RESULT_PAUSE_MS, function () {
      if (gen !== generation || !inRun) return;
      if (done) { endDetain(); return; }
      S.phase = "detain";
      nextDetainRound();
    });
  }

  function endDetain() {
    if (!inRun) return;
    generation++;
    stopTimer();
    S.phase = "pause";
    var endLine = pick(window.DETAIN_END_LINES || ["好了，今天就到这儿。"]);
    say("teacher", endLine);
    feed("🔔 拖堂结束：" + endLine, "good");
    fx("🔔 终于真的下课了", "good");
    showPanel("wait");
    showWait("拖堂结束了……" + endLine);
    $("turn-title").textContent = "拖堂结束";
    $("turn-dot").className = "turn-dot wait";
    schedule(650, function () { advanceAfterClass(); });
  }

  function showLecture() {
    generation++;
    stopTimer();
    S.phase = "lecture";
    $("lecture-text").textContent = pick(window.TEACHER_LECTURE_LINES);
    openModal("modal-lecture");
  }

  function onLectureContinue() {
    if (!inRun || S.phase !== "lecture") return;
    closeModal("modal-lecture");
    // 结算留堂
    S.bombs = [];
    S.stats.lectures += 1;
    S.lectureDay = S.day;
    S.allowance = Math.max(0, S.allowance - 5);
    S.study = Math.max(0, S.study - 3);
    feed("📢 次日留堂：全班被训了十分钟。零花钱 −5 · 学力 −3；今天回专注效果减半。", "bad");
    startPeriod();
  }

  /* ============================================================
   * 点歌券
   * ============================================================ */
  function useVoucher() {
    if (!inRun || S.phase !== "window" || S.resolving || !timerActive) {
      toast("只能在行动窗口中使用点歌券。");
      return;
    }
    if (S.items.voucher <= 0) return;
    S.items.voucher -= 1;
    S.stats.voucherUsed += 1;
    S.windowBonusMs = CFG.VOUCHER_EXTRA_MS;
    remainingMs += CFG.VOUCHER_EXTRA_MS;
    timerTotal += CFG.VOUCHER_EXTRA_MS;
    grantAffection("ai", 5, "全家之歌，起！");
    say("ai", "艾——文——昊——全——家——之——歌！");
    say("teacher", "又来了是吗？艾斯贼，你给我等着。");
    startSinging();
    changeState({ focus: 10, discipline: 30 });
    if (Math.random() < 0.2) {
      addBomb(1, "点歌券引发的《艾文昊全家之歌》大合唱被当场抓包");
    } else {
      feed("🎤 《艾文昊全家之歌》在教室回荡，窗口时间 +5 秒（当心，下一窗口不再额外延长）。", "event");
    }
    S.lastNote = "🎤 点歌券：全场合唱！专注 +10（受留堂影响可能减半）· 纪律 +30 · 全员好感 +5 · 窗口 +5 秒。";
    updateHUD();
  }

  /* ============================================================
   * 结局
   * ============================================================ */
  function computeTotal() {
    var affAvg = 0;
    AFFECTION_KEYS.forEach(function (k) { affAvg += S.affection[k]; });
    affAvg = affAvg / AFFECTION_KEYS.length;
    var lectureAdj = S.stats.lectures === 0 ? CFG.ATTENDANCE_BONUS : -CFG.BOMB_PENALTY * 0.5 * S.stats.lectures;
    var pending = S.bombs.length * CFG.PENDING_BOMB_PENALTY;
    var raw = S.study * 2 + S.focus * 0.5 + S.allowance * 0.3 + affAvg * 0.6 + lectureAdj - S.stats.caught * 2 - pending;
    return { raw: raw, total: Math.max(0, Math.round(raw)), affAvg: affAvg, lectureAdj: lectureAdj, pending: pending };
  }

  function showEnding() {
    generation++;
    stopTimer();
    stopSinging();
    inRun = false;
    S.phase = "ending";
    closeAllModals();
    var res = computeTotal();
    var grade = CFG.GRADES[CFG.GRADES.length - 1];
    for (var i = 0; i < CFG.GRADES.length; i++) {
      if (res.total >= CFG.GRADES[i].min) { grade = CFG.GRADES[i]; break; }
    }
    var pendingBombs = S.bombs.length;
    var title;
    if (pendingBombs > 0) title = "下周一中午，黄老师等你。";
    else if (S.stats.lectures === 0 && res.total >= 100) title = "一周，平安落地。";
    else if (S.stats.lectures > 0) title = "留堂过去了，人还在。";
    else title = "周五，放学。";
    var comments = {
      S: "这一周你学也学了，玩也玩了，还没让我记几次名字。算你厉害。",
      A: "还算老实，就是那几个显眼包天天围着你转。下次离他们远一点。",
      B: "人没事就好。下次别在英语课上整幺蛾子。",
      C: "……下周一中午，记得带作业。"
    };
    var comment = comments[grade.grade] || comments.C;
    if (pendingBombs > 0) comment += "（还欠着 " + pendingBombs + " 颗留堂雷，别忘了。）";

    $("ending-badge").textContent = "结局 · " + grade.label;
    $("ending-title").textContent = title;
    $("ending-sub").textContent = "黄老师评语：“" + comment + "”";
    $("ending-grade").textContent = grade.grade;
    $("ending-grade").className = "ending-grade grade-" + grade.grade;
    $("ending-total").textContent = res.total;

    var stats = $("ending-stats");
    stats.innerHTML = "";
    function stat(label, value) {
      var li = document.createElement("li");
      var a = document.createElement("span"); a.textContent = label;
      var b = document.createElement("b"); b.textContent = value;
      li.appendChild(a); li.appendChild(b);
      stats.appendChild(li);
    }
    stat("📚 最终学力", String(S.study));
    stat("😵 最终专注", String(S.focus));
    stat("💰 剩余零花钱", String(S.allowance));
    stat("📋 周五纪律（末节下课）", String(S.discipline));
    stat("❤️ 同学好感（" + AFFECTION_KEYS.map(function (k) { return CHARS[k].name; }).join(" / ") + "）",
      AFFECTION_KEYS.map(function (k) { return S.affection[k]; }).join(" / "));
    stat("🎵 音乐拖堂 / 上台分享", S.stats.detainRounds + " 回合 / " + S.stats.shares + " 次");
    stat("🧬 冯老师拖堂 / 生物起立", S.stats.fengDetains + " 次 / " + S.stats.bioStands + " 次（答对 " + S.stats.bioStandsCorrect + "）");
    stat("📝 英语听写（答对 / 总题）", S.stats.dictationCorrect + " / " + S.stats.dictationQuestions + " 题（共 " + S.stats.dictations + " 次）");
    stat("👩‍🏫 被黄老师点名", S.stats.caught + " 次（其中回马枪 " + S.stats.patrolCaught + " 次）");
    stat("💣 埋下留堂雷 / 实际留堂", S.stats.bombs + " 颗 / " + S.stats.lectures + " 次");
    stat("🎉 抽卡出金 / 歪了", S.stats.gold + " 次 / " + S.stats.miss + " 次");
    stat("🛡️ 帮人打掩护 / 🚨 举报", S.stats.covers + " 次 / " + S.stats.reports + " 次");
    stat("💤 走神", S.stats.timeouts + " 次");
    stat("🎁 消耗道具", (S.stats.charmUsed + S.stats.mouseUsed + S.stats.homeworkUsed + S.stats.voucherUsed) + " 次");
    var totalLi = document.createElement("li");
    totalLi.className = "total";
    totalLi.title = "行动分 = 学力×2 + 专注×0.5 + 零花钱×0.3 + 平均好感×0.6 + 无留堂奖励(+15)/有留堂(-10/次) − 被点名×2 − 未完留堂雷×" + CFG.PENDING_BOMB_PENALTY;
    var ta = document.createElement("span"); ta.textContent = "总分构成";
    var tb = document.createElement("b"); tb.textContent = "学力×2 + 专注×0.5 + 零花钱×0.3 + 好感×0.6 + 杂项 " + (Math.round((res.lectureAdj - pendingBombs * CFG.PENDING_BOMB_PENALTY - S.stats.caught * 2) * 10) / 10);
    totalLi.appendChild(ta); totalLi.appendChild(tb);
    stats.appendChild(totalLi);

    var secretsWrap = $("ending-secrets");
    secretsWrap.innerHTML = "";
    var found = 0;
    AFFECTION_KEYS.forEach(function (key) {
      (CHARS[key].secrets || []).forEach(function (sec) {
        if (S.unlockedSecrets.indexOf(sec.id) === -1) return;
        found++;
        var isToken = sec.kind === "token" || (sec.item && sec.threshold >= 80);
        var card = document.createElement("button");
        card.type = "button";
        card.className = "secret-card unlocked";
        card.setAttribute("data-story", sec.id);
        var b = document.createElement("b");
        b.textContent = (isToken ? "🎁 " : "📖 ") + CHARS[key].name + " · 《" + sec.title + "》";
        var p = document.createElement("p");
        p.textContent = sec.excerpt || (sec.text.slice(0, 48) + "……");
        card.appendChild(b); card.appendChild(p);
        if (sec.item) {
          var chip = document.createElement("span");
          chip.className = "secret-item";
          chip.textContent = "🎁 角色信物：" + ITEMS[sec.item].icon + " " + ITEMS[sec.item].name;
          card.appendChild(chip);
        }
        var more = document.createElement("span");
        more.className = "secret-more";
        more.textContent = "点击阅读全文 →";
        card.appendChild(more);
        card.addEventListener("click", function () { openStory(sec, key, "ending"); });
        secretsWrap.appendChild(card);
      });
    });
    if (found === 0) {
      var empty = document.createElement("div");
      empty.className = "secret-card locked";
      empty.textContent = "还没有解锁任何角色故事或信物故事。下次多和他们说说话、一起干点“好事”吧。";
      secretsWrap.appendChild(empty);
    }
    var note = document.createElement("div");
    note.className = "tiny";
    note.style.marginTop = "6px";
    var totalSecrets = AFFECTION_KEYS.reduce(function (n, k) { return n + ((CHARS[k].secrets || []).length); }, 0);
    note.textContent = "已解锁 " + found + " / " + totalSecrets + " 个故事（角色故事 + 角色信物故事） · 点击卡片可阅读全文";
    secretsWrap.appendChild(note);

    showScreen("screen-ending");
    window.scrollTo(0, 0);
  }

  function goHome() {
    generation++;
    inRun = false;
    forceNextDictation = null;
    stopTimer();
    stopSinging();
    closeAllModals();
    showScreen("screen-start");
  }

  /* ============================================================
   * 图鉴 & 玩法说明
   * ============================================================ */
  function renderAffRow() {
    var wrap = $("aff-overview");
    if (!wrap) return;
    wrap.innerHTML = "";
    AFFECTION_KEYS.forEach(function (key) {
      var ch = CHARS[key];
      var row = document.createElement("div");
      row.className = "aff-row-item " + key;
      row.id = "ov-row-" + key;
      var ava = document.createElement("span");
      ava.className = "aff-ava";
      ava.textContent = ch.emoji;
      var info = document.createElement("div");
      info.className = "aff-info";
      var top = document.createElement("div");
      top.className = "aff-info-top";
      var nm = document.createElement("b");
      nm.textContent = ch.name;
      var role = document.createElement("small");
      role.textContent = ch.role;
      top.appendChild(nm); top.appendChild(role);
      var meter = document.createElement("div");
      meter.className = "meter aff-meter";
      var fill = document.createElement("i");
      fill.className = "fill aff-fill";
      fill.id = "ov-bar-" + key;
      var v0 = (inRun && S) ? S.affection[key] : CFG.INITIAL.affection[key];
      fill.style.width = clamp(v0, 0, 100) + "%";
      meter.appendChild(fill);
      info.appendChild(top); info.appendChild(meter);
      var score = document.createElement("div");
      score.className = "aff-score";
      var vb = document.createElement("b");
      vb.id = "ov-val-" + key;
      vb.textContent = v0;
      var sm = document.createElement("small");
      sm.textContent = "/ 100";
      score.appendChild(vb); score.appendChild(sm);
      row.appendChild(ava); row.appendChild(info); row.appendChild(score);
      wrap.appendChild(row);
    });
  }

  /* 开始页「人物概览」：读取 MAIN_CAST，新增角色只要登记进 MAIN_CAST 就会自动出现 */
  function renderStartCast() {
    var wrap = $("start-cast");
    if (!wrap) return;
    wrap.innerHTML = "";
    MAIN_CAST.forEach(function (key) {
      var ch = CHARS[key];
      if (!ch) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "desk";
      b.setAttribute("data-char", key);
      b.title = ch.name + " · " + ch.role;
      b.setAttribute("aria-label", "查看" + ch.name + "的简介与图鉴");
      var e = document.createElement("span"); e.textContent = ch.emoji;
      var nm = document.createElement("b"); nm.textContent = ch.name;
      var r = document.createElement("small"); r.textContent = ch.role;
      b.appendChild(e); b.appendChild(nm); b.appendChild(r);
      b.addEventListener("click", function () {
        compTab = key;
        renderCompendium();
        openModal("modal-compendium");
      });
      wrap.appendChild(b);
    });
  }

  /* 故事阅读弹窗：图鉴和结局页共用。from = "compendium" | "ending" */
  function openStory(sec, key, from) {
    var ch = CHARS[key];
    if (!ch || !sec) return;
    storyReturn = from || "compendium";
    $("story-back").textContent = storyReturn === "ending" ? "← 返回结局" : "← 返回角色图鉴";
    var isToken = sec.kind === "token" || (sec.item && sec.threshold >= 80);
    $("story-eyebrow").textContent = (isToken ? "🎁 角色信物故事" : "📖 角色故事") + " · " + ch.name;
    $("story-title").textContent = "《" + sec.title + "》";
    var meta = $("story-meta");
    meta.innerHTML = "";
    var who = document.createElement("span"); who.textContent = ch.emoji + " " + ch.name + " · " + ch.role; meta.appendChild(who);
    var badge = document.createElement("span"); badge.className = "badge-mini"; badge.textContent = "好感达到 " + sec.threshold + " 解锁"; meta.appendChild(badge);
    var len = document.createElement("span"); len.textContent = "全文 " + sec.text.length + " 字"; meta.appendChild(len);
    $("story-body").textContent = sec.text;
    var box = $("story-item");
    box.innerHTML = "";
    if (sec.item && ITEMS[sec.item]) {
      var it = ITEMS[sec.item];
      var ic = document.createElement("span"); ic.className = "story-item-icon"; ic.textContent = it.icon;
      var tx = document.createElement("div");
      var tb = document.createElement("b"); tb.textContent = "角色信物：" + it.name;
      var tn = document.createElement("span"); tn.className = "story-item-name"; tn.textContent = it.desc;
      tx.appendChild(tb); tx.appendChild(tn);
      box.appendChild(ic); box.appendChild(tx);
      box.hidden = false;
    } else {
      box.hidden = true;
    }
    if (storyReturn === "compendium" && $("modal-compendium")) closeModal("modal-compendium");
    openModal("modal-story");
  }

  function closeStory() {
    closeModal("modal-story");
    if (storyReturn === "ending") return;   // 结局页仍在下面，直接露出
    if (!compTab || !CHARS[compTab]) compTab = MAIN_CAST[0];
    renderCompendium();
    openModal("modal-compendium");
  }

  function renderCompendium() {
    var tabs = $("comp-tabs");
    tabs.innerHTML = "";
    MAIN_CAST.forEach(function (key) {
      var ch = CHARS[key];
      if (!ch) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "comp-tab" + (compTab === key ? " active" : "");
      b.textContent = ch.emoji + " " + ch.name;
      b.addEventListener("click", function () { compTab = key; renderCompendium(); });
      tabs.appendChild(b);
    });
    var tb = document.createElement("button");
    tb.type = "button";
    tb.className = "comp-tab" + (compTab === "items" ? " active" : "");
    tb.textContent = "🎒 道具图鉴";
    tb.addEventListener("click", function () { compTab = "items"; renderCompendium(); });
    tabs.appendChild(tb);
    if (compTab !== "items" && !CHARS[compTab]) compTab = MAIN_CAST[0];

    var body = $("comp-body");
    body.innerHTML = "";
    if (compTab === "items") {
      var p = document.createElement("p");
      p.className = "comp-bio";
      p.textContent = "道具不能主动丢弃，除点歌券外都在满足条件时自动生效。带 🎁 的信物是角色好感达标后送来的收藏品，会一直陈列在图鉴里，不参与数值结算。";
      body.appendChild(p);
      Object.keys(ITEMS).forEach(function (id) {
        var it = ITEMS[id];
        var card = document.createElement("div");
        card.className = "secret-card unlocked";
        var b = document.createElement("b");
        b.textContent = it.icon + " " + it.name + (it.usable ? "（可主动使用）" : (it.collectible ? "（角色信物 · 收藏品）" : "（自动生效）"));
        var desc = document.createElement("p");
        desc.textContent = it.desc;
        var src = document.createElement("span");
        src.className = "secret-item";
        src.textContent = "来源：" + it.source;
        card.appendChild(b); card.appendChild(desc); card.appendChild(src);
        body.appendChild(card);
      });
      return;
    }
    var ch = CHARS[compTab];
    var profile = document.createElement("div");
    profile.className = "comp-profile";
    var emoji = document.createElement("div");
    emoji.className = "big-emoji";
    emoji.style.background = ch.color;
    emoji.textContent = ch.emoji;
    var meta = document.createElement("div");
    var h3 = document.createElement("h3"); h3.textContent = ch.name;
    var role = document.createElement("div"); role.className = "role-line"; role.textContent = ch.role;
    var tag = document.createElement("div"); tag.className = "tagline"; tag.textContent = "“" + ch.tagline + "”";
    meta.appendChild(h3); meta.appendChild(role); meta.appendChild(tag);
    profile.appendChild(emoji); profile.appendChild(meta);
    body.appendChild(profile);

    var bio = document.createElement("p"); bio.className = "comp-bio"; bio.textContent = ch.bio;
    body.appendChild(bio);

    var t1 = document.createElement("div"); t1.className = "comp-section-title"; t1.textContent = "⚙️ 机制";
    body.appendChild(t1);
    var ul = document.createElement("ul"); ul.className = "comp-list";
    ch.mechanics.forEach(function (m) { var li = document.createElement("li"); li.textContent = m; ul.appendChild(li); });
    body.appendChild(ul);

    if (AFFECTION_KEYS.indexOf(compTab) !== -1) {
      var aff = inRun && S ? S.affection[compTab] : CFG.INITIAL.affection[compTab];
      var affWrap = document.createElement("div");
      affWrap.className = "comp-aff";
      var la = document.createElement("span");
      la.textContent = inRun && S ? "当前好感" : "初始好感";
      var meter = document.createElement("div"); meter.className = "meter";
      var fill = document.createElement("i"); fill.className = "fill focus"; fill.style.width = aff + "%";
      meter.appendChild(fill);
      var va = document.createElement("b"); va.textContent = aff + " / 100";
      affWrap.appendChild(la); affWrap.appendChild(meter); affWrap.appendChild(va);
      body.appendChild(affWrap);
    } else {
      var teacherNote = document.createElement("div");
      teacherNote.className = "secret-card locked";
      teacherNote.textContent = "🎓 任课老师没有好感条，也不参与好感结算；他们会在课堂与拖堂回合里作为事件角色登场。";
      body.appendChild(teacherNote);
    }

    var secs = ch.secrets || [];
    if (secs.length === 0) {
      var t2none = document.createElement("div"); t2none.className = "comp-section-title"; t2none.textContent = "📖 老师的课堂档案";
      body.appendChild(t2none);
      var none = document.createElement("div");
      none.className = "secret-card locked";
      none.textContent = ch.name + "的故事都写在每一次上课和留堂里——讲台上见。";
      body.appendChild(none);
    } else {
      // 60 好感解锁角色故事；80 好感解锁角色信物故事（含信物收藏品）。
      var groups = [
        { kind: "story", title: "📖 角色故事 · 好感达到 60 解锁" },
        { kind: "token", title: "🎁 角色信物故事 · 好感达到 80 解锁" }
      ];
      groups.forEach(function (group) {
        var list = secs.filter(function (s) { return (s.kind || (s.item && s.threshold >= 80 ? "token" : "story")) === group.kind; });
        if (!list.length) return;
        var heading = document.createElement("div"); heading.className = "comp-section-title"; heading.textContent = group.title;
        body.appendChild(heading);
        list.forEach(function (sec) {
          var unlocked = inRun && S && S.unlockedSecrets.indexOf(sec.id) !== -1;
          if (unlocked) {
            var card = document.createElement("button");
            card.type = "button";
            card.className = "secret-card unlocked";
            card.setAttribute("data-story", sec.id);
            var b = document.createElement("b"); b.textContent = "🔓 《" + sec.title + "》";
            var pp = document.createElement("p"); pp.textContent = sec.excerpt || (sec.text.slice(0, 44) + "……");
            card.appendChild(b); card.appendChild(pp);
            if (sec.item) {
              var chip = document.createElement("span"); chip.className = "secret-item";
              chip.textContent = "🎁 角色信物：" + ITEMS[sec.item].icon + " " + ITEMS[sec.item].name;
              card.appendChild(chip);
            }
            var more = document.createElement("span"); more.className = "secret-more"; more.textContent = "点击阅读全文 →";
            card.appendChild(more);
            card.addEventListener("click", function () { openStory(sec, compTab, "compendium"); });
            body.appendChild(card);
          } else {
            var locked = document.createElement("div");
            locked.className = "secret-card locked";
            locked.textContent = "🔒 ？？？ —— 好感达到 " + sec.threshold + " 解锁" + (group.kind === "token" && sec.item ? "（含角色信物）" : "");
            body.appendChild(locked);
          }
        });
      });
    }
  }

  function buildHelp() {
    var h = "";
    h += "<h3>🎯 目标</h3>";
    h += "<p>撑过一周 <b>5 天共 9 节课</b>（每节 5 个行动窗口）：周一至周四每天 2 节，周五只有 1 节。一周的课程数固定为 <b>生物 3 节、英语 4 节、音乐 2 节</b>；每一节都是从还没排满的科目配额里按权重随机抽出的，所以<b>每天的科目和顺序都不一样</b>。在学力、专注、零花钱和五位同学的好感之间做取舍，同时别让班级纪律在合本算账时达到 <b>80</b>。</p>";
    h += "<h3>🕒 一节课怎么上</h3>";
    h += "<ul><li>每节先有约 5 秒开场（张哥的邋遢光环会让你专注 −5），随后进入 5 个窗口，每个约 15 秒。</li>";
    h += "<li><b>突发事件窗口</b>（第 1、3、5 个）：张哥、陈弘政、艾斯贼、张艺腾、嘉欣，以及音乐老师、冯老师、黄老师的随堂事件会搞事，三选一应对；</li>";
    h += "<li><b>🎤 艾斯贼的歌声是真的：</b>《艾文昊全家之歌》基础权重就是普通突发事件的三倍，纪律 ≥60 时再加到六倍；他开唱时会从人声进唱处直接播放录音。</li>";
    h += "<li><b>行动窗口</b>（第 2、4 个）：从 6 个基础动作里选一个。</li>";
    h += "<li><b>📝 英语听写：</b>每节英语课有 <b>25%</b> 概率在开场后随堂听写。每次 2 道四选一，按中文意思选出正确英文；答对 1 题学力 +2（两题全对 +4），答错不扣分，也不占行动窗口。听写必须交卷后才能开始第一个窗口。</li>";
    h += "<li><b>🎹 音乐课拖堂：</b>每节音乐课下课后，音乐老师必定再拖堂 3 个“拖堂回合”（每回合 15 秒）。每回合随机请一位同学（你或五位同学之一）上台分享音乐鉴赏，从 3 个反应里选一个。音乐课同样有 5 个常规窗口。</li>";
    h += "<li><b>🧬 生物课与冯老师：</b>每节生物课下课后，冯老师有 <b>75%</b> 概率再拖堂 <b>2 个回合</b>（每回合 15 秒），每个回合都要答一道生物题：答对学力 +2、专注 +1，答错专注 −2。<br><b>全体起立：</b>生物课开场以及每个行动窗口结束时，只要班级纪律达到 <b>60</b>，冯老师就会让全班起立，点一位同学回答生物题（由你替他作答）；起立问答每节生物课最多触发一次。答对后那位同学才能坐下：你的学力 +3、专注 +3；答错则专注 −3。</li>";
    h += "<li>倒计时结束还没选，就会自动“走神”：专注 −3，无事发生。</li>";
    h += "<li>点“图鉴 / 说明”会暂停倒计时；也可以用键盘 <span class='kbd'>1</span>–<span class='kbd'>6</span> 快速选择。</li></ul>";
    h += "<h3>📊 纪律与黄老师的四连招</h3>";
    h += "<table class='help-table'><tr><th>招式</th><th>规则</th></tr>";
    h += "<tr><td>👀 回马枪</td><td>只在有风险的行动（摸鱼 / 和同桌讲话）前判定：基础 20% 概率，你的“怀疑等级”每级 +5%。被抓：专注 −10、纪律 +15、记名一次，且本次行动收益取消。</td></tr>";
    h += "<tr><td>📒 合本算账</td><td>下课时纪律 ≥ 80，第二天埋下一颗“留堂雷”（最多同时 2 颗）。下课后纪律会回落 35（最低 20）。</td></tr>";
    h += "<tr><td>📢 连坐留堂</td><td>次日第一节前，黄老师会留全班训话：当天所有“恢复专注”效果减半，零花钱 −5，学力 −3。</td></tr>";
    h += "<tr><td>👀 重点关注</td><td>一节课被点名 ≥2 次会被记入“重点关注”（没有即时的数值惩罚，但影响结算评价；有艾斯贼的作业本可以免掉）。</td></tr></table>";
    h += "<p class='tiny'>黄老师的“减刑”目前不存在。每节课下课时都会按纪律条结算；想不被留堂，唯一的方法就是别让纪律条在合本时达到 80。</p>";
    h += "<h3>🎮 六个基础动作</h3>";
    h += "<table class='help-table'><tr><th>动作</th><th>效果</th></tr>";
    h += "<tr><td>✏️ 记笔记</td><td>专注 −5 · 学力 +8（专注 &lt;30 时学力减半）</td></tr>";
    h += "<tr><td>🐟 摸鱼</td><td>专注 +10 · 纪律 +5 · 有回马枪风险</td></tr>";
    h += "<tr><td>💬 和同桌讲话</td><td>纪律 +12 · 该同学好感 +10 · 有回马枪风险</td></tr>";
    h += "<tr><td>🛡️ 帮人打掩护</td><td>该同学好感 +10 · 下一窗口的回马枪对你落空</td></tr>";
    h += "<tr><td>🚨 举报</td><td>纪律 −10 · 该同学好感 −15（能降雷，但会结仇）</td></tr>";
    h += "<tr><td>🙋 主动表现</td><td>学力 +5 · 怀疑等级 −1</td></tr></table>";
    h += "<h3>👥 主要人物 · 图鉴与收藏</h3>";
    h += "<ul><li>开始页的<b>人物概览</b>会列出全部主要人物：五位同学（张哥、陈弘政、艾斯贼、张艺腾、嘉欣）和三位老师（黄老师、音乐老师、冯老师）。点任意一张人物卡，就能打开图鉴查看简介与机制；五位同学还有专属的好感条与故事。</li>";
    h += "<li>五位同学每人都有 2 段可读故事：<b>好感达到 60</b> 解锁「角色故事」；<b>好感达到 80</b> 解锁「角色信物故事」并收到一件角色信物。已解锁的故事卡片可以点开阅读全文（每篇约 200 字），结局页也会收录。</li>";
    h += "<li><b>角色信物收藏：</b>张哥的原味护身符、陈弘政的备用鼠标、艾斯冯的作业本与点歌券会参与玩法；张艺腾的「只给你看的书签」、嘉欣的「交作业暗号卡」是会一直陈列在图鉴里的收藏品，不参与数值结算。黄老师、音乐老师和冯老师是纯课堂角色，没有好感条，也不参与好感结算。</li></ul>";
    h += "<h3>🎲 结算分怎么算</h3>";
    h += "<p>行动分 = 学力×2 + 专注×0.5 + 零花钱×0.3 + 五位同学平均好感×0.6 + 全程无留堂 +15（每被留堂一次 −10） − 被点名次数×2 − 尚未处理的留堂雷×12。按分数评 S / A / B / C。</p>";
    h += "<p>结局页会记录这一周的学力、专注、零花钱、纪律、好感与各类事件次数，还有解锁的角色故事与角色信物故事（点击可读全文）。</p>";
    h += "<h3>💡 小提示</h3>";
    h += "<ul><li><b>👥 五位同学：</b>教室里有你的 5 位同学共 6 个座位。张哥、陈弘政、艾斯贼、张艺腾、嘉欣的常驻好感条都收在顶部的“❤️ 好感总览”里；和谁说话、帮谁打掩护、举报谁，就会改变谁的好感。三位老师不设好感条。</li>";
    h += "<li>今天合本时纪律达到 80，明天就会爆一颗留堂雷；周五还在爆雷，就只能下周一还债（结局扣分）。</li>";
    h += "<li>与任意同学好感达到 60 / 80 会解锁该角色的角色故事 / 角色信物故事：张哥、陈弘政、艾斯贼的信物还会送来强力道具（护身符、备用鼠标、艾斯冯的作业本、全家之歌点歌券）；张艺腾、嘉欣的信物「只给你看的书签」「交作业暗号卡」则是纯收藏品。老师没有好感条，因此也没有好感故事。</li>";
    h += "<li><b>📢 嘉欣的大喊大叫：</b>每节课开课前，嘉欣都会用<b>红色大字</b>连喊 5 秒“交——作——业——啦——”；她还会带着《两门课代表的作业山》等专属事件出现在课堂里。冯老师要求全班起立时，同样会显示红色大字提示。</li>";
    h += "<li>陈弘政的“白嫖 token”只是游戏里的虚构桥段，没有任何真实操作步骤。</li>";
    h += "<li>本作为 V1.0，进度不存档；刷新或重开会从头开始。</li></ul>";
    $("help-body").innerHTML = h;
  }

  /* ============================================================
   * 事件绑定与初始化
   * ============================================================ */
  function init() {
    renderAffRow();
    renderStartCast();
    buildHelp();
    showScreen("screen-start");
    ensureLoop();
    updateTimerUI();

    try {
      var saved = localStorage.getItem("classroom_survival_last_name");
      if (saved) $("name-input").value = saved;
    } catch (e) { /* ignore */ }

    $("btn-start").addEventListener("click", function () {
      var name = ($("name-input").value || "").trim().slice(0, 8);
      startRun(name || "同学");
    });
    $("name-input").addEventListener("keydown", function (e) {
      if (e.key === "Enter") $("btn-start").click();
    });
    $("btn-compendium").addEventListener("click", function () { compTab = "zhang"; renderCompendium(); openModal("modal-compendium"); });
    $("btn-game-compendium").addEventListener("click", function () { compTab = "zhang"; renderCompendium(); openModal("modal-compendium"); });
    $("btn-help").addEventListener("click", function () { openModal("modal-help"); });
    $("btn-game-help").addEventListener("click", function () { openModal("modal-help"); });
    $("btn-aff-overview").addEventListener("click", function () {
      renderAffRow();
      if (S) updateHUD();
      openModal("modal-affection");
    });
    $("story-back").addEventListener("click", closeStory);
    $("btn-dictation-submit").addEventListener("click", function () {
      if (!inRun || !S || !S.dictation) return;
      if (!S.dictation.submitted) { submitDictation(); return; }
      closeModal("modal-dictation");
      beginWindow(0);
    });
    $("btn-stand-continue").addEventListener("click", onStandContinue);
    $("btn-result-continue").addEventListener("click", onResultContinue);
    $("btn-lecture-continue").addEventListener("click", onLectureContinue);
    $("submenu-back").addEventListener("click", hideSubmenu);
    $("btn-again").addEventListener("click", function () {
      var name = (lastPlayerName || ($("name-input").value || "").trim() || "同学");
      startRun(name);
    });
    $("btn-ending-home").addEventListener("click", goHome);
    $("btn-restart").addEventListener("click", function () {
      if (!inRun) return;
      var ok = window.confirm("确定要重新开始吗？当前这局的进度会清空。");
      if (ok) startRun(lastPlayerName || "同学");
    });

    // 音效开关
    var soundBtn = document.createElement("button");
    soundBtn.type = "button";
    soundBtn.id = "btn-sound";
    soundBtn.className = "btn tiny ghost";
    soundBtn.textContent = "🔊 音效：开";
    soundBtn.addEventListener("click", function () {
      soundOn = !soundOn;
      soundBtn.textContent = soundOn ? "🔊 音效：开" : "🔇 音效：关";
      if (!soundOn) {
        muteSinging();
      } else if (songWanted) {
        startSinging();
      }
    });
    $("btn-restart").parentNode.insertBefore(soundBtn, $("btn-restart"));

    // 点击遮罩关闭 图鉴/说明
    document.querySelectorAll(".modal").forEach(function (m) {
      m.addEventListener("click", function (e) {
        if (e.target !== m) return;
        if (m.id === "modal-dictation" || m.id === "modal-stand") return; // 随堂小测必须作答，不能点遮罩跳过
        if (m.id === "modal-story") closeStory();
        else closeModal(m.id);
      });
    });
    document.querySelectorAll("[data-close]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-close");
        if (id === "modal-story") closeStory();
        else closeModal(id);
      });
    });

    // 键盘
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        var openComp = document.querySelector(".modal.open");
        if (openComp) {
          if (openComp.id === "modal-story") closeStory();
          else if (isPauseModal(openComp.id)) closeModal(openComp.id);
          return;
        }
        if (inRun && $("submenu") && !$("submenu").classList.contains("hidden")) hideSubmenu();
        return;
      }
      if (!inRun || !S || anyOverlayOpen()) return;
      if (!/^[1-9]$/.test(e.key)) return;
      var n = Number(e.key) - 1;
      if (S.phase === "detain") {
        if (S.resolving || !timerActive) return;
        var dbs = $("detain-choices").querySelectorAll("button");
        if (dbs[n] && !dbs[n].disabled) dbs[n].click();
        return;
      }
      if (S.phase !== "window" || S.resolving || !timerActive) return;
      if (S.windowKind === "event") {
        var cbs = $("event-choices").querySelectorAll("button");
        if (cbs[n] && !cbs[n].disabled) cbs[n].click();
      } else {
        var sub = $("submenu");
        if (sub && !sub.classList.contains("hidden")) {
          var sbs = sub.querySelectorAll("button.sub-item");
          if (sbs[n]) sbs[n].click();
        } else {
          var abs = $("action-grid").querySelectorAll("button.act-btn");
          if (abs[n]) abs[n].click();
        }
      }
    });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) pauseTimer();
      else if (!anyOverlayOpen()) resumeTimer();
    });

    // 供自动化测试 / 调试使用
    window.__game = {
      get state() { return S; },
      get active() { return inRun; },
      get speed() { return SPEED; },
      setSpeed: function (v) { SPEED = Math.max(1, Number(v) || 1); },
      startRun: startRun,
      chooseEventOption: chooseEventOption,
      chooseBasicAction: chooseBasicAction,
      showSubmenu: showSubmenu,
      useVoucher: useVoucher,
      onResultContinue: onResultContinue,
      onLectureContinue: onLectureContinue,
      chooseDetainChoice: chooseDetainChoice,
      startDetain: startDetain,
      closeModal: closeModal,
      goHome: goHome,
      openStory: openStory,
      closeStory: closeStory,
      renderCompendium: renderCompendium,
      renderStartCast: renderStartCast,
      get mainCast() { return MAIN_CAST.slice(); },
      get affectionKeys() { return AFFECTION_KEYS.slice(); },
      grantAffection: grantAffection,
      checkUnlocks: checkUnlocks,
      pickEvent: function () { return S ? pickEvent() : null; },
      startSinging: startSinging,
      stopSinging: stopSinging,
      getSongEl: getSongEl,
      setNextDictation: function (v) { forceNextDictation = (v === null || v === undefined) ? null : !!v; },
      submitDictation: submitDictation,
      setNextFengDetain: function (v) { forceNextFengDetain = (v === null || v === undefined) ? null : !!v; },
      submitStandAnswer: submitStandAnswer,
      onStandContinue: onStandContinue,
      maybeBioStand: maybeBioStand,
      makeClassPlan: makeClassPlan
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
