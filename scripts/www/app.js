/* ============================================================
   词光 · 轻量背单词
   纯前端 · localStorage · Web Speech API
   ============================================================ */
(function () {
  "use strict";

  /* ---------- 常量与基础工具 ---------- */

  var STORAGE = {
    book: "wordlight.book.v1",
    wrong: "wordlight.wrong.v1",
    custom: "wordlight.custom.v1",
    sound: "wordlight.sound.v1",
    deck: "wordlight.deck.v1"
  };

  var DECK_META = {
    cet4: { label: "四级", name: "CET-4 词库", card: "CET-4 词库" },
    cet6: { label: "六级", name: "CET-6 词库", card: "CET-6 词库" },
    custom: { label: "我的词库", name: "我的词库", card: "我的词库" },
    book: { label: "生词本", name: "生词本", card: "生词本" },
    wrong: { label: "错词本", name: "错词本", card: "错词本" }
  };

  var VIEWS = ["study", "test", "book", "wrong", "library"];

  var SPEAK_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"></path><path d="M15.5 8.5a5 5 0 0 1 0 7"></path><path d="M18.5 5.5a9 9 0 0 1 0 13"></path></svg>';

  var EMPTY_ICONS = {
    book:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4.5h12a1 1 0 0 1 1 1V21l-7-4-7 4V5.5a1 1 0 0 1 1-1Z"></path></svg>',
    wrong:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z"></path><path d="m9 9 6 6m0-6-6 6"></path></svg>',
    library:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4"></path><path d="m7 9 5-5 5 5"></path><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"></path></svg>',
    spark:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 1.9 5.6L20 10.5l-6.1 1.9L12 18l-1.9-5.6L4 10.5l6.1-1.9L12 3Z"></path></svg>'
  };

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[char];
    });
  }

  function cleanText(value, maxLength) {
    return String(value == null ? "" : value)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLength || 500);
  }

  function wordKey(word) {
    return cleanText(word && word.word ? word.word : word, 100).toLowerCase();
  }

  function normalizeKey(value) {
    return String(value == null ? "" : value)
      .toLowerCase()
      .replace(/[\s_\-]+/g, "");
  }

  function shuffle(array) {
    var result = array.slice();
    for (var i = result.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = result[i];
      result[i] = result[j];
      result[j] = tmp;
    }
    return result;
  }

  function formatDate(timestamp) {
    var date = new Date(Number(timestamp) || 0);
    if (isNaN(date.getTime())) return "";
    return date.getMonth() + 1 + "/" + date.getDate();
  }

  /* ---------- 本地存储 ---------- */

  function readJSON(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      var value = JSON.parse(raw);
      return value == null ? fallback : value;
    } catch (error) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      toast("本地存储空间不足，最近的更改可能无法保存");
      return false;
    }
  }

  function readString(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function writeString(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (error) {
      toast("本地存储空间不足，最近的更改可能无法保存");
      return false;
    }
  }

  /* ---------- 词条规范化 ---------- */

  function normalizePhonetic(value) {
    var phonetic = cleanText(value, 80);
    if (!phonetic) return "";
    if (/^[/\[].*[/\]]$/.test(phonetic)) return phonetic;
    return "/" + phonetic.replace(/^[/\[]+|[/\]]+$/g, "") + "/";
  }

  function normalizeWord(raw, level) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    var word = cleanText(raw.word, 80);
    var meaning = cleanText(raw.meaning, 300);
    if (!word || !meaning) return null;
    return {
      word: word,
      phonetic: normalizePhonetic(raw.phonetic),
      meaning: meaning,
      example: cleanText(raw.example, 500),
      exampleZh: cleanText(raw.exampleZh, 500),
      level: level || cleanText(raw.level, 20) || "custom",
      source: raw.source === "builtin" ? "builtin" : "custom"
    };
  }

  function normalizeBank(rows, level) {
    var result = [];
    var seen = Object.create(null);
    if (!Array.isArray(rows)) return result;
    rows.forEach(function (row) {
      var word = normalizeWord(row, level);
      if (!word) return;
      var key = wordKey(word);
      if (!key || seen[key]) return;
      seen[key] = true;
      result.push(word);
    });
    return result;
  }

  function normalizeBook(rawList) {
    var result = [];
    var seen = Object.create(null);
    if (!Array.isArray(rawList)) return result;
    rawList.forEach(function (raw) {
      var word = normalizeWord(raw, raw && raw.level);
      if (!word) return;
      var key = wordKey(word);
      if (!key || seen[key]) return;
      seen[key] = true;
      word.addedAt = Number(raw.addedAt) || Date.now();
      word.missCount = Math.max(1, Number(raw.missCount) || 1);
      word.wrongCount = Math.max(1, Number(raw.wrongCount) || 1);
      result.push(word);
    });
    return result;
  }

  function bookCopy(word) {
    return {
      word: word.word,
      phonetic: word.phonetic,
      meaning: word.meaning,
      example: word.example,
      exampleZh: word.exampleZh,
      level: word.level || "custom",
      source: word.source || "custom"
    };
  }

  /* ---------- 内置词库 ---------- */

  var builtin = {
    cet4: normalizeBank(window.WORD_BANKS && window.WORD_BANKS.cet4, "cet4"),
    cet6: normalizeBank(window.WORD_BANKS && window.WORD_BANKS.cet6, "cet6")
  };

  /* ---------- 全局状态 ---------- */

  var savedDeck = readString(STORAGE.deck);
  var initialStateDeck = DECK_META[savedDeck] ? savedDeck : "cet4";

  var state = {
    view: "study",
    sound: readString(STORAGE.sound) !== "0",
    custom: normalizeBank(readJSON(STORAGE.custom, []), "custom"),
    book: normalizeBook(readJSON(STORAGE.book, [])),
    wrong: normalizeBook(readJSON(STORAGE.wrong, [])),
    importReport: null,
    study: {
      deck: initialStateDeck,
      queue: [],
      index: 0,
      revealed: false,
      known: 0,
      unknown: 0,
      done: false,
      lastResult: null
    },
    test: {
      status: "setup",
      deck: initialStateDeck,
      count: 10,
      questions: [],
      index: 0,
      answered: false,
      selected: null,
      correct: 0
    }
  };

  /* ---------- DOM ---------- */

  var dom = {
    soundToggle: $("#soundToggle"),
    soundLabel: $("#soundLabel"),
    tabs: $all("[data-view]"),
    panels: $all("[data-view-panel]"),
    bookBadge: $("#bookBadge"),
    wrongBadge: $("#wrongBadge"),

    studyDecks: $("#studyDecks"),
    reshuffleBtn: $("#reshuffleBtn"),
    studyStatus: $("#studyStatus"),
    studyProgressLabel: $("#studyProgressLabel"),
    studyProgress: $("#studyProgress"),
    studyProgressFill: $("#studyProgressFill"),
    studySessionStats: $("#studySessionStats"),
    flashcard: $("#flashcard"),
    cardDeckTag: $("#cardDeckTag"),
    studySpeakBtn: $("#studySpeakBtn"),
    studyWord: $("#studyWord"),
    studyPhonetic: $("#studyPhonetic"),
    recallHint: $("#recallHint"),
    studyAnswer: $("#studyAnswer"),
    studyMeaning: $("#studyMeaning"),
    studyExample: $("#studyExample"),
    studyExampleZh: $("#studyExampleZh"),
    studyExampleBox: $("#studyExample").closest(".example-box"),
    studyResultNote: $("#studyResultNote"),
    studyActions: $("#studyActions"),
    unknownBtn: $("#unknownBtn"),
    knownBtn: $("#knownBtn"),
    nextBtn: $("#nextBtn"),
    studyHintText: $("#studyHintText"),
    studyEmpty: $("#studyEmpty"),
    studyDone: $("#studyDone"),

    testSetup: $("#testSetup"),
    testPlay: $("#testPlay"),
    testResult: $("#testResult"),
    testDecks: $("#testDecks"),
    testCountPicker: $("#testCountPicker"),
    testPoolNote: $("#testPoolNote"),
    startTestBtn: $("#startTestBtn"),
    exitTestBtn: $("#exitTestBtn"),
    testProgressLabel: $("#testProgressLabel"),
    testProgress: $("#testProgress"),
    testProgressFill: $("#testProgressFill"),
    testScoreLabel: $("#testScoreLabel"),
    testTag: $("#testTag"),
    testSpeakBtn: $("#testSpeakBtn"),
    testWord: $("#testWord"),
    testPhonetic: $("#testPhonetic"),
    testChoices: $("#testChoices"),
    testFeedback: $("#testFeedback"),
    testFeedbackTitle: $("#testFeedbackTitle"),
    testFeedbackMeaning: $("#testFeedbackMeaning"),
    testFeedbackExample: $("#testFeedbackExample"),
    testFeedbackExampleZh: $("#testFeedbackExampleZh"),
    testNextBtn: $("#testNextBtn"),

    bookStartBtn: $("#bookStartBtn"),
    bookTestBtn: $("#bookTestBtn"),
    bookClearBtn: $("#bookClearBtn"),
    bookCountText: $("#bookCountText"),
    bookList: $("#bookList"),
    bookEmpty: $("#bookEmpty"),

    wrongStartBtn: $("#wrongStartBtn"),
    wrongTestBtn: $("#wrongTestBtn"),
    wrongClearBtn: $("#wrongClearBtn"),
    wrongCountText: $("#wrongCountText"),
    wrongList: $("#wrongList"),
    wrongEmpty: $("#wrongEmpty"),

    countCet4: $("#countCet4"),
    countCet6: $("#countCet6"),
    countCustom: $("#countCustom"),
    dropZone: $("#dropZone"),
    fileInput: $("#fileInput"),
    importReport: $("#importReport"),

    toast: $("#toast"),
    srLive: $("#srLive"),
    confirmDialog: $("#confirmDialog"),
    confirmTitle: $("#confirmTitle"),
    confirmMessage: $("#confirmMessage"),
    confirmOk: $("#confirmOk"),
    confirmCancel: $("#confirmCancel")
  };

  /* ---------- 通用 UI ---------- */

  var toastTimer = null;

  function toast(message) {
    if (!dom || !dom.toast) return;
    dom.toast.textContent = message;
    dom.toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      dom.toast.classList.remove("is-visible");
    }, 2400);
  }

  var confirmResolver = null;

  function confirmAction(title, message, confirmText) {
    if (!dom.confirmDialog || typeof dom.confirmDialog.showModal !== "function") {
      return Promise.resolve(window.confirm(title + "\n\n" + message));
    }

    if (confirmResolver) {
      confirmResolver(false);
      confirmResolver = null;
      if (dom.confirmDialog.open) dom.confirmDialog.close("cancel");
    }

    dom.confirmTitle.textContent = title;
    dom.confirmMessage.textContent = message;
    dom.confirmOk.textContent = confirmText || "确定";
    dom.confirmDialog.returnValue = "";

    return new Promise(function (resolve) {
      confirmResolver = resolve;
      dom.confirmDialog.showModal();
    });
  }

  function closeConfirm(ok) {
    if (!dom.confirmDialog.open) return;
    dom.confirmDialog.close(ok ? "ok" : "cancel");
  }

  /* ---------- 词库读取 ---------- */

  function deckWords(deck) {
    switch (deck) {
      case "cet4":
        return builtin.cet4;
      case "cet6":
        return builtin.cet6;
      case "custom":
        return state.custom;
      case "book":
        return state.book;
      case "wrong":
        return state.wrong;
      default:
        return [];
    }
  }

  function allWords() {
    var map = new Map();
    [builtin.cet4, builtin.cet6, state.custom, state.book, state.wrong].forEach(function (list) {
      list.forEach(function (word) {
        var key = wordKey(word);
        if (key && !map.has(key)) map.set(key, word);
      });
    });
    return Array.from(map.values());
  }

  /* ---------- 计数与按钮状态 ---------- */

  function refreshCounts() {
    var counts = {
      cet4: builtin.cet4.length,
      cet6: builtin.cet6.length,
      custom: state.custom.length,
      book: state.book.length,
      wrong: state.wrong.length
    };

    $all("[data-deck-count]").forEach(function (node) {
      var key = node.getAttribute("data-deck-count");
      node.textContent = String(counts[key] || 0);
    });

    dom.bookBadge.textContent = String(counts.book);
    dom.wrongBadge.textContent = String(counts.wrong);
    dom.countCet4.textContent = String(counts.cet4);
    dom.countCet6.textContent = String(counts.cet6);
    dom.countCustom.textContent = String(counts.custom);

    dom.bookCountText.textContent = counts.book ? "共 " + counts.book + " 个。" : "暂时还是空的。";
    dom.wrongCountText.textContent = counts.wrong ? "共 " + counts.wrong + " 个。" : "暂时还是空的。";

    dom.bookStartBtn.disabled = counts.book === 0;
    dom.bookTestBtn.disabled = counts.book === 0;
    dom.bookClearBtn.disabled = counts.book === 0;
    dom.wrongStartBtn.disabled = counts.wrong === 0;
    dom.wrongTestBtn.disabled = counts.wrong === 0;
    dom.wrongClearBtn.disabled = counts.wrong === 0;

    $all('[data-action="export-custom"], [data-action="clear-custom"]').forEach(function (button) {
      button.disabled = counts.custom === 0;
    });
  }

  function refreshStudyDeckButtons() {
    $all("[data-study-deck]").forEach(function (button) {
      var active = button.getAttribute("data-study-deck") === state.study.deck;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  function refreshTestDeckButtons() {
    $all("[data-test-deck]").forEach(function (button) {
      var active = button.getAttribute("data-test-deck") === state.test.deck;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  function refreshTestCountButtons() {
    $all("[data-test-count]").forEach(function (button) {
      var active = button.getAttribute("data-test-count") === String(state.test.count);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  /* ---------- 页面切换 ---------- */

  function setView(view) {
    if (VIEWS.indexOf(view) === -1) view = "study";
    state.view = view;

    dom.tabs.forEach(function (tab) {
      var active = tab.getAttribute("data-view") === view;
      tab.classList.toggle("is-active", active);
      if (active) {
        tab.setAttribute("aria-current", "page");
      } else {
        tab.removeAttribute("aria-current");
      }
    });

    dom.panels.forEach(function (panel) {
      var active = panel.getAttribute("data-view-panel") === view;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });

    if (view === "study") renderStudy();
    if (view === "test") renderTest();
    if (view === "book") renderBookView("book");
    if (view === "wrong") renderBookView("wrong");
    if (view === "library") refreshCounts();

    var titleMap = { study: "学习", test: "测试", book: "生词本", wrong: "错词本", library: "词库" };
    document.title = "词光 · " + titleMap[view];
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- 学习 ---------- */

  function startStudy(deck, options) {
    options = options || {};
    if (!DECK_META[deck]) deck = "cet4";

    var words = deckWords(deck).slice();
    if (options.shuffle !== false) words = shuffle(words);

    state.study = {
      deck: deck,
      queue: words,
      index: 0,
      revealed: false,
      known: 0,
      unknown: 0,
      done: false,
      lastResult: null
    };

    writeString(STORAGE.deck, deck);
    refreshStudyDeckButtons();
    renderStudy();

    if (options.speak && state.sound && words.length) {
      window.setTimeout(function () {
        if (state.view === "study" && state.study.queue.length && !state.study.revealed) {
          speak(words[0].word);
        }
      }, 260);
    }
  }

  function renderStudy() {
    var study = state.study;
    var total = study.queue.length;
    var empty = total === 0;
    var done = !empty && study.done;

    dom.studyStatus.hidden = empty || done;
    dom.flashcard.hidden = empty || done;
    dom.studyActions.hidden = empty || done || study.revealed;
    dom.nextBtn.hidden = empty || done || !study.revealed;
    dom.studyHintText.hidden = empty || done;
    dom.studyEmpty.hidden = !empty;
    dom.studyDone.hidden = !done;

    if (empty) {
      renderStudyEmpty();
      return;
    }

    if (done) {
      renderStudyDone();
      return;
    }

    var word = study.queue[study.index];
    if (!word) {
      study.done = true;
      renderStudy();
      return;
    }

    var completed = study.index + (study.revealed ? 1 : 0);
    var percent = Math.round((completed / total) * 100);

    dom.studyProgressLabel.textContent = "第 " + (study.index + 1) + " / " + total + " 个";
    dom.studyProgressFill.style.width = percent + "%";
    dom.studyProgress.setAttribute("aria-valuenow", String(percent));
    dom.studySessionStats.textContent = "认识 " + study.known + " · 不认识 " + study.unknown;

    dom.cardDeckTag.textContent = DECK_META[study.deck].card;
    dom.studyWord.textContent = word.word;
    dom.studyPhonetic.textContent = word.phonetic || "音标暂缺";
    dom.studySpeakBtn.setAttribute("data-say", word.word);
    dom.studySpeakBtn.setAttribute("aria-label", "朗读 " + word.word);

    dom.studyAnswer.hidden = !study.revealed;
    dom.recallHint.hidden = study.revealed;
    dom.studyActions.hidden = study.revealed;
    dom.nextBtn.hidden = !study.revealed;

    if (study.revealed) {
      dom.studyMeaning.textContent = word.meaning;
      var hasExample = !!(word.example || word.exampleZh);
      dom.studyExampleBox.hidden = !hasExample;
      dom.studyExample.textContent = word.example || "";
      dom.studyExample.hidden = !word.example;
      dom.studyExampleZh.textContent = word.exampleZh || "";
      dom.studyExampleZh.hidden = !word.exampleZh;

      if (study.lastResult === "unknown") {
        dom.studyResultNote.textContent = "已收入生词本 · 本次标记为“不认识”";
        dom.studyResultNote.classList.add("is-unknown");
      } else {
        dom.studyResultNote.textContent = "已标记为“认识”";
        dom.studyResultNote.classList.remove("is-unknown");
      }

      dom.srLive.textContent = word.word + "，" + word.meaning;
    } else {
      dom.srLive.textContent = "第 " + (study.index + 1) + " 个单词，" + word.word;
    }
  }

  function renderStudyEmpty() {
    var deck = state.study.deck;
    var config;

    if (deck === "custom") {
      config = {
        icon: EMPTY_ICONS.library,
        title: "我的词库还是空的",
        text: "导入一份自己的词表，就可以开始学习了。",
        action: "go-library",
        cta: "去导入词库"
      };
    } else if (deck === "book") {
      config = {
        icon: EMPTY_ICONS.book,
        title: "生词本还是空的",
        text: "学习时点击“不认识”的单词，会自动收进这里。",
        action: "start-study-cet4",
        cta: "去学习"
      };
    } else if (deck === "wrong") {
      config = {
        icon: EMPTY_ICONS.wrong,
        title: "错词本还是空的",
        text: "测试中答错的单词，会自动收进这里。",
        action: "go-test",
        cta: "去测试"
      };
    } else {
      config = {
        icon: EMPTY_ICONS.spark,
        title: "词库暂时没有内容",
        text: "请刷新页面重试，或导入一份自己的词库。",
        action: "go-library",
        cta: "前往词库"
      };
    }

    dom.studyEmpty.innerHTML =
      '<div class="empty-icon" aria-hidden="true">' + config.icon + "</div>" +
      "<h3>" + esc(config.title) + "</h3>" +
      "<p>" + esc(config.text) + "</p>" +
      '<button class="btn-primary" type="button" data-action="' + config.action + '">' + esc(config.cta) + "</button>";
  }

  function renderStudyDone() {
    var study = state.study;
    var total = study.queue.length;
    var percent = total ? Math.round((study.known / total) * 100) : 0;

    dom.studyDone.innerHTML =
      '<div class="done-mark" aria-hidden="true">✓</div>' +
      "<h3>这一轮完成了</h3>" +
      "<p>你完成了 " + total + " 个单词，认识率 " + percent + "%。</p>" +
      '<div class="done-stats">' +
      '<div class="done-stat"><strong>' + total + "</strong><span>本轮词数</span></div>" +
      '<div class="done-stat is-known"><strong>' + study.known + "</strong><span>认识</span></div>" +
      '<div class="done-stat is-unknown"><strong>' + study.unknown + "</strong><span>不认识</span></div>" +
      "</div>" +
      '<div class="done-actions">' +
      '<button class="btn-primary" type="button" data-action="restart-study">再来一轮</button>' +
      '<button class="text-btn" type="button" data-action="go-test-study">去测试</button>' +
      (study.unknown
        ? '<button class="text-btn" type="button" data-action="go-book">看看生词本</button>'
        : "") +
      "</div>";
  }

  function markStudy(result) {
    var study = state.study;
    if (study.revealed || study.done || !study.queue.length) return;

    var word = study.queue[study.index];
    if (!word) return;

    study.revealed = true;
    study.lastResult = result;

    if (result === "unknown") {
      study.unknown += 1;
      addToBook("book", word);
    } else {
      study.known += 1;
    }

    renderStudy();
    refreshCounts();

    if (window.innerWidth <= 640) {
      window.setTimeout(function () {
        if (state.view !== "study" || !state.study.revealed) return;
        var rect = dom.nextBtn.getBoundingClientRect();
        if (rect.bottom > window.innerHeight + 6) {
          dom.nextBtn.scrollIntoView({ behavior: "smooth", block: "end" });
        }
      }, 90);
    }
  }

  function nextStudy() {
    var study = state.study;
    if (!study.revealed || study.done || !study.queue.length) return;

    if (study.index + 1 >= study.queue.length) {
      study.done = true;
      study.revealed = false;
      renderStudy();
      return;
    }

    study.index += 1;
    study.revealed = false;
    study.lastResult = null;
    renderStudy();

    if (state.sound) {
      window.setTimeout(function () {
        if (state.view === "study" && state.study.queue.length && !state.study.revealed) {
          speak(state.study.queue[state.study.index].word);
        }
      }, 220);
    }
  }

  async function restartRound() {
    var study = state.study;
    if (study.known + study.unknown > 0) {
      var ok = await confirmAction(
        "重新开始这一轮？",
        "当前一轮的作答进度会清零，生词本和错词本不会受影响。",
        "重新开始"
      );
      if (!ok) return;
    }
    startStudy(study.deck, { speak: true });
  }

  /* ---------- 测试 ---------- */

  function buildQuestion(word, pool) {
    var correct = word.meaning;
    var used = Object.create(null);
    used[correct] = true;

    var distractors = [];
    var shuffledPool = shuffle(pool);

    for (var i = 0; i < shuffledPool.length && distractors.length < 3; i += 1) {
      var candidate = shuffledPool[i];
      if (wordKey(candidate) === wordKey(word)) continue;
      var meaning = candidate.meaning;
      if (!meaning || used[meaning]) continue;
      used[meaning] = true;
      distractors.push(meaning);
    }

    while (distractors.length < 3) {
      distractors.push("以上都不是");
    }

    var options = [{ text: correct, correct: true }];
    distractors.forEach(function (text) {
      options.push({ text: text, correct: false });
    });

    return {
      word: word,
      options: shuffle(options),
      answered: false,
      selected: null,
      userAnswer: null,
      isCorrect: false
    };
  }

  function startTest() {
    var deck = state.test.deck;
    var pool = deckWords(deck);

    if (!pool.length) {
      toast("这个词库还没有单词，无法开始测试");
      return;
    }

    var requested = state.test.count === "all" ? pool.length : Number(state.test.count) || 10;
    var count = Math.min(requested, pool.length);
    var picked = shuffle(pool).slice(0, count);
    var all = allWords();

    var questions = picked.map(function (word) {
      return buildQuestion(word, all);
    });

    state.test = {
      status: "playing",
      deck: deck,
      count: state.test.count,
      questions: questions,
      index: 0,
      answered: false,
      selected: null,
      correct: 0
    };

    renderTest();
  }

  function renderTest() {
    var test = state.test;

    dom.testSetup.hidden = test.status !== "setup";
    dom.testPlay.hidden = test.status !== "playing";
    dom.testResult.hidden = test.status !== "done";
    dom.exitTestBtn.hidden = test.status !== "playing";

    if (test.status === "setup") {
      renderTestSetup();
    } else if (test.status === "playing") {
      renderTestPlaying();
    } else {
      renderTestResult();
    }
  }

  function renderTestSetup() {
    refreshTestDeckButtons();
    refreshTestCountButtons();

    var poolSize = deckWords(state.test.deck).length;
    var requested = state.test.count === "all" ? poolSize : Math.min(Number(state.test.count) || 10, poolSize);

    if (poolSize) {
      dom.testPoolNote.textContent =
        "当前词库共 " + poolSize + " 个单词，将随机抽取 " + requested + " 个。答错的单词会自动进入错词本。";
      dom.startTestBtn.disabled = false;
      dom.startTestBtn.textContent = "开始测试（" + requested + " 题）";
    } else {
      dom.testPoolNote.textContent = "这个词库还没有单词，先去学习或导入词库吧。";
      dom.startTestBtn.disabled = true;
      dom.startTestBtn.textContent = "词库暂无可测单词";
    }
  }

  function renderTestPlaying() {
    var test = state.test;
    var question = test.questions[test.index];
    if (!question) return;

    var completed = test.index + (test.answered ? 1 : 0);
    var percent = Math.round((completed / test.questions.length) * 100);

    dom.testProgressLabel.textContent = "第 " + (test.index + 1) + " / " + test.questions.length + " 题";
    dom.testProgressFill.style.width = percent + "%";
    dom.testProgress.setAttribute("aria-valuenow", String(percent));
    dom.testScoreLabel.textContent = "答对 " + test.correct + " 题";

    dom.testTag.textContent = DECK_META[test.deck].card;
    dom.testWord.textContent = question.word.word;
    dom.testPhonetic.textContent = question.word.phonetic || "音标暂缺";
    dom.testSpeakBtn.setAttribute("data-say", question.word.word);
    dom.testSpeakBtn.setAttribute("aria-label", "朗读 " + question.word.word);

    dom.testChoices.innerHTML = question.options
      .map(function (option, index) {
        var className = "choice";
        if (test.answered) {
          if (option.correct) {
            className += " is-correct";
          } else if (index === test.selected) {
            className += " is-wrong";
          } else {
            className += " is-dim";
          }
        }

        return (
          '<button class="' + className + '" type="button" data-test-choice="' + index + '"' +
          (test.answered ? " disabled" : "") +
          '><span class="choice-letter">' + String.fromCharCode(65 + index) + "</span>" +
          "<span>" + esc(option.text) + "</span></button>"
        );
      })
      .join("");

    dom.testFeedback.hidden = !test.answered;

    if (test.answered) {
      var chosen = question.options[test.selected];
      var wasCorrect = !!(chosen && chosen.correct);
      dom.testFeedback.className = "feedback " + (wasCorrect ? "is-correct" : "is-wrong");
      dom.testFeedbackTitle.textContent = wasCorrect ? "答对了" : "答错了，已加入错词本";
      dom.testFeedbackMeaning.textContent = question.word.meaning;
      dom.testFeedbackExample.textContent = question.word.example || "";
      dom.testFeedbackExample.hidden = !question.word.example;
      dom.testFeedbackExampleZh.textContent = question.word.exampleZh || "";
      dom.testFeedbackExampleZh.hidden = !question.word.exampleZh;
      dom.testNextBtn.hidden = false;
      dom.testNextBtn.innerHTML =
        test.index + 1 >= test.questions.length
          ? '查看结果 <span aria-hidden="true">→</span>'
          : '下一题 <span aria-hidden="true">→</span>';
    } else {
      dom.testFeedback.hidden = true;
      dom.testNextBtn.hidden = true;
    }
  }

  function answerTest(index) {
    var test = state.test;
    if (test.status !== "playing" || test.answered) return;

    var question = test.questions[test.index];
    if (!question) return;

    var option = question.options[index];
    if (!option) return;

    test.answered = true;
    test.selected = index;
    question.answered = true;
    question.selected = index;
    question.userAnswer = option.text;
    question.isCorrect = !!option.correct;

    if (option.correct) {
      test.correct += 1;
    } else {
      addToBook("wrong", question.word);
    }

    renderTest();
    refreshCounts();
    dom.srLive.textContent = option.correct
      ? "回答正确"
      : "回答错误，正确答案是 " + question.word.meaning;
  }

  function nextTest() {
    var test = state.test;
    if (test.status !== "playing" || !test.answered) return;

    if (test.index + 1 >= test.questions.length) {
      test.status = "done";
      renderTest();
      return;
    }

    test.index += 1;
    test.answered = false;
    test.selected = null;
    renderTest();
  }

  function renderTestResult() {
    var test = state.test;
    var total = test.questions.length;
    var percent = total ? Math.round((test.correct / total) * 100) : 0;
    var wrongQuestions = test.questions.filter(function (question) {
      return question.answered && !question.isCorrect;
    });

    var title = "再巩固一下";
    var copy = "把不熟悉的词收进错词本，下次重点看。";
    if (percent >= 90) {
      title = "漂亮，几乎全对";
      copy = "状态很好，可以继续挑战更多单词。";
    } else if (percent >= 70) {
      title = "不错，基础很稳";
      copy = "少数词还需要再看一眼，保持这个节奏。";
    } else if (percent >= 50) {
      title = "有进步空间";
      copy = "错词已经进入错词本，复习一轮会更牢。";
    } else {
      title = "这些词值得再看一遍";
      copy = "不用着急，先弄清释义和例句，再来一组。";
    }

    var wrongHtml = "";
    if (wrongQuestions.length) {
      wrongHtml =
        '<div class="wrong-review">' +
        '<div class="wrong-review-head"><h4>本轮错词</h4><span>共 ' + wrongQuestions.length + " 个</span></div>" +
        '<div class="wrong-review-list">' +
        wrongQuestions
          .map(function (question) {
            return (
              '<div class="wrong-review-item">' +
              "<div><strong>" + esc(question.word.word) + "</strong><br><span>" +
              esc(question.word.phonetic || "音标暂缺") + "</span></div>" +
              "<div><span>" + esc(question.word.meaning) + "</span><br><span>你选了：" +
              esc(question.userAnswer || "—") + "</span></div>" +
              "</div>"
            );
          })
          .join("") +
        "</div></div>";
    } else {
      wrongHtml = '<p class="perfect-note">全部答对，这一组没有错词。</p>';
    }

    dom.testResult.innerHTML =
      '<div class="result-panel">' +
      '<div class="result-top">' +
      '<div class="score-ring" style="--score:' + percent + '"><strong>' + percent + '%</strong><span>正确率</span></div>' +
      '<div class="result-copy">' +
      "<h3>" + esc(title) + "</h3>" +
      "<p>" + esc(copy) + "</p>" +
      '<div class="result-numbers">' +
      "<span><b>" + test.correct + "</b> 答对</span>" +
      "<span><b>" + wrongQuestions.length + "</b> 错词</span>" +
      "<span><b>" + total + "</b> 总题数</span>" +
      "</div></div></div>" +
      wrongHtml +
      '<div class="result-actions">' +
      '<button class="btn-primary" type="button" data-action="restart-test">再测一组</button>' +
      (wrongQuestions.length
        ? '<button class="text-btn" type="button" data-action="go-wrong">去错词本</button>'
        : "") +
      '<button class="text-btn" type="button" data-action="test-setup">返回设置</button>' +
      "</div></div>";
  }

  function setTestDeck(deck) {
    if (!DECK_META[deck]) return;
    state.test.deck = deck;
    if (state.test.status === "setup") renderTest();
    else refreshTestDeckButtons();
  }

  function setTestCount(count) {
    state.test.count = String(count);
    if (state.test.status === "setup") renderTest();
  }

  function prepareTest(deck) {
    if (state.test.status === "playing") {
      setView("test");
      return;
    }

    var target = DECK_META[deck] ? deck : "cet4";
    if (!deckWords(target).length) {
      target = deckWords(state.study.deck).length ? state.study.deck : "cet4";
    }

    state.test.deck = target;
    state.test.status = "setup";
    setView("test");
  }

  async function exitTest() {
    var test = state.test;
    if (test.status !== "playing") {
      test.status = "setup";
      renderTest();
      return;
    }

    if (test.index > 0 || test.answered) {
      var ok = await confirmAction(
        "退出本次测试？",
        "本次测试的答题进度不会保留，但答错的单词已经进入错词本。",
        "退出测试"
      );
      if (!ok) return;
    }

    state.test.status = "setup";
    state.test.questions = [];
    state.test.index = 0;
    state.test.answered = false;
    state.test.selected = null;
    state.test.correct = 0;
    renderTest();
  }

  /* ---------- 生词本 / 错词本 ---------- */

  function addToBook(type, word) {
    var list = type === "book" ? state.book : state.wrong;
    var key = wordKey(word);
    if (!key) return;

    var existingIndex = list.findIndex(function (item) {
      return wordKey(item) === key;
    });

    if (existingIndex >= 0) {
      var existing = list[existingIndex];
      if (type === "book") {
        existing.missCount = (existing.missCount || 1) + 1;
      } else {
        existing.wrongCount = (existing.wrongCount || 1) + 1;
      }
      existing.lastAt = Date.now();
      list.splice(existingIndex, 1);
      list.unshift(existing);
    } else {
      var entry = bookCopy(word);
      entry.addedAt = Date.now();
      entry.lastAt = Date.now();
      entry.missCount = 1;
      entry.wrongCount = 1;
      list.unshift(entry);
    }

    writeJSON(type === "book" ? STORAGE.book : STORAGE.wrong, list);
    refreshCounts();
  }

  function renderBookView(type) {
    var isBook = type === "book";
    var list = isBook ? state.book : state.wrong;
    var listElement = isBook ? dom.bookList : dom.wrongList;
    var emptyElement = isBook ? dom.bookEmpty : dom.wrongEmpty;

    if (!list.length) {
      listElement.innerHTML = "";
      emptyElement.hidden = false;
      emptyElement.innerHTML =
        '<div class="empty-icon" aria-hidden="true">' +
        (isBook ? EMPTY_ICONS.book : EMPTY_ICONS.wrong) +
        "</div>" +
        "<h3>" + (isBook ? "生词本还是空的" : "错词本还是空的") + "</h3>" +
        "<p>" +
        (isBook
          ? "学习时点击“不认识”的单词，会自动收进这里。"
          : "测试中答错的单词，会自动收进这里。") +
        "</p>" +
        '<button class="btn-primary" type="button" data-action="' +
        (isBook ? "start-study-cet4" : "go-test") +
        '">' + (isBook ? "去学习" : "去测试") + "</button>";
      return;
    }

    emptyElement.hidden = true;
    listElement.innerHTML = list
      .map(function (word) {
        var key = wordKey(word);
        var metaText = isBook
          ? "陌生 " + (word.missCount || 1) + " 次"
          : "错 " + (word.wrongCount || 1) + " 次";
        var dateText = formatDate(word.addedAt);
        if (dateText) metaText += " · " + dateText;

        return (
          '<article class="word-item">' +
          "<div>" +
          '<div class="word-item-head">' +
          "<h3>" + esc(word.word) + "</h3>" +
          (word.phonetic ? '<span class="phonetic">' + esc(word.phonetic) + "</span>" : "") +
          '<button class="icon-btn" type="button" data-say="' + esc(word.word) + '" aria-label="朗读 ' + esc(word.word) + '">' +
          SPEAK_ICON +
          "</button>" +
          "</div>" +
          '<p class="item-meaning">' + esc(word.meaning) + "</p>" +
          (word.example ? '<p class="item-example">' + esc(word.example) + "</p>" : "") +
          (word.exampleZh ? '<p class="item-example-zh">' + esc(word.exampleZh) + "</p>" : "") +
          "</div>" +
          '<div class="item-side">' +
          '<span class="item-meta">' + esc(metaText) + "</span>" +
          '<button class="item-remove" type="button" data-remove-book="' + (isBook ? "book" : "wrong") +
          '" data-key="' + esc(key) + '">移出</button>' +
          "</div></article>"
        );
      })
      .join("");
  }

  function pruneStudyQueue(removedKey) {
    var study = state.study;
    if (study.deck !== "book" && study.deck !== "wrong") return;
    if (study.done) return;

    var current = study.queue[study.index];
    var currentWasRemoved = current && wordKey(current) === removedKey;

    study.queue = study.queue.filter(function (word) {
      return wordKey(word) !== removedKey;
    });

    if (!study.queue.length) {
      study.index = 0;
      study.revealed = false;
      study.lastResult = null;
    } else {
      if (study.index >= study.queue.length) study.index = study.queue.length - 1;
      if (currentWasRemoved) {
        study.revealed = false;
        study.lastResult = null;
      }
    }

    if (state.view === "study") renderStudy();
  }

  function removeBookItem(type, key) {
    var list = type === "book" ? state.book : state.wrong;
    var index = list.findIndex(function (word) {
      return wordKey(word) === key;
    });
    if (index < 0) return;

    list.splice(index, 1);
    writeJSON(type === "book" ? STORAGE.book : STORAGE.wrong, list);
    refreshCounts();
    renderBookView(type);
    pruneStudyQueue(key);
    toast("已从" + (type === "book" ? "生词本" : "错词本") + "移出");
  }

  async function clearBook(type) {
    var isBook = type === "book";
    var list = isBook ? state.book : state.wrong;
    if (!list.length) return;

    var ok = await confirmAction(
      "清空" + (isBook ? "生词本" : "错词本") + "？",
      "此操作只会清空当前列表，内置词库不会受到影响。",
      "清空"
    );
    if (!ok) return;

    if (isBook) {
      state.book = [];
      writeJSON(STORAGE.book, state.book);
    } else {
      state.wrong = [];
      writeJSON(STORAGE.wrong, state.wrong);
    }

    refreshCounts();
    renderBookView(type);

    if (state.study.deck === type) {
      startStudy(type, { speak: false });
    }

    toast((isBook ? "生词本" : "错词本") + "已清空");
  }

  /* ---------- 导入 ---------- */

  var FIELD_ALIASES = {
    word: ["word", "en", "english", "term", "单词", "英文"],
    phonetic: ["phonetic", "ipa", "pronunciation", "音标"],
    meaning: ["meaning", "zh", "chinese", "translation", "definition", "中文", "释义", "意思"],
    example: ["example", "sentence", "exampleen", "例句"],
    exampleZh: ["examplezh", "sentencezh", "exampletranslation", "例句翻译", "例句中文"]
  };

  function pickAlias(object, aliases) {
    if (!object || typeof object !== "object") return undefined;
    var keys = Object.keys(object);
    for (var i = 0; i < keys.length; i += 1) {
      if (aliases.indexOf(normalizeKey(keys[i])) !== -1) return object[keys[i]];
    }
    return undefined;
  }

  function normalizeImportItem(item) {
    if (Array.isArray(item)) {
      return normalizeWord(
        {
          word: item[0],
          phonetic: item[1],
          meaning: item[2],
          example: item[3],
          exampleZh: item[4]
        },
        "custom"
      );
    }

    if (!item || typeof item !== "object") return null;

    return normalizeWord(
      {
        word: pickAlias(item, FIELD_ALIASES.word),
        phonetic: pickAlias(item, FIELD_ALIASES.phonetic),
        meaning: pickAlias(item, FIELD_ALIASES.meaning),
        example: pickAlias(item, FIELD_ALIASES.example),
        exampleZh: pickAlias(item, FIELD_ALIASES.exampleZh)
      },
      "custom"
    );
  }

  function parseJSONImport(text) {
    var data;
    try {
      data = JSON.parse(text.replace(/^\uFEFF/, ""));
    } catch (error) {
      throw new Error("JSON 格式有误，请检查逗号、引号是否配对");
    }

    var items = null;
    if (Array.isArray(data)) {
      items = data;
    } else if (data && Array.isArray(data.words)) {
      items = data.words;
    } else if (data && Array.isArray(data.data)) {
      items = data.data;
    } else if (data && Array.isArray(data.list)) {
      items = data.list;
    }

    if (!items) {
      throw new Error("JSON 顶层需要是数组，或包含 words / data / list 数组");
    }

    var words = [];
    var errors = [];

    items.forEach(function (item, index) {
      var word = normalizeImportItem(item);
      if (word) {
        words.push(word);
      } else {
        errors.push("JSON 第 " + (index + 1) + " 条：缺少单词或中文释义");
      }
    });

    return { words: words, errors: errors };
  }

  function parseCSV(text) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    for (var i = 0; i < text.length; i += 1) {
      var char = text[i];

      if (inQuotes) {
        if (char === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          field += char;
        }
      } else if (char === '"') {
        inQuotes = true;
      } else if (char === ",") {
        row.push(field);
        field = "";
      } else if (char === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (char !== "\r") {
        field += char;
      }
    }

    if (field.length || row.length) {
      row.push(field);
      rows.push(row);
    }

    return rows.filter(function (item) {
      return item.some(function (cell) {
        return String(cell).trim() !== "";
      });
    });
  }

  function parseCSVImport(text) {
    var rows = parseCSV(text.replace(/^\uFEFF/, ""));
    if (!rows.length) throw new Error("CSV 文件没有内容");

    var header = rows[0].map(normalizeKey);
    var mapping = {};
    Object.keys(FIELD_ALIASES).forEach(function (field) {
      var index = header.findIndex(function (cell) {
        return FIELD_ALIASES[field].indexOf(cell) !== -1;
      });
      if (index !== -1) mapping[field] = index;
    });

    var hasHeader = mapping.word !== undefined || mapping.meaning !== undefined;
    var start = hasHeader ? 1 : 0;

    if (!hasHeader) {
      mapping = { word: 0, phonetic: 1, meaning: 2, example: 3, exampleZh: 4 };
    }

    var words = [];
    var errors = [];

    rows.slice(start).forEach(function (row, offset) {
      var lineNumber = start + offset + 1;
      var word = normalizeWord(
        {
          word: row[mapping.word],
          phonetic: mapping.phonetic !== undefined ? row[mapping.phonetic] : "",
          meaning: row[mapping.meaning],
          example: mapping.example !== undefined ? row[mapping.example] : "",
          exampleZh: mapping.exampleZh !== undefined ? row[mapping.exampleZh] : ""
        },
        "custom"
      );

      if (word) {
        words.push(word);
      } else {
        errors.push("CSV 第 " + lineNumber + " 行：缺少单词或中文释义");
      }
    });

    return { words: words, errors: errors };
  }

  function parseTXTImport(text) {
    var lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
    var words = [];
    var errors = [];

    lines.forEach(function (line, index) {
      var trimmed = line.trim();
      if (!trimmed || trimmed.charAt(0) === "#") return;

      var parts = null;

      if (trimmed.indexOf("|") !== -1) {
        parts = trimmed.split("|").map(function (part) { return part.trim(); });
      } else if (trimmed.indexOf("\t") !== -1) {
        parts = trimmed.split("\t").map(function (part) { return part.trim(); });
      } else {
        var separated = trimmed.match(/^([A-Za-z][A-Za-z'’.\- ]*?)\s+(?:[-–—]|:)\s+(.+)$/);
        if (separated) {
          parts = [separated[1].trim(), "", separated[2].trim(), "", ""];
        } else {
          var colonMatch = trimmed.match(/^([A-Za-z][A-Za-z'’.\- ]*?)[：:]\s*(.+)$/);
          if (colonMatch) {
            parts = [colonMatch[1].trim(), "", colonMatch[2].trim(), "", ""];
          } else if (trimmed.indexOf(",") !== -1) {
            var csvRows = parseCSV(trimmed);
            parts = csvRows[0] || null;
          }
        }
      }

      if (!parts) {
        errors.push("TXT 第 " + (index + 1) + " 行：缺少分隔符（可用 |、Tab 或逗号）");
        return;
      }

      if (parts.length === 2) {
        parts = [parts[0], "", parts[1], "", ""];
      }

      var word = normalizeWord(
        {
          word: parts[0],
          phonetic: parts[1],
          meaning: parts[2],
          example: parts[3],
          exampleZh: parts[4]
        },
        "custom"
      );

      if (word) {
        words.push(word);
      } else {
        errors.push("TXT 第 " + (index + 1) + " 行：缺少单词或中文释义");
      }
    });

    return { words: words, errors: errors };
  }

  function parseImportText(text, filename) {
    var extension = String(filename || "").split(".").pop().toLowerCase();
    var trimmed = text.trim();

    if (extension === "json") return parseJSONImport(text);
    if (extension === "csv") return parseCSVImport(text);
    if (extension === "txt") return parseTXTImport(text);

    if (trimmed.charAt(0) === "[" || trimmed.charAt(0) === "{") return parseJSONImport(text);
    if (trimmed.indexOf(",") !== -1) return parseCSVImport(text);
    return parseTXTImport(text);
  }

  function mergeCustom(words) {
    var map = new Map();
    state.custom.forEach(function (word) {
      map.set(wordKey(word), word);
    });

    var added = 0;
    var updated = 0;

    words.forEach(function (word) {
      var key = wordKey(word);
      if (!key) return;
      if (map.has(key)) {
        var previous = map.get(key);
        map.set(key, Object.assign({}, previous, word, {
          addedAt: previous.addedAt || Date.now()
        }));
        updated += 1;
      } else {
        map.set(key, Object.assign({}, word, { addedAt: Date.now() }));
        added += 1;
      }
    });

    state.custom = Array.from(map.values());
    writeJSON(STORAGE.custom, state.custom);
    return { added: added, updated: updated, total: words.length };
  }

  function renderImportReport() {
    var report = state.importReport;
    if (!report) {
      dom.importReport.hidden = true;
      dom.importReport.innerHTML = "";
      return;
    }

    var success = report.added + report.updated > 0;
    var html = "<strong>" + (success ? "导入完成" : "未能导入") + "</strong>";

    if (success) {
      html += "：新增 " + report.added + " 个，更新 " + report.updated + " 个";
      if (report.files && report.files.length) {
        html += "。文件：" + report.files.map(esc).join("、");
      }
      html += "。";
    } else {
      html += "：没有读到有效的单词。";
    }

    if (report.errors && report.errors.length) {
      html +=
        '<ul>' +
        report.errors.slice(0, 5).map(function (error) {
          return "<li>" + esc(error) + "</li>";
        }).join("") +
        (report.errors.length > 5
          ? "<li>还有 " + (report.errors.length - 5) + " 条问题未显示</li>"
          : "") +
        "</ul>";
    }

    dom.importReport.hidden = false;
    dom.importReport.className = "import-report" + (success ? "" : " is-error");
    dom.importReport.innerHTML = html;
  }

  async function handleFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;

    if (files.length > 10) {
      toast("一次最多处理 10 个文件");
      files = files.slice(0, 10);
    }

    var collected = [];
    var errors = [];

    for (var i = 0; i < files.length; i += 1) {
      var file = files[i];
      if (file.size > 4 * 1024 * 1024) {
        errors.push(file.name + "：文件超过 4 MB");
        continue;
      }

      try {
        var text = await file.text();
        var parsed = parseImportText(text, file.name);
        collected = collected.concat(parsed.words);
        errors = errors.concat(parsed.errors.map(function (error) {
          return file.name + " · " + error;
        }));
      } catch (error) {
        errors.push(file.name + "：" + (error.message || "读取失败"));
      }
    }

    if (!collected.length) {
      state.importReport = { added: 0, updated: 0, total: 0, files: files.map(function (file) { return file.name; }), errors: errors };
      renderImportReport();
      toast("没有读到有效单词，请检查文件格式");
      return;
    }

    var result = mergeCustom(collected);
    state.importReport = {
      added: result.added,
      updated: result.updated,
      total: result.total,
      files: files.map(function (file) { return file.name; }),
      errors: errors
    };

    renderImportReport();
    refreshCounts();

    if (state.study.deck === "custom" && !state.study.queue.length) {
      startStudy("custom", { speak: false });
    }
    if (state.view === "test" && state.test.status === "setup") {
      renderTest();
    }

    toast("导入完成：新增 " + result.added + " 个单词");
  }

  function csvCell(value) {
    var text = String(value == null ? "" : value);
    if (/[",\r\n]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  function downloadFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1200);
  }

  function exportableWord(word) {
    return {
      word: word.word,
      phonetic: word.phonetic,
      meaning: word.meaning,
      example: word.example,
      exampleZh: word.exampleZh
    };
  }

  function downloadJSONTemplate() {
    var template = [
      {
        word: "example",
        phonetic: "/ɪɡˈzæmpəl/",
        meaning: "n. 例子；榜样",
        example: "This is a good example.",
        exampleZh: "这是一个好例子。"
      },
      {
        word: "improve",
        phonetic: "/ɪmˈpruːv/",
        meaning: "v. 改善；提高",
        example: "Practice will improve your English.",
        exampleZh: "练习会提高你的英语水平。"
      }
    ];
    downloadFile("wordlight-template.json", JSON.stringify(template, null, 2), "application/json;charset=utf-8");
    toast("JSON 模板已开始下载");
  }

  function downloadCSVTemplate() {
    var rows = [
      ["word", "phonetic", "meaning", "example", "exampleZh"],
      ["example", "/ɪɡˈzæmpəl/", "n. 例子；榜样", "This is a good example.", "这是一个好例子。"],
      ["improve", "/ɪmˈpruːv/", "v. 改善；提高", "Practice will improve your English.", "练习会提高你的英语水平。"]
    ];
    var csv = "\uFEFF" + rows.map(function (row) {
      return row.map(csvCell).join(",");
    }).join("\r\n");
    downloadFile("wordlight-template.csv", csv, "text/csv;charset=utf-8");
    toast("CSV 模板已开始下载");
  }

  function exportCustom() {
    if (!state.custom.length) {
      toast("我的词库还是空的");
      return;
    }
    var json = JSON.stringify(state.custom.map(exportableWord), null, 2);
    downloadFile("wordlight-my-words.json", json, "application/json;charset=utf-8");
    toast("我的词库已开始下载");
  }

  async function clearCustom() {
    if (!state.custom.length) return;
    var ok = await confirmAction(
      "清空我的词库？",
      "只会删除导入的单词，内置四六级词库、生词本和错词本不会受影响。",
      "清空词库"
    );
    if (!ok) return;

    state.custom = [];
    state.importReport = null;
    writeJSON(STORAGE.custom, state.custom);
    renderImportReport();
    refreshCounts();

    if (state.study.deck === "custom") {
      startStudy("custom", { speak: false });
    }
    if (state.view === "test" && state.test.status === "setup") {
      renderTest();
    }

    toast("我的词库已清空");
  }

  /* ---------- 发音 ---------- */

  var voices = [];
  var speechSupported = typeof window.speechSynthesis !== "undefined" && typeof window.SpeechSynthesisUtterance !== "undefined";

  function refreshVoices() {
    if (!speechSupported) return;
    try {
      voices = window.speechSynthesis.getVoices().filter(function (voice) {
        return /^en([-_]|$)/i.test(voice.lang);
      });
    } catch (error) {
      voices = [];
    }
  }

  function chooseVoice() {
    if (!voices.length) return null;
    var preferred = voices.find(function (voice) {
      return /Samantha|Aria|Jenny|Google US English|Zira/i.test(voice.name);
    });
    if (preferred) return preferred;
    return (
      voices.find(function (voice) { return /^en-US/i.test(voice.lang); }) ||
      voices.find(function (voice) { return /^en-GB/i.test(voice.lang); }) ||
      voices[0]
    );
  }

  function speak(text, options) {
    options = options || {};
    var word = cleanText(text, 100);
    if (!word) return;

    if (!state.sound) {
      if (options.notify) toast("发音已关闭，点右上角开启");
      return;
    }

    if (!speechSupported) {
      toast("当前浏览器不支持语音朗读");
      return;
    }

    try {
      window.speechSynthesis.cancel();
      var utterance = new window.SpeechSynthesisUtterance(word);
      utterance.lang = "en-US";
      utterance.rate = 0.86;
      utterance.pitch = 1;
      var voice = chooseVoice();
      if (voice) utterance.voice = voice;
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      toast("发音失败，请检查系统语音包");
    }
  }

  function updateSoundUI() {
    if (!speechSupported) {
      state.sound = false;
      dom.soundToggle.disabled = true;
      dom.soundToggle.setAttribute("aria-pressed", "false");
      dom.soundLabel.textContent = "不支持发音";
      dom.soundToggle.title = "当前浏览器不支持语音合成";
      return;
    }

    dom.soundToggle.disabled = false;
    dom.soundToggle.setAttribute("aria-pressed", String(state.sound));
    dom.soundLabel.textContent = state.sound ? "发音开" : "发音关";
    dom.soundToggle.title = state.sound ? "关闭发音" : "开启发音";
  }

  function toggleSound() {
    if (!speechSupported) {
      toast("当前浏览器不支持语音合成，请使用 Chrome、Edge 或 Safari");
      return;
    }

    state.sound = !state.sound;
    writeString(STORAGE.sound, state.sound ? "1" : "0");
    updateSoundUI();

    if (!state.sound) {
      try {
        window.speechSynthesis.cancel();
      } catch (error) {
        /* ignore */
      }
      toast("发音已关闭");
    } else {
      toast("发音已开启");
    }
  }

  /* ---------- 操作分发 ---------- */

  function handleAction(action) {
    switch (action) {
      case "go-library":
        setView("library");
        break;
      case "start-study-cet4":
        setView("study");
        startStudy("cet4", { speak: true });
        break;
      case "restart-study":
        startStudy(state.study.deck, { speak: true });
        break;
      case "go-test":
        prepareTest(state.study.deck);
        break;
      case "go-test-study":
        prepareTest(state.study.deck);
        break;
      case "go-book":
        setView("book");
        break;
      case "go-wrong":
        setView("wrong");
        break;
      case "restart-test":
        startTest();
        break;
      case "test-setup":
        state.test.status = "setup";
        renderTest();
        break;
      case "download-json-template":
        downloadJSONTemplate();
        break;
      case "download-csv-template":
        downloadCSVTemplate();
        break;
      case "export-custom":
        exportCustom();
        break;
      case "clear-custom":
        clearCustom();
        break;
      default:
        break;
    }
  }

  /* ---------- 事件绑定 ---------- */

  function bindEvents() {
    dom.soundToggle.addEventListener("click", toggleSound);

    dom.tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        setView(tab.getAttribute("data-view"));
      });
    });

    dom.unknownBtn.addEventListener("click", function () {
      markStudy("unknown");
    });

    dom.knownBtn.addEventListener("click", function () {
      markStudy("known");
    });

    dom.nextBtn.addEventListener("click", nextStudy);
    dom.reshuffleBtn.addEventListener("click", restartRound);

    dom.studyDecks.addEventListener("click", function (event) {
      var button = event.target.closest("[data-study-deck]");
      if (!button) return;
      var deck = button.getAttribute("data-study-deck");
      if (deck === state.study.deck) return;
      startStudy(deck, { speak: true });
    });

    dom.testDecks.addEventListener("click", function (event) {
      var button = event.target.closest("[data-test-deck]");
      if (!button) return;
      setTestDeck(button.getAttribute("data-test-deck"));
    });

    dom.testCountPicker.addEventListener("click", function (event) {
      var button = event.target.closest("[data-test-count]");
      if (!button) return;
      setTestCount(button.getAttribute("data-test-count"));
    });

    dom.startTestBtn.addEventListener("click", startTest);
    dom.exitTestBtn.addEventListener("click", exitTest);
    dom.testNextBtn.addEventListener("click", nextTest);

    dom.bookStartBtn.addEventListener("click", function () {
      setView("study");
      startStudy("book", { speak: true });
    });

    dom.bookTestBtn.addEventListener("click", function () {
      prepareTest("book");
    });

    dom.bookClearBtn.addEventListener("click", function () {
      clearBook("book");
    });

    dom.wrongStartBtn.addEventListener("click", function () {
      setView("study");
      startStudy("wrong", { speak: true });
    });

    dom.wrongTestBtn.addEventListener("click", function () {
      prepareTest("wrong");
    });

    dom.wrongClearBtn.addEventListener("click", function () {
      clearBook("wrong");
    });

    dom.dropZone.addEventListener("click", function () {
      dom.fileInput.click();
    });

    dom.dropZone.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        dom.fileInput.click();
      }
    });

    dom.fileInput.addEventListener("change", function () {
      handleFiles(dom.fileInput.files);
      dom.fileInput.value = "";
    });

    ["dragenter", "dragover"].forEach(function (eventName) {
      dom.dropZone.addEventListener(eventName, function (event) {
        event.preventDefault();
        event.stopPropagation();
        dom.dropZone.classList.add("is-dragover");
      });
    });

    ["dragleave", "dragend"].forEach(function (eventName) {
      dom.dropZone.addEventListener(eventName, function (event) {
        event.preventDefault();
        event.stopPropagation();
        dom.dropZone.classList.remove("is-dragover");
      });
    });

    dom.dropZone.addEventListener("drop", function (event) {
      event.preventDefault();
      event.stopPropagation();
      dom.dropZone.classList.remove("is-dragover");
      handleFiles(event.dataTransfer.files);
    });

    document.addEventListener("dragover", function (event) {
      if (!event.target.closest || !event.target.closest("#dropZone")) {
        event.preventDefault();
      }
    });

    document.addEventListener("drop", function (event) {
      if (!event.target.closest || !event.target.closest("#dropZone")) {
        event.preventDefault();
      }
    });

    dom.confirmOk.addEventListener("click", function () {
      closeConfirm(true);
    });

    dom.confirmCancel.addEventListener("click", function () {
      closeConfirm(false);
    });

    dom.confirmDialog.addEventListener("cancel", function (event) {
      event.preventDefault();
      closeConfirm(false);
    });

    dom.confirmDialog.addEventListener("close", function () {
      if (!confirmResolver) return;
      var result = dom.confirmDialog.returnValue === "ok";
      var resolve = confirmResolver;
      confirmResolver = null;
      resolve(result);
    });

    document.addEventListener("click", function (event) {
      var actionButton = event.target.closest("[data-action]");
      if (actionButton) {
        handleAction(actionButton.getAttribute("data-action"));
        return;
      }

      var speakButton = event.target.closest("[data-say]");
      if (speakButton) {
        speak(speakButton.getAttribute("data-say"), { notify: true });
        return;
      }

      var removeButton = event.target.closest("[data-remove-book]");
      if (removeButton) {
        removeBookItem(
          removeButton.getAttribute("data-remove-book"),
          removeButton.getAttribute("data-key")
        );
        return;
      }

      var choiceButton = event.target.closest("[data-test-choice]");
      if (choiceButton) {
        answerTest(Number(choiceButton.getAttribute("data-test-choice")));
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;

      var target = event.target;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (dom.confirmDialog.open) return;

      if (event.key === "Escape") {
        if (state.view === "test" && state.test.status === "playing") {
          exitTest();
        }
        return;
      }

      if (state.view === "study") {
        var study = state.study;
        if (!study.queue.length || study.done) return;

        if (!study.revealed) {
          if (event.key === "1" || event.key === "ArrowLeft") {
            event.preventDefault();
            markStudy("unknown");
          } else if (event.key === "2" || event.key === "ArrowRight") {
            event.preventDefault();
            markStudy("known");
          }
        } else if (event.key === "Enter" || event.key === " ") {
          if (target && target.closest && target.closest("button")) return;
          event.preventDefault();
          nextStudy();
        }
      } else if (state.view === "test" && state.test.status === "playing") {
        var test = state.test;
        if (!test.answered && /^[1-4]$/.test(event.key)) {
          event.preventDefault();
          answerTest(Number(event.key) - 1);
        } else if (test.answered && (event.key === "Enter" || event.key === " ")) {
          if (target && target.closest && target.closest("button")) return;
          event.preventDefault();
          nextTest();
        }
      }
    });
  }

  /* ---------- 启动 ---------- */

  function init() {
    refreshVoices();
    if (speechSupported && typeof window.speechSynthesis.addEventListener === "function") {
      window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
    }

    updateSoundUI();
    refreshCounts();
    startStudy(initialStateDeck, { speak: false });
    renderTest();
    renderBookView("book");
    renderBookView("wrong");
    setView("study");

    if (!builtin.cet4.length && !builtin.cet6.length) {
      toast("内置词库加载失败，请检查 words 相关脚本");
    }
  }

  bindEvents();
  init();
})();
