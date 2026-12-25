const fs=require('fs'),path=require('path');
const dir=__dirname;
const tpl=fs.readFileSync(path.join(dir,'zh-localize.template.js'),'utf8');
const dict=JSON.parse(fs.readFileSync(path.join(dir,'zh-dict.json'),'utf8'));
const out=tpl.replace('__DICT__', JSON.stringify(dict,null,1));
fs.writeFileSync(path.join(dir,'zh-localize.js'), out, 'utf8');
console.log('built zh-localize.js', out.length, 'bytes,', Object.keys(dict).length, 'entries');
