/*
 * 词光 · 词库入口
 * 把内置词库统一整理为对象数组，便于 app.js 读取。
 */
(function () {
  "use strict";

  function normalize(rows, level) {
    if (!Array.isArray(rows)) return [];
    return rows
      .filter(function (row) {
        return Array.isArray(row) && row[0] && row[2];
      })
      .map(function (row) {
        return {
          word: String(row[0]).trim(),
          phonetic: String(row[1] || "").trim(),
          meaning: String(row[2]).trim(),
          example: String(row[3] || "").trim(),
          exampleZh: String(row[4] || "").trim(),
          level: level,
          source: "builtin"
        };
      });
  }

  function merge(curatedRows, fullRows, level) {
    var map = new Map();

    normalize(fullRows, level).forEach(function (word) {
      map.set(word.word.toLowerCase(), word);
    });

    normalize(curatedRows, level).forEach(function (word) {
      var key = word.word.toLowerCase();
      var previous = map.get(key);
      map.set(key, previous ? Object.assign({}, previous, word) : word);
    });

    return Array.from(map.values());
  }

  window.WORD_BANKS = {
    cet4: merge(window.WORD_BANKS_CET4, window.WORD_BANKS_KB_CET4, "cet4"),
    cet6: merge(window.WORD_BANKS_CET6, window.WORD_BANKS_KB_CET6, "cet6")
  };
})();
