// 自检脚本：核对界面汉化层、主进程菜单与中文听写补丁的安装状态，并统计词典与覆盖率。
// 用法：node check-status.cjs [--list]
//   --list  额外输出“粗提取但未收录”的候选文案（按出现次数排序），便于补充词典。
const fs = require('fs');
const path = require('path');

const appDir = process.env.FREECODE_APP_DIR || path.join(process.env.LOCALAPPDATA || '', 'Programs', 'freecode', 'resources', 'app');
const distDir = path.join(appDir, 'dist');
const desktopDir = path.join(appDir, 'desktop');
const HTMLS = ['index.html', 'local.html', 'cloud.html', 'profile-menu.html', 'rail-overlay.html'];

function readIf(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } }

if (!fs.existsSync(appDir)) {
  console.error('未找到 Freecode 桌面版：' + appDir);
  console.error('请确认已安装，或用环境变量 FREECODE_APP_DIR 指定 resources/app 目录。');
  process.exit(1);
}

const pkg = JSON.parse(readIf(path.join(appDir, 'package.json')) || '{}');
console.log('== 应用 ==');
console.log('版本:', pkg.version || '(未知)', '| 目录:', appDir);

// ---------- 词典 ----------
const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'zh-dict.json'), 'utf8'));
const raw = fs.readFileSync(path.join(__dirname, 'zh-dict.json'), 'utf8');
const keys = [...raw.matchAll(/^\s*"((?:[^"\\]|\\.)+)":/gm)].map(m => m[1]);
const dup = [...new Set(keys.filter((k, i) => keys.indexOf(k) !== i))];
const empty = Object.entries(dict).filter(([, v]) => typeof v !== 'string' || !v.trim()).map(([k]) => k);
console.log('\n== 词典 ==');
console.log('词条:', Object.keys(dict).length, '| 重复键:', dup.length ? dup.join(' | ') : '无', '| 空译文:', empty.length ? empty.join(' | ') : '无');

// ---------- 界面汉化 ----------
console.log('\n== 界面汉化 ==');
let htmlOk = true;
for (const f of HTMLS) {
  const s = readIf(path.join(distDir, f));
  if (s === null) { console.log('  ' + f + ': 页面不存在'); continue; }
  const n = (s.match(/zh-localize\.js/g) || []).length;
  if (n !== 1) htmlOk = false;
  console.log('  ' + f + ': 注入标签 x' + n + (n === 1 ? '  OK' : '  <-- 异常'));
}
const built = readIf(path.join(__dirname, 'zh-localize.js'));
const installed = readIf(path.join(distDir, 'zh-localize.js'));
const scriptOk = !!installed && installed === built;
console.log('  dist/zh-localize.js:', installed ? (scriptOk ? '与仓库构建一致  OK' : '存在但与仓库构建不一致（请重新运行 node zh-build.cjs 后再安装）') : '未安装');

const main = readIf(path.join(desktopDir, 'main.cjs')) || '';
const menuZh = ["label: '打开 Freecode'", "label: '视图'", "label: '检查更新…'", "buttons: ['取消', '归档对话']"].filter(s => main.includes(s)).length;
console.log('  main.cjs 中文菜单标记: ' + menuZh + '/4' + (menuZh === 4 ? '  OK' : '  (未安装或版本不同)'));

// ---------- 中文听写 ----------
console.log('\n== 中文听写 ==');
const d = readIf(path.join(desktopDir, 'dictation.cjs')) || '';
const w = readIf(path.join(desktopDir, 'dictation-worker.mjs')) || '';
const dictChecks = [
  ['SenseVoice 模型常量', d.includes("filename: 'SenseVoiceSmall-Q4_K_M.gguf'") && d.includes("revision: 'ff8f085a8fa2e5ccae0e849ef19ebc6dc18e608b'")],
  ['固定识别语言 zh', d.includes("const dictationLanguage = 'zh'")],
  ['worker 传入语言参数', d.includes('[filename, dictationLanguage]')],
  ['录音上限 30 秒', d.includes('audio.length > 30 * 16_000')],
  ['worker 使用 language 选项', w.includes("{ language, task: 'transcribe' }")],
  ['Apple Speech locale = zh-CN (macOS)', main.includes("locale: 'zh-CN',")],
];
let dictOk = true;
for (const [name, ok] of dictChecks) { console.log('  ' + (ok ? 'OK   ' : '未安装 ') + name); if (!ok) dictOk = false; }

const modelDir = path.join(process.env.APPDATA || '', 'freecode-desktop', 'dictation');
const modelFile = path.join(modelDir, 'ff8f085a8fa2e5ccae0e849ef19ebc6dc18e608b-SenseVoiceSmall-Q4_K_M.gguf');
if (fs.existsSync(modelFile)) {
  const size = fs.statSync(modelFile).size;
  console.log('  模型缓存: 已存在 ' + size + ' 字节' + (size === 145738304 ? '  OK' : '  <-- 大小与预期 145738304 不一致，建议删除后让应用重新下载'));
} else {
  console.log('  模型缓存: 尚未下载（首次使用听写时会自动从 Hugging Face 下载，约 139 MiB）');
}

// ---------- 覆盖率（可选） ----------
const args = process.argv.slice(2);
const assets = path.join(distDir, 'assets');
const list = args.includes('--list');
if (fs.existsSync(assets)) {
  const skip = /pdf\.worker|pdf\.min|xterm|Lexical|syntax|with-selector|index\.esm|gemini|TrafficPlot|webp|WorkspacePdfPreview|react|vendor/;
  const files = fs.readdirSync(assets).filter(f => f.endsWith('.js') && !skip.test(f));
  const promptMarkers = ['Build a starter obby course', 'Write a typed GDScript state machine', 'Design tables for teams', 'Summarize the open pull requests'];
  const promptFiles = new Set(files.filter(f => { const s = readIf(path.join(assets, f)) || ''; return promptMarkers.some(m => s.includes(m)); }));
  const re = /(?:"((?:[^"\\]|\\.){2,140})"|'((?:[^'\\]|\\.){2,140})'|\x60((?:[^\x60\\$]|\\.){2,140})\x60)/g;
  const cand = new Map();
  for (const f of files) {
    const s = readIf(path.join(assets, f)) || '';
    let m;
    while ((m = re.exec(s))) {
      const t = (m[1] || m[2] || m[3] || '').replace(/\\n/g, ' ').replace(/\\'/g, "'").trim();
      if (!/^[A-Z][a-z]+(?:[ ,'’.:!?()\/&%\-]+[A-Za-z0-9'’.:!?()\/&%\-]*){0,30}$/.test(t)) continue;
      if (/^(https?:|www\.|[A-Za-z]+\.[a-z]{2,}|[A-Z][a-z]+[A-Z])/.test(t)) continue;
      if (/\b(function|return|const|let|var|import|export|class|div|span|button|true|false|null|undefined|px|rem)\b/.test(t)) continue;
      if (/[{};=<>]/.test(t)) continue;
      cand.set(t, (cand.get(t) || 0) + 1);
    }
  }
  const covered = [], missing = [], missingUi = [];
  for (const [t, c] of cand) {
    if (Object.prototype.hasOwnProperty.call(dict, t)) covered.push(t);
    else {
      missing.push([t, c]);
      let inPrompt = false;
      for (const pf of promptFiles) if ((readIf(path.join(assets, pf)) || '').includes(t)) { inPrompt = true; break; }
      if (!inPrompt) missingUi.push([t, c]);
    }
  }
  console.log('\n== 覆盖率（粗提取：打包 JS 中的英文字符串字面量） ==');
  console.log('候选 ' + cand.size + ' 条 | 已收录 ' + covered.length + ' 条 | 未收录 ' + missing.length + ' 条（其中示例提示词文件 ' + promptFiles.size + ' 个，非提示词候选 ' + missingUi.length + ' 条）');
  if (list) {
    missingUi.sort((a, b) => b[1] - a[1] || a[0].length - b[0].length);
    console.log('--- 未收录的非提示词候选（按出现次数） ---');
    for (const [t, c] of missingUi) console.log(c + '\t' + t);
  }
} else {
  console.log('\n== 覆盖率 ==\n未找到 ' + assets + '，跳过覆盖率统计。');
}

// ---------- 总结 ----------
const allOk = htmlOk && scriptOk && menuZh === 4 && dictOk && dup.length === 0 && empty.length === 0;
console.log('\n' + (allOk ? '全部检查通过：界面汉化与中文听写均已就绪。完全退出并重启 Freecode 后生效。' : '存在未安装或异常项，见上方标记。'));
process.exit(allOk ? 0 : 2);
