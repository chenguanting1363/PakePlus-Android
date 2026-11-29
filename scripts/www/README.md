# 词光 · 轻量背单词

一个纯前端的英语背单词网页：单词卡、四选一测试、生词本、错词本、自定义词库导入和浏览器发音，全部本地运行。

![词光界面预览](preview.jpg)

## 直接使用

双击 `index.html` 即可在浏览器中打开（推荐 Chrome / Edge / Safari）。

如果希望用本地服务器打开：

```bash
python -m http.server 8000
# 然后访问 http://127.0.0.1:8000/
```

## 功能

- **学习模式**：开始只显示英文和音标，点“认识 / 不认识”后才显示中文释义和例句。
- **生词本**：学习时点“不认识”的单词自动加入；可复习、测试、移出或清空。
- **测试模式**：英译中四选一，答错自动进错词本；可以选 10 题、20 题或 50 题。
- **错词本**：集中复习测试中答错的词，记录错误次数。
- **词库**：内置 4,547 个 CET-4、4,006 个 CET-6 去重词条，共 8,553 词；保留精选词条优先覆盖，没有例句的词条留空。
- **导入**：支持 JSON、CSV、TXT，可一次导入多个文件；支持导出自己的词库。
- **发音**：使用浏览器免费 Web Speech API，不加载外部音频；右上角可随时关闭发音。
- **本地存储**：生词本、错词本、自定义词库、发音开关都保存在 `localStorage`，不上传服务器。
- **键盘**：`1` 不认识、`2` 认识、`Enter` 继续；测试中 `1–4` 选答案。

## 导入格式

### JSON

顶层为数组，或 `{ "words": [...] }` / `{ "data": [...] }` / `{ "list": [...] }`。

```json
[
  {
    "word": "example",
    "phonetic": "/ɪɡˈzæmpəl/",
    "meaning": "n. 例子；榜样",
    "example": "This is a good example.",
    "exampleZh": "这是一个好例子。"
  }
]
```

也支持字段别名：`en / english / 单词`、`zh / chinese / translation / 释义`、`ipa / pronunciation / 音标`、`sentence / 例句`。

### CSV

首行可以是列名，也可以直接按下面的顺序排列：

```csv
word,phonetic,meaning,example,exampleZh
example,/ɪɡˈzæmpəl/,n. 例子；榜样,This is a good example.,这是一个好例子。
```

### TXT

每行一个单词，用 `|` 或 Tab 分隔，顺序为 `单词 | 音标 | 释义 | 例句 | 例句翻译`。也支持极简写法：

```text
example | /ɪɡˈzæmpəl/ | n. 例子；榜样 | This is a good example. | 这是一个好例子。
example - n. 例子；榜样
```

单词和中文释义为必填，音标、例句、例句翻译可选。导入的单词会进入“我的词库”，同名单词会更新而不是重复添加。

页面里的“词库”页可以直接下载 JSON / CSV 模板。

## 文件结构

```text
wordlight/
├─ index.html            页面结构
├─ styles.css            样式
├─ app.js                学习、测试、导入、发音、本地存储等逻辑
├─ words.js              词库入口与去重合并
├─ words-cet4.js         原有的 CET-4 精选词条
├─ words-cet6.js         原有的 CET-6 精选词条
├─ words-kb-cet4.js      KyleBing CET-4 完整词库（去重后）
├─ words-kb-cet6.js      KyleBing CET-6 完整词库（去重后）
├─ THIRD_PARTY_NOTICES.md 第三方数据来源与 BSD-3-Clause 许可
└─ README.md
```

## 说明

- 内置词库来自 [KyleBing/english-vocabulary](https://github.com/KyleBing/english-vocabulary) 的 CET-4 / CET-6 数据，源文件存在重复词条；本页面已按单词去重并合并释义与例句。源数据没有例句时，例句和译文保持为空。
- 原有 314 个精选词条会优先覆盖同名数据，用于保留更简洁的释义和例句。
- 第三方数据使用 BSD-3-Clause 许可，完整许可见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 发音效果取决于浏览器和操作系统安装的英语语音包。若没有声音，请检查系统语音设置，或换用 Chrome / Edge。
- 学习记录只对当前浏览器和当前页面地址生效；清理浏览器站点数据会同时清空记录。
