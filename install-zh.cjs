const fs = require('fs');
const path = require('path');

const appDir = process.env.FREECODE_APP_DIR || path.join(process.env.LOCALAPPDATA || '', 'Programs', 'freecode', 'resources', 'app');
const distDir = path.join(appDir, 'dist');
const desktopDir = path.join(appDir, 'desktop');
const backupDir = path.join(__dirname, 'backup-freecode');
const htmls = ['index.html', 'local.html', 'cloud.html', 'profile-menu.html', 'rail-overlay.html'];
const SCRIPT_TAG = '<script src="./zh-localize.js" defer></script>';
const scriptSrc = path.join(__dirname, 'zh-localize.js');
const scriptDst = path.join(distDir, 'zh-localize.js');

const versionFile = path.join(backupDir, 'version.txt');
const currentVersion = JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8')).version || 'unknown';
const backedUpVersion = fs.existsSync(versionFile) ? fs.readFileSync(versionFile, 'utf8').trim() : '';
const refreshBackup = backedUpVersion !== currentVersion;

function backup(file) {
  const rel = path.relative(appDir, file);
  const dst = path.join(backupDir, rel);
  if (fs.existsSync(dst) && !refreshBackup) return 'kept existing';
  // 只有当前文件尚未被本补丁修改过时，才用它刷新备份（以 zh-localize.js 是否已存在为判断）
  if (fs.existsSync(path.join(distDir, 'zh-localize.js')) && fs.existsSync(dst)) return 'kept existing (already patched)';
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(file, dst);
  return 'created';
}

fs.mkdirSync(backupDir, { recursive: true });
if (!fs.existsSync(appDir)) { console.error('Freecode not found at ' + appDir); process.exit(1); }
if (!fs.existsSync(scriptSrc)) { console.error('zh-localize.js missing'); process.exit(1); }
if (refreshBackup) fs.writeFileSync(versionFile, currentVersion, 'utf8');
console.log('app version', currentVersion, '| backup version', backedUpVersion || '(none)');
fs.copyFileSync(scriptSrc, scriptDst);
console.log('copied zh-localize.js ->', scriptDst);

for (const name of htmls) {
  const file = path.join(distDir, name);
  if (!fs.existsSync(file)) { console.log('skip (missing)', name); continue; }
  console.log('backup', name, backup(file));
  let html = fs.readFileSync(file, 'utf8');
  html = html.split('\n').filter(line => !line.includes('zh-localize.js')).join('\n');
  if (!html.includes('</head>')) { console.log('no </head> in', name); continue; }
  html = html.replace('</head>', '    ' + SCRIPT_TAG + '\n  </head>');
  fs.writeFileSync(file, html, 'utf8');
  console.log('patched', name);
}

const mainFile = path.join(desktopDir, 'main.cjs');
console.log('backup main.cjs', backup(mainFile));
let src = fs.readFileSync(mainFile, 'utf8');
const edits = [
  ["label: 'Open Freecode'", "label: '打开 Freecode'"],
  ["label: 'Quit Freecode'", "label: '退出 Freecode'"],
  ["label: 'Keep running when the window closes'", "label: '关闭窗口后保持运行'"],
  ["label: 'Check for Updates…'", "label: '检查更新…'"],
  ["label: 'View'", "label: '视图'"],
  ["label: 'Actual Size'", "label: '实际大小'"],
  ["label: 'Zoom In'", "label: '放大'"],
  ["label: 'Zoom Out'", "label: '缩小'"],
  ["label: 'Undo'", "label: '撤销'"],
  ["label: 'Redo'", "label: '重做'"],
  ["label: 'Cut'", "label: '剪切'"],
  ["label: 'Copy'", "label: '复制'"],
  ["label: 'Paste'", "label: '粘贴'"],
  ["label: 'Delete'", "label: '删除'"],
  ["label: 'Select All'", "label: '全选'"],
  ["label: 'Reload'", "label: '重新加载'"],
  ["label: 'Force Reload'", "label: '强制重新加载'"],
  ["label: 'Toggle Developer Tools'", "label: '切换开发者工具'"],
  ["{ role: 'togglefullscreen' }", "{ role: 'togglefullscreen', label: '切换全屏' }"],
  ["{ ...editMenu, label: 'Edit' }", "{ ...editMenu, label: '编辑' }"],
  ["label: 'Quit freecode'", "label: '退出 freecode'"],
  ["process.platform === 'win32' ? 'Exit' : 'Quit'", "process.platform === 'win32' ? '退出' : '退出'"],
  ["buttons: ['Download update', 'Close']", "buttons: ['下载更新', '关闭']"],
  ["buttons: ['Cancel', 'Archive chat']", "buttons: ['取消', '归档对话']"],
  ["buttons: ['Local project', 'Cloud project', 'Cancel']", "buttons: ['本地项目', '云端项目', '取消']"],
  ["movedTo ? 'Allow Folder' : 'Reconnect Folder'", "movedTo ? '允许访问文件夹' : '重新连接文件夹'"],
  ["message: 'Could not open this template'", "message: '无法打开此模板'"],
  ["message: 'Could not change the background setting.'", "message: '无法更改背景设置。'"],
  ["'Could not check for updates. Try again in a moment.'", "'无法检查更新，请稍后重试。'"],
  ["detail: 'Choose where to create your project.'", "detail: '选择创建项目的位置。'"]
];
let applied = 0, missing = [];
for (const [oldS, newS] of edits) {
  if (!src.includes(oldS)) { missing.push(oldS); continue; }
  const count = src.split(oldS).length - 1;
  src = src.split(oldS).join(newS);
  applied++;
  console.log('  main.cjs:', oldS, 'x' + count);
}
fs.writeFileSync(mainFile, src, 'utf8');
console.log('main.cjs edits applied:', applied, missing.length ? ('MISSING: ' + missing.join(' | ')) : '(all found)');
console.log('DONE');
