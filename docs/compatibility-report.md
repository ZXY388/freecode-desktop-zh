# 兼容性与完整性检查报告

- 检查对象：Freecode 桌面版 `0.1.0-rc.2035`（Windows，Electron 44.x，资源未打包为 asar，可直接修改 `resources/app`）
- 检查日期：2026-12-25
- 结论：**界面汉化层与中文听写补丁互不冲突，可以同时安装；两项均已安装并通过语法与状态自检。**

## 1. 汉化层与听写补丁的边界

| 补丁 | 修改/新增的文件 | 具体位置 |
| --- | --- | --- |
| 界面汉化 | `dist/index.html`、`local.html`、`cloud.html`、`profile-menu.html`、`rail-overlay.html` | 在 `</head>` 前插入一行 `<script src="./zh-localize.js" defer></script>` |
| 界面汉化 | `dist/zh-localize.js`（新增） | 运行时 DOM 翻译层，含 1468 条词典 |
| 界面汉化 | `desktop/main.cjs` | 菜单 `label`、托盘菜单、若干 `dialog` 的 `message/detail/buttons` 文案 |
| 中文听写 | `desktop/dictation.cjs` | 模型常量块、worker 启动参数、录音上限（32 s → 30 s） |
| 中文听写 | `desktop/dictation-worker.mjs` | 读取模型路径与语言参数，传入 `{ language, task: 'transcribe' }` |
| 中文听写 | `desktop/main.cjs` | `locale: app.getLocale(),` → `locale: 'zh-CN',` |

两组补丁唯一交汇的文件是 `desktop/main.cjs`，但修改的是互不重叠的行（菜单/对话框文案 vs `locale` 字段），替换串互不包含。

## 2. 逐项检查结果

| 检查项 | 方法 | 结果 |
| --- | --- | --- |
| HTML 注入次数 | 统计 5 个页面中 `zh-localize.js` 出现次数 | 各 1 次 |
| 注入与构建一致 | 比较 `dist/zh-localize.js` 与仓库构建产物 | 完全一致 |
| 词典重复键 / 空译文 | 逐行扫描 JSON 原始键 + 值校验 | 0 / 0（1468 条） |
| 主进程中文化 | 检查中文菜单与对话框标记 | 4/4 命中 |
| 听写关键标记 | 模型文件名/revision、`dictationLanguage`、worker 参数、30 s 上限、worker `language` 选项、Apple Speech `locale` | 6/6 命中 |
| 模型缓存 | 检查 `%APPDATA%\freecode-desktop\dictation\` | 仅 `ff8f085a…-SenseVoiceSmall-Q4_K_M.gguf`，145,738,304 字节，与预期一致 |
| 语法检查 | `node --check`：`zh-localize.js`、`dictation.cjs`、`dictation-worker.mjs`、`main.cjs` | 全部通过（exit 0） |
| 听写补丁幂等性（已打补丁） | 再次运行 `patch-dictation.cjs` | 全部跳过，文件不变 |
| 听写补丁全新安装一致性 | 从原始备份副本重新打补丁并与已安装文件对比 | `dictation.cjs`、`dictation-worker.mjs` 内容一致；`main.cjs` 的 `locale` 行一致 |
| 听写补丁旧状态升级 | 从旧版 Whisper 方案状态运行 | 模型块、worker 参数、30 s 上限、worker 文件均被正确替换 |
| 安装脚本幂等性 | 重复运行 `install-zh.cjs` | 标签不重复、备份不被覆盖；`main.cjs` 已汉化条目报 MISSING 属预期 |

## 3. 覆盖率统计（粗提取）

对 `dist/assets` 中业务 JS 的字符串字面量做启发式提取（排除压缩库与导出类名）：

| 指标 | 数值 |
| --- | --- |
| 候选英文字符串 | 1707 条 |
| 已收录进词典 | 1296 条 |
| 未收录 | 411 条 |
| 其中：示例提示词文件（`PluginSettings-*.js`） | 约 238 条 |
| 其中：非提示词候选 | 约 173 条 |

非提示词候选中，绝大多数为以下类别，**刻意不翻译**：HTTP 头/协议字段（`Content-Type`、`Retry-After`、`Content-Security-Policy` 等）、图标名（`Sun`、`Moon`、`Bolt`、`Sparkles` 等）、产品/品牌名（Codex、Claude、Gemini、Muse Code、Google Chrome 等）、第三方插件与广告创意描述、React/运行时内部报错。少量长尾错误文案（出现 1 次）可在后续版本补充。

> 说明：以上为基于源码字符串的启发式统计，不等于真实界面上可见文案的精确数量。真实界面中运行时动态拼接的句子会保留英文。

## 4. 中文听写实测

使用应用自带的 `transcribe-cpp` 与真实 `SenseVoiceSmall Q4_K_M` 模型：

| 样本 | 时长 | 输出 | 耗时 |
| --- | --- | --- | --- |
| 1 | 7.32 s | 你好，请帮我检查一下这个项目的代码，然后修复登录页面的问题 | 加载 0.32 s，识别 1.35 s |
| 2 | 9.93 s | 请帮我优化数据库查询，把首页加载速度提升30%，然后更新一下项目的配置文件 | 加载 0.23 s，识别 0.32 s |

两句输出均为简体中文。此前用 Whisper small 时会出现繁体，因此改用 SenseVoiceSmall；其体积（约 139 MiB）也小于原版 Moonshine（198 MB）与 Whisper small（194 MB）。

## 5. 未覆盖的验证项

- 未对真实 Electron 窗口做逐页截图核对（脚本已通过语法、构建、状态与模型实测检查）。
- 未在真实麦克风场景下做主观听写评测。
- macOS 上仅修改了 Apple Speech 的 `locale` 代码路径，未在 macOS 实机验证；Windows/Linux 走 SenseVoice 路径。
- Freecode 后续版本若改动相关文件结构，补丁脚本可能报错退出，需要适配新版本后再安装。
