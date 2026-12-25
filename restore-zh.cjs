const fs = require('fs');
const path = require('path');
const appDir = process.env.FREECODE_APP_DIR || path.join(process.env.LOCALAPPDATA || '', 'Programs', 'freecode', 'resources', 'app');
const backupDir = path.join(__dirname, 'backup-freecode');
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const from = path.join(dir, e.name);
    const rel = path.relative(backupDir, from);
    if (rel === 'version.txt') continue; // 仅用于记录备份时的应用版本，不恢复到应用目录
    const to = path.join(appDir, rel);
    if (e.isDirectory()) walk(from);
    else { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); console.log('restored', rel); }
  }
}
if (!fs.existsSync(backupDir)) { console.error('no backup found'); process.exit(1); }
walk(backupDir);
const extra = path.join(appDir, 'dist', 'zh-localize.js');
if (fs.existsSync(extra)) { fs.unlinkSync(extra); console.log('removed zh-localize.js'); }
console.log('restore DONE');
