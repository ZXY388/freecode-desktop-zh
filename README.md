<div align="center">

# Freecode 桌面版 · 简体中文汉化与中文听写

**不改应用逻辑的运行时界面翻译层 + SenseVoiceSmall 中文语音听写**

[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
![Freecode Desktop](https://img.shields.io/badge/Freecode%20Desktop-0.1.0--rc.2035-6c5ce7?style=flat-square)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-lightgrey?style=flat-square)
![Dictionary](https://img.shields.io/badge/%E8%AF%8D%E5%85%B8-1468%20%E6%9D%A1-00b894?style=flat-square)
![Model](https://img.shields.io/badge/SenseVoiceSmall-Q4__K__M%20%C2%B7%20139%20MiB-0984e3?style=flat-square)

</div>

> 非官方社区方案，与 Freecode 官方无关。当前适配 **Freecode 桌面版 0.1.0-rc.2035**（Windows 实测；脚本对应用目录结构做容错检查，找不到补丁位置时会报错退出，不会改坏文件）。

---

## 这是什么

一套针对 Freecode 桌面版的两合一本地化方案，包含两个互相独立、可单独使用的补丁：

| 补丁 | 解决的问题 | 做法 |
| --- | --- | --- |
| **界面汉化** | 界面、菜单、设置、按钮、错误提示为英文 | 运行时 DOM 翻译层 `zh-localize.js`，不修改打包的 JS；主进程菜单与对话框文案直接汉化 |
| **中文听写** | Windows/Linux 原版听写用仅支持英文的 Moonshine，中文识别差 | 换成 **SenseVoiceSmall Q4_K_M**（约 139 MiB），固定 `language: 'zh'`，输出简体中文 |

## 效果一览

- **1468 条**界面词典，覆盖按钮、菜单、设置项、状态提示、错误与对话框文案。
- 对打包 JS 做粗提取（1707 条英文字符串候选）后，已收录 **1296 条**；其余未收录的约 170 条非提示词候选主要是 HTTP 头、图标名、产品/品牌名和第三方插件描述（示例提示词文件不计入）。
- 中文听写实测（应用自带 transcribe-cpp + 真实模型）：
  - 7.32 秒中文语音 → “你好，请帮我检查一下这个项目的代码，然后修复登录页面的问题”（加载 0.32 s，识别 1.35 s）
  - 9.93 秒中文语音 → “请帮我优化数据库查询，把首页加载速度提升30%，然后更新一下项目的配置文件”（加载 0.23 s，识别 0.32 s）
  - 两句输出均为**简体**中文。
- 详细冲突检查与统计见 [docs/compatibility-report.md](docs/compatibility-report.md)。

## 工作原理

```mermaid
flowchart LR
  A["启动 Freecode"] --> B["5 个 HTML 页面<br/>index / local / cloud / profile-menu / rail-overlay"]
  B --> C["加载 zh-localize.js"]
  C --> D{"文案位于界面元素内<br/>且不在用户内容区？"}
  D -- "是" --> E["精确匹配词典<br/>替换文本 / placeholder / aria-label / title"]
  D -- "否" --> F["保持原文<br/>代码 · 对话 · 文件 · 终端 · Markdown"]
  E --> G["MutationObserver<br/>持续翻译后续新增内容"]
```

```mermaid
flowchart LR
  M["麦克风录音（≤ 30 秒）"] --> W["dictation-worker.mjs"]
  W --> S["SenseVoiceSmall Q4_K_M<br/>language: zh · task: transcribe"]
  S --> T["简体中文文本 → 写回输入框"]
```

- **只翻译“外壳”**：文本节点必须在 `button`、`[role=…]`、`label`、`legend`、`summary`、标题、`th`、`caption`、`nav`、`header`、`footer`、`option`、`a[href]` 等界面元素内；`pre`、`code`、`textarea`、`input`、`contenteditable`、`[role=textbox]`、`.monaco-editor`、`.cm-editor`、`.xterm`、Markdown/Prose 区域一律跳过（输入框仅翻译 `placeholder` 提示）。
- **不改应用逻辑**：词典是精确字符串匹配，不碰打包 JS；广告/赞助标注保持清晰（如“广告”“赞助”“赞助推荐”）。

## 快速开始

**环境要求**：已安装 Freecode 桌面版；Node.js 18+（仅用于运行脚本，无任何 npm 依赖）。Windows 默认目录为 `%LOCALAPPDATA%\Programs\freecode\resources\app`，其他位置可用环境变量 `FREECODE_APP_DIR` 指定。

```bash
# 1. 获取本仓库（git clone 或 Code → Download ZIP 后解压）
# 2. 进入目录后执行：
node zh-build.cjs          # 可选：仓库已附带构建好的 zh-localize.js，修改词典后才需要
node install-zh.cjs        # 安装界面汉化（首次会把原始文件备份到 backup-freecode/）
node patch-dictation.cjs   # 安装中文听写补丁（SenseVoiceSmall Q4_K_M）
node check-status.cjs      # 自检：确认两项补丁都已就绪
```

然后**完全退出 Freecode**（托盘图标右键 → 退出，或在任务管理器结束所有 `freecode.exe`）并重新打开。已经打开的窗口不会热更新。

也可以用 npm 脚本：`npm run build`、`npm run apply`、`npm run dictation`、`npm run check`、`npm run restore`（均不联网、不安装依赖）。

> 两个补丁**互不依赖**：只想汉化界面就只跑 `install-zh.cjs`；只想换中文听写就只跑 `patch-dictation.cjs`。

## 中文听写细节

| 项目 | 数值 |
| --- | --- |
| 模型 | SenseVoiceSmall Q4_K_M（GGUF，由 `transcribe-cpp` 加载） |
| 大小 | 145,738,304 字节（约 139 MiB），比原版 Moonshine（198 MB）更小 |
| 来源 | Hugging Face `handy-computer/SenseVoiceSmall-gguf` |
| revision | `ff8f085a8fa2e5ccae0e849ef19ebc6dc18e608b` |
| SHA-256 | `9d775303e6b4e793d049ef226214c400b2b1746c734ed017146a1a085b13d02b` |
| 识别语言 | 固定 `zh`（`{ language: 'zh', task: 'transcribe' }`），输出简体中文 |
| 录音上限 | 30 秒（SenseVoice 单次上限；原版为 32 秒） |
| 模型缓存位置 | `%APPDATA%\freecode-desktop\dictation\ff8f085a…-SenseVoiceSmall-Q4_K_M.gguf` |

补丁具体改了三个文件（均保持幂等，重复运行只会跳过）：

- `desktop/dictation.cjs`：模型常量与下载地址 → SenseVoiceSmall Q4_K_M；新增 `const dictationLanguage = 'zh'`；worker 启动参数由 `[filename]` 改为 `[filename, dictationLanguage]`；录音上限 `32 * 16_000` → `30 * 16_000`。为最小化改动，变量名 `moonshine` / `moonshineUrl` 保留不变。
- `desktop/dictation-worker.mjs`：从参数读取模型路径与语言，调用 `model.transcribe(pcm, { language, task: 'transcribe' })`。
- `desktop/main.cjs`：macOS Apple Speech 路径的 `locale` 由 `app.getLocale()` 固定为 `'zh-CN'`（原版 Windows/Linux 不走 Apple Speech；macOS 上若系统 Apple Speech 可用，听写仍由系统完成，只是语言固定为中文）。

首次使用听写且缓存中没有模型时，Freecode 会自动从 Hugging Face 下载并校验大小与 SHA-256；本仓库的脚本本身**不发起任何网络请求**。

**已知限制**：固定 `zh` 后，纯英文长句会被按中文音译式转写；未在真实麦克风场景下做主观评测。想恢复系统/其他语言识别，可改 `dictation.cjs` 中的 `dictationLanguage`。

## 兼容性与冲突检查

结论：**汉化包与语音补丁没有冲突，可以同时安装。**

| 检查项 | 结果 |
| --- | --- |
| 5 个 HTML 页面中 `zh-localize.js` 注入次数 | 各 1 次，无重复注入（安装脚本会先移除旧标签再插入） |
| 词典重复键 / 空译文 | 0 / 0（共 1468 条） |
| 两组补丁修改的文件 | 汉化：5 个 HTML、`dist/zh-localize.js`、`main.cjs` 菜单与对话框行；听写：`dictation.cjs`、`dictation-worker.mjs`、`main.cjs` 的 `locale` 行——互不覆盖 |
| 同时安装后语法检查 | `zh-localize.js`、`dictation.cjs`、`dictation-worker.mjs`、`main.cjs` 全部通过 `node --check` |
| 听写补丁幂等性 | 对已打补丁的文件重复运行 → 全部跳过；从原始备份全新打补丁 → 产出与已安装文件一致（换行风格按原文件保留） |
| 安装脚本幂等性 | 重复运行不会重复注入标签；`main.cjs` 已汉化的条目显示 MISSING 属预期 |

## 覆盖范围与已知限制

**会翻译**：界面按钮、菜单、标签页、设置项、状态提示、通知、错误与确认对话框、输入框占位符（`placeholder`）、`aria-label`、`title` 提示，以及主进程标题栏菜单、托盘菜单和部分系统对话框。

**不会翻译**（刻意保留原文）：

- 用户内容区：对话正文、代码块、文件内容、终端输出、Markdown/Prose、网页预览、输入框已输入内容。
- 示例提示词、产品名与模型商名（Codex、Claude、Gemini、Qwen、Antigravity、Muse…）、字体名（Paper Mono、Public Sans、Inter、Roboto…）、HTTP 头与协议字段、图标名、第三方插件/广告创意描述。
- 运行时动态拼接的长句、以及少数罕见底层报错（React / 运行时内部信息）。

想继续补充：把文案加进 `zh-dict.json`（键为英文原文，值为中文），然后 `node zh-build.cjs && node install-zh.cjs`，重启 Freecode。运行 `node check-status.cjs --list` 可列出尚未收录的候选。

## 常见问题

**Q：汉化或听写没生效？**
完全退出并重启 Freecode（包括托盘常驻进程）。只关窗口不够。

**Q：Freecode 自动更新后怎么办？**
更新会覆盖 `resources/app` 下的文件，重新运行 `node install-zh.cjs` 和 `node patch-dictation.cjs` 即可；如果新版本改了相关代码，脚本会明确报错退出而不是硬改。若更新前安装过旧版补丁且希望重新备份新版本原始文件，可在**更新后、重新打补丁前**删除 `backup-freecode/` 目录。

**Q：默认安装目录不是 `%LOCALAPPDATA%\Programs\freecode`？**
设置环境变量 `FREECODE_APP_DIR` 指向实际的 `resources\app` 目录后再运行脚本（PowerShell：`$env:FREECODE_APP_DIR='…'`）。

**Q：可以把听写换成别的语言吗？**
可以，编辑 `desktop/dictation.cjs` 里的 `const dictationLanguage = 'zh'`（SenseVoice 支持 zh / yue / en / ja / ko 等）。注意再次运行补丁脚本会改回 `zh`。

**Q：想实测模型效果？**
`node test-transcribe.mjs <模型.gguf> <16kHz 单声道.wav> zh`，调用 Freecode 自带的 `transcribe-cpp`。示例音频请自备，仓库不包含任何录音样本。

## 恢复原状 / 卸载

```bash
node restore-zh.cjs
```

会把 `backup-freecode/` 中备份的原始文件（5 个 HTML 与 `desktop/main.cjs`、`desktop/dictation.cjs`、`desktop/dictation-worker.mjs`）还原到应用目录，并删除 `dist/zh-localize.js`；**界面汉化与听写补丁会一起还原**。然后重启 Freecode。模型缓存文件位于 `%APPDATA%\freecode-desktop\dictation\`，不使用时可直接删除该目录下的 `.gguf` 文件。

## 仓库结构

```text
freecode-desktop-zh/
├─ zh-localize.js            # 构建产物：运行时翻译层（已随仓库提供）
├─ zh-localize.template.js   # 翻译层模板（占位符 __DICT__）
├─ zh-dict.json              # 词典：1468 条英文 → 中文
├─ zh-build.cjs              # 模板 + 词典 → zh-localize.js
├─ install-zh.cjs            # 安装界面汉化（备份原始文件、注入 5 个页面、汉化主进程菜单）
├─ patch-dictation.cjs       # 安装中文听写补丁（SenseVoiceSmall Q4_K_M）
├─ restore-zh.cjs            # 从 backup-freecode/ 还原原始文件
├─ check-status.cjs          # 自检 + 覆盖率统计（--list 列出未收录候选）
├─ test-transcribe.mjs       # 用 WAV 实测听写模型
├─ package.json / LICENSE / .gitignore
└─ docs/compatibility-report.md
```

运行安装脚本后，原始文件备份会生成在本地的 `backup-freecode/` 目录中（已被 `.gitignore` 忽略，不会进入仓库）。

## 隐私说明

- 本仓库**不包含**任何账号信息、API 密钥、令牌、Cookie、个人路径、本机用户名、录音文件或 Freecode 应用原始文件；`backup-freecode/`（含应用原文件）只存在于你自己的电脑上，且不会随仓库提交。
- 所有脚本都只在本机读写 Freecode 安装目录下的文件；除 Freecode 自身下载模型外，不会发起网络请求，也不会上传任何数据。
- 词典内容仅为界面文案的英文原文与中文译文的对照表。

## 免责声明

本项目为非官方社区作品，与 Freecode 官方无任何关联。界面文案与译文的对照表整理自应用界面，仅供学习与个人使用；应用更新后补丁可能失效，请以 `check-status.cjs` / 补丁脚本的报错提示为准。

## License

[MIT](LICENSE)
