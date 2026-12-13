/* 練習模式（點選項才對答案）＋ 作答記錄（錯題、收藏、畢業、統計、備份）— 由 nav.js 載入
 *
 * 記錄存在這個瀏覽器的 localStorage：
 *   gy-q2        每題一筆：錯幾次、連續答對、收藏、是否畢業、筆記、題目快照
 *   gy-seen      做過的題目 { 題號: 時間 }
 *   gy-chstat    各章作答統計 { 章節: [作答數, 答對數] }
 *   gy-settings  設定（畢業門檻）
 * 題目用固定題號 data-qid（章節檔路徑:題號），合併、搬移頁面後也不會變。
 */
(function () {
  if (window.GYPractice) return; // 工具頁會自己先載入一次
  var MODE_KEY = "gy-practice-mode";
  var OLD_BOOK = "gy-wrongbook";
  var REC_KEY = "gy-q2";
  var SEEN_KEY = "gy-seen";
  var CH_KEY = "gy-chstat";
  var SET_KEY = "gy-settings";
  var BK_KEY = "gy-lastbackup";
  var MIG_KEY = "gy-q2-migrated";
  var NUM_KEY = "gy-numdrill";

  function load(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function save(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {}
  }

  // 由網址找科目與章名（章節表在 nav.js 的 window.GY_SITE）
  function pageInfo(path) {
    var site = window.GY_SITE || [];
    for (var i = 0; i < site.length; i++) {
      for (var j = 0; j < site[i].chapters.length; j++) {
        if (site[i].base + site[i].chapters[j][0] === path) {
          return { subj: site[i].group, title: site[i].chapters[j][1] };
        }
      }
    }
    return { subj: "", title: "" };
  }

  function pageKey(page) {
    return String(page || "").replace(/^\//, "").replace(/\.html.*$/, "");
  }

  function qnoOf(q) {
    if (q.getAttribute("data-qno")) return q.getAttribute("data-qno");
    var el = q.querySelector(".qno");
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  }

  function qidOf(q) {
    var id = q.getAttribute("data-qid");
    if (id) return id;
    var page = q.getAttribute("data-page") || window.location.pathname;
    return pageKey(page) + ":" + qnoOf(q);
  }

  // 存一份「乾淨」的題目 HTML，錯題本不用再回頭抓章節頁
  function cleanHtml(q, qno) {
    var clone = q.cloneNode(true);
    clone.querySelectorAll(".opt.picked").forEach(function (o) {
      o.classList.remove("picked");
    });
    clone.querySelectorAll(".q-star").forEach(function (b) {
      b.parentNode.removeChild(b);
    });
    var el = clone.querySelector(".qno");
    if (el) el.textContent = qno;
    return clone.innerHTML;
  }

  // ---- 舊版錯題本 → 新版（只轉一次，舊資料保留不刪） ----
  function migrate() {
    if (load(MIG_KEY, false)) return;
    var old = load(OLD_BOOK, {});
    var recs = load(REC_KEY, {});
    Object.keys(old).forEach(function (id) {
      var i = id.indexOf("#");
      if (i < 0) return;
      var e = old[id];
      var qid = pageKey(id.slice(0, i)) + ":" + id.slice(i + 1);
      if (recs[qid]) return;
      recs[qid] = {
        w: e.wrong || 1,
        s: 0,
        grad: false,
        star: false,
        last: e.last || 0,
        ts: e.last || Date.now(),
        note: e.note || "",
        fix: e.fix || "",
        subj: e.subj || "",
        title: e.title || "",
        qno: e.qno || "",
        page: e.page || "",
        html: e.html || "",
        level: e.subj === "初業錯題" ? "初業" : "高業",
      };
    });
    save(REC_KEY, recs);
    save(MIG_KEY, true);
  }
  migrate();

  function settings() {
    return load(SET_KEY, {});
  }
  function gradN() {
    return settings().grad || 3;
  }
  function setGrad(n) {
    var s = settings();
    s.grad = n;
    save(SET_KEY, s);
  }

  function isActiveWrong(r) {
    return r.w > 0 && !r.grad;
  }

  function newRecord(q, qid) {
    var page = q.getAttribute("data-page") || window.location.pathname;
    var info = pageInfo(page);
    var qno = qnoOf(q);
    return {
      w: 0,
      s: 0,
      grad: false,
      star: false,
      last: 0,
      ts: Date.now(),
      note: "",
      fix: "",
      subj: q.getAttribute("data-subj") || info.subj,
      title: q.getAttribute("data-title") || info.title,
      qno: qno,
      page: page,
      html: cleanHtml(q, qno),
      level: GY.level,
    };
  }

  // 記錄一次作答結果
  function recordResult(q, ok) {
    var qid = qidOf(q);
    var now = Date.now();
    var seen = load(SEEN_KEY, {});
    seen[qid] = now;
    save(SEEN_KEY, seen);

    var page = q.getAttribute("data-page") || window.location.pathname;
    var ck = pageKey(page);
    var ch = load(CH_KEY, {});
    var c = ch[ck] || [0, 0];
    c[0] += 1;
    if (ok) c[1] += 1;
    ch[ck] = c;
    save(CH_KEY, ch);

    var recs = load(REC_KEY, {});
    var r = recs[qid];
    if (!ok) {
      if (!r) r = recs[qid] = newRecord(q, qid);
      r.w += 1;
      r.s = 0;
      r.grad = false;
      r.last = now;
      r.ts = now;
      r.level = GY.level;
    } else if (r) {
      r.s = (r.s || 0) + 1;
      r.last = now;
      r.ts = now;
      if (r.w > 0 && !r.grad && r.s >= gradN()) r.grad = true;
    }
    save(REC_KEY, recs);
  }

  function cleanupRec(recs, qid) {
    var r = recs[qid];
    if (r && !r.star && !(r.w > 0) && !r.note && !r.fix) delete recs[qid];
  }

  function toggleStar(q) {
    var qid = qidOf(q);
    var recs = load(REC_KEY, {});
    var r = recs[qid];
    if (!r) r = recs[qid] = newRecord(q, qid);
    r.star = !r.star;
    r.ts = Date.now();
    var on = r.star;
    cleanupRec(recs, qid);
    save(REC_KEY, recs);
    return on;
  }

  function grade(q, opt) {
    q.classList.add("answered");
    if (opt) opt.classList.add("picked");
    var ok = !!(opt && opt.classList.contains("right"));
    recordResult(q, ok);
    q.dispatchEvent(
      new CustomEvent("gy-graded", { bubbles: true, detail: { ok: ok } }),
    );
    return ok;
  }

  function isLive(q) {
    return (
      document.body.classList.contains("practice-on") || !!q.closest(".quiz")
    );
  }

  document.addEventListener("click", function (e) {
    var star = e.target.closest(".q-star");
    if (star) {
      e.preventDefault();
      var sq = star.closest(".q-item");
      var on = toggleStar(sq);
      var id = qidOf(sq);
      document.querySelectorAll(".q-item .q-star").forEach(function (b) {
        var bq = b.closest(".q-item");
        if (qidOf(bq) === id) setStarUi(b, on);
      });
      document.dispatchEvent(new CustomEvent("gy-star", { detail: { qid: id, on: on } }));
      return;
    }
    var opt = e.target.closest(".q-item .opt");
    if (!opt) return;
    var q = opt.closest(".q-item");
    if (!isLive(q) || q.classList.contains("answered")) return;
    var quiz = q.closest(".quiz");
    if (quiz && quiz.classList.contains("quiz-exam")) {
      // 模擬考：只記下選擇、可以改選，交卷才對答案
      q.querySelectorAll(".opt.picked").forEach(function (o) {
        o.classList.remove("picked");
      });
      opt.classList.add("picked");
      q.dispatchEvent(new CustomEvent("gy-picked", { bubbles: true }));
      return;
    }
    grade(q, opt);
  });

  // ---- 每題右上角的收藏星號 ----
  function setStarUi(b, on) {
    b.classList.toggle("on", on);
    b.textContent = on ? "★" : "☆";
    b.setAttribute("aria-pressed", String(on));
    b.title = on ? "取消收藏" : "收藏這題";
  }
  function decorate(root) {
    var list = [];
    if (root.matches && root.matches(".q-item")) list.push(root);
    if (root.querySelectorAll)
      root.querySelectorAll(".q-item").forEach(function (q) {
        list.push(q);
      });
    if (!list.length) return;
    var recs = load(REC_KEY, {});
    list.forEach(function (q) {
      if (q.querySelector(":scope > .q-star")) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "q-star";
      b.setAttribute("aria-label", "收藏");
      var r = recs[qidOf(q)];
      setStarUi(b, !!(r && r.star));
      q.insertBefore(b, q.firstChild);
    });
  }
  function startDecorating() {
    decorate(document.body);
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        m.addedNodes.forEach(function (n) {
          if (n.nodeType === 1) decorate(n);
        });
      });
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) startDecorating();
  else document.addEventListener("DOMContentLoaded", startDecorating);

  // ---- 備份、還原 ----
  function backup() {
    return JSON.stringify({
      v: 2,
      ts: Date.now(),
      q2: load(REC_KEY, {}),
      seen: load(SEEN_KEY, {}),
      chstat: load(CH_KEY, {}),
      settings: load(SET_KEY, {}),
      numdrill: load(NUM_KEY, {}),
    });
  }
  function markBackedUp() {
    save(BK_KEY, Date.now());
  }
  function restore(text, replace) {
    var d;
    try {
      d = JSON.parse(text);
    } catch (e) {
      return { ok: false, msg: "備份碼格式不對（要貼上完整的備份內容）" };
    }
    if (!d || d.v !== 2 || typeof d.q2 !== "object")
      return { ok: false, msg: "這不是本站的備份檔" };
    if (replace) {
      save(REC_KEY, d.q2 || {});
      save(SEEN_KEY, d.seen || {});
      save(CH_KEY, d.chstat || {});
      save(SET_KEY, d.settings || {});
      save(NUM_KEY, d.numdrill || {});
    } else {
      var recs = load(REC_KEY, {});
      Object.keys(d.q2 || {}).forEach(function (id) {
        var a = recs[id];
        var b = d.q2[id];
        if (!a || (b.ts || 0) > (a.ts || 0)) recs[id] = b;
      });
      save(REC_KEY, recs);
      var seen = load(SEEN_KEY, {});
      Object.keys(d.seen || {}).forEach(function (id) {
        if (!seen[id] || d.seen[id] > seen[id]) seen[id] = d.seen[id];
      });
      save(SEEN_KEY, seen);
      var ch = load(CH_KEY, {});
      Object.keys(d.chstat || {}).forEach(function (k) {
        var a = ch[k];
        var b = d.chstat[k];
        if (!a || b[0] > a[0]) ch[k] = b;
      });
      save(CH_KEY, ch);
      var nd = load(NUM_KEY, {});
      Object.keys(d.numdrill || {}).forEach(function (k) {
        var a = nd[k];
        var b = d.numdrill[k];
        if (!a || (b.w || 0) + (b.s || 0) > (a.w || 0) + (a.s || 0)) nd[k] = b;
      });
      save(NUM_KEY, nd);
      if (d.settings && d.settings.grad && !settings().grad)
        setGrad(d.settings.grad);
    }
    return { ok: true, n: Object.keys(d.q2 || {}).length };
  }
  function backupDue() {
    var n = Object.keys(load(REC_KEY, {})).length;
    if (!n) return false;
    var last = load(BK_KEY, 0);
    return !last || Date.now() - last > 3 * 86400000;
  }

  var GY = (window.GYPractice = {
    BOOK_KEY: REC_KEY,
    REC_KEY: REC_KEY,
    SEEN_KEY: SEEN_KEY,
    CH_KEY: CH_KEY,
    level: "高業",
    load: load,
    save: save,
    pageInfo: pageInfo,
    pageKey: pageKey,
    qidOf: qidOf,
    qnoOf: qnoOf,
    grade: grade,
    isActiveWrong: isActiveWrong,
    gradN: gradN,
    setGrad: setGrad,
    backup: backup,
    restore: restore,
    markBackedUp: markBackedUp,
    backupDue: backupDue,
    cleanupRec: cleanupRec,
  });

  // ---- 章節頁的開關（只在有考古題、且不是刷題頁時出現） ----
  if (!document.querySelector(".q-item") || document.querySelector(".quiz"))
    return;
  var themeToggle = document.querySelector(".theme-toggle");
  if (!themeToggle) return;

  var modeToggle = document.createElement("button");
  modeToggle.type = "button";
  modeToggle.className = "theme-toggle";
  themeToggle.parentNode.insertBefore(modeToggle, themeToggle.nextSibling);

  function setMode(on) {
    document.body.classList.toggle("practice-on", on);
    if (on) {
      document.querySelectorAll(".q-item.answered").forEach(function (q) {
        q.classList.remove("answered");
        q.querySelectorAll(".opt.picked").forEach(function (o) {
          o.classList.remove("picked");
        });
      });
    }
    modeToggle.innerHTML =
      '<span class="theme-icon" aria-hidden="true">✎</span>' +
      (on ? "練習模式：開（點選項才對答案）" : "練習模式：關（答案直接顯示）");
    modeToggle.setAttribute("aria-pressed", String(on));
  }

  setMode(load(MODE_KEY, false) === true);
  modeToggle.addEventListener("click", function () {
    var on = !document.body.classList.contains("practice-on");
    save(MODE_KEY, on);
    setMode(on);
  });
})();
