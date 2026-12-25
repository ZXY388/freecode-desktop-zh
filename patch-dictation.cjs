// 语音听写中文补丁（Windows / Linux）：
// 把原版仅支持英文的 Moonshine 流式模型替换为 SenseVoiceSmall Q4_K_M（约 139 MiB），
// 识别语言固定为中文（zh），输出简体中文；macOS 的 Apple Speech 路径固定为 zh-CN。
// 特点：可重复运行（已打过的文件会被识别并跳过），也兼容从旧版 Whisper 补丁状态升级。
// 用法：node patch-dictation.cjs            （默认使用 %LOCALAPPDATA%\Programs\freecode\resources\app）
//       set FREECODE_APP_DIR=<应用目录> 后运行可指定其他安装位置。
const fs = require('fs');
const path = require('path');

const appDir = process.env.FREECODE_APP_DIR || path.join(process.env.LOCALAPPDATA || '', 'Programs', 'freecode', 'resources', 'app');
const desktop = path.join(appDir, 'desktop');
const backup = path.join(__dirname, 'backup-freecode', 'desktop');

if (!fs.existsSync(path.join(desktop, 'dictation.cjs'))) {
  console.error('Freecode desktop files not found at ' + desktop + '（可用环境变量 FREECODE_APP_DIR 指定应用目录）');
  process.exit(1);
}

// ---------- 备份原始文件（只备份一次，不覆盖已有备份） ----------
fs.mkdirSync(backup, { recursive: true });
for (const f of ['dictation.cjs', 'dictation-worker.mjs', 'main.cjs']) {
  const dst = path.join(backup, f);
  if (!fs.existsSync(dst)) { fs.copyFileSync(path.join(desktop, f), dst); console.log('backed up', f); }
  else console.log('backup exists, kept', f);
}

// ---------- 1. dictation.cjs ----------
const dictationFile = path.join(desktop, 'dictation.cjs');
let d = fs.readFileSync(dictationFile, 'utf8');
const dictationEol = d.includes('\r\n') ? '\r\n' : '\n';
let changed = false;

const SENSEVOICE_BLOCK = `// 中文优化：原版在 Windows/Linux 上使用仅支持英文的 Moonshine 模型。
// 这里改用轻量的中文模型 SenseVoiceSmall（Q4_K_M，约 146 MB），识别语言固定为中文（zh），输出简体中文。
const moonshine = {
  filename: 'SenseVoiceSmall-Q4_K_M.gguf',
  revision: 'ff8f085a8fa2e5ccae0e849ef19ebc6dc18e608b',
  size: 145738304,
  sha256: '9d775303e6b4e793d049ef226214c400b2b1746c734ed017146a1a085b13d02b',
}

const dictationLanguage = 'zh'

const moonshineUrl = \`https://huggingface.co/handy-computer/SenseVoiceSmall-gguf/resolve/\${moonshine.revision}/\${moonshine.filename}\``;

const modelBlockRe = /const moonshine = \{[\s\S]*?const moonshineUrl = `[^\n]*`/;
const alreadySenseVoice = d.includes("filename: 'SenseVoiceSmall-Q4_K_M.gguf'") && d.includes("revision: 'ff8f085a8fa2e5ccae0e849ef19ebc6dc18e608b'") && d.includes("const dictationLanguage = 'zh'") && d.includes('handy-computer/SenseVoiceSmall-gguf');
if (alreadySenseVoice) {
  console.log('dictation.cjs: 已是 SenseVoice 配置，跳过模型块');
} else if (modelBlockRe.test(d)) {
  d = d.replace(modelBlockRe, SENSEVOICE_BLOCK);
  changed = true;
  console.log('dictation.cjs: 模型块 -> SenseVoiceSmall Q4_K_M（固定语言 zh）');
} else {
  console.error('dictation.cjs: 未找到可识别的模型配置块，无法打补丁（应用版本可能已变化）');
  process.exit(1);
}

const oldFork = "utilityProcess.fork(join(__dirname, 'dictation-worker.mjs'), [filename])";
const newFork = "utilityProcess.fork(join(__dirname, 'dictation-worker.mjs'), [filename, dictationLanguage])";
if (d.includes(newFork)) {
  console.log('dictation.cjs: worker 已传语言参数，跳过');
} else if (d.includes(oldFork)) {
  d = d.replace(oldFork, newFork);
  changed = true;
  console.log('dictation.cjs: worker 启动参数 -> [filename, dictationLanguage]');
} else {
  console.error('dictation.cjs: 未找到 worker 启动行，无法打补丁');
  process.exit(1);
}

const oldCap = 'audio.length > 32 * 16_000';
const newCap = 'audio.length > 30 * 16_000';
if (d.includes(newCap)) {
  console.log('dictation.cjs: 录音上限已是 30 秒，跳过');
} else if (d.includes(oldCap)) {
  d = d.replace(oldCap, newCap);
  changed = true;
  console.log('dictation.cjs: 录音上限 32 秒 -> 30 秒（SenseVoice 单次上限）');
} else {
  console.error('dictation.cjs: 未找到录音时长上限（32 * 16_000），无法打补丁');
  process.exit(1);
}

if (changed) {
  // 保持原文件换行风格（Windows 原版为 CRLF）
  d = d.replace(/\r\n/g, '\n').replace(/\n/g, dictationEol);
  fs.writeFileSync(dictationFile, d, 'utf8');
}
console.log('dictation.cjs:', changed ? '已更新' : '无需改动');

// ---------- 2. dictation-worker.mjs ----------
const WORKER = `import { TranscribeModel } from 'transcribe-cpp'

process.parentPort.once('message', async ({ data }) => {
  try {
    // 参数：模型文件、识别语言（中文优化：SenseVoiceSmall，固定 zh，输出简体中文）
    const filename = process.argv.at(-2)
    const language = process.argv.at(-1)
    const model = await TranscribeModel.load(filename)

    try {
      const options = language ? { language, task: 'transcribe' } : undefined
      const result = await model.transcribe(data, options)
      process.parentPort.postMessage({ ok: true, text: result.text })
    } finally {
      model.dispose()
    }
  } catch (error) {
    process.parentPort.postMessage({ ok: false, error: error.message })
  }
})
`;
const workerFile = path.join(desktop, 'dictation-worker.mjs');
const oldWorker = fs.readFileSync(workerFile, 'utf8');
const workerEol = oldWorker.includes('\r\n') ? '\r\n' : '\n';
const newWorker = WORKER.replace(/\n/g, workerEol);
if (oldWorker.replace(/\r\n/g, '\n') === WORKER) console.log('dictation-worker.mjs: 已是中文版，跳过');
else { fs.writeFileSync(workerFile, newWorker, 'utf8'); console.log('dictation-worker.mjs: 已更新（传入 language 选项）'); }

// ---------- 3. main.cjs：macOS Apple Speech 的 locale 固定为 zh-CN ----------
const mainFile = path.join(desktop, 'main.cjs');
let m = fs.readFileSync(mainFile, 'utf8');
if (m.includes("locale: 'zh-CN',")) {
  console.log('main.cjs: locale 已是 zh-CN，跳过');
} else if (m.includes('locale: app.getLocale(),')) {
  m = m.replace('locale: app.getLocale(),', "locale: 'zh-CN', // 中文优化：Apple Speech 听写固定使用中文");
  fs.writeFileSync(mainFile, m, 'utf8');
  console.log('main.cjs: locale -> zh-CN');
} else {
  console.log('main.cjs: 未找到 locale: app.getLocale()（应用版本可能已变化），Apple Speech 语言保持系统默认');
}

// ---------- 结果自检 ----------
const finalD = fs.readFileSync(dictationFile, 'utf8');
const checks = {
  'SenseVoice 模型常量': finalD.includes("filename: 'SenseVoiceSmall-Q4_K_M.gguf'"),
  '固定语言 zh': finalD.includes("const dictationLanguage = 'zh'"),
  'worker 传语言': finalD.includes('[filename, dictationLanguage]'),
  '30 秒上限': finalD.includes('audio.length > 30 * 16_000'),
};
let ok = true;
for (const [k, v] of Object.entries(checks)) { console.log((v ? '  OK  ' : ' FAIL ') + k); if (!v) ok = false; }
if (!ok) { console.error('补丁自检失败'); process.exit(1); }
console.log('PATCH DONE');
