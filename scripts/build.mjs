// 配布用の単一 HTML を再現する。実行時にもビルド時にも外部接続は不要。
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';

const root = new URL('../', import.meta.url);
const read = (name) => readFileSync(new URL(name, root), 'utf8').replace(/\r\n/g, '\n');
const parts = ['graphics', 'model', 'sample', 'storage', 'views', 'forms', 'staff', 'settings', 'app'];
const src = parts.map((key) => read('src/' + key + '.js').trimEnd()).join('\n\n');
const script = `\n"use strict";\n(() => {\n${src}\n})();\n`;
new Script(script);
if (/<\/script/i.test(script)) throw Error('スクリプト中に終了タグがあります。');
const hash = createHash('sha256').update(script).digest('base64');
const result = read('src/template.html')
  .replace('__HASH__', hash)
  .replace('__CSS__', () => read('src/style.css').trim())
  .replace('\n__APP__\n', () => script);
if (process.argv.includes('--check')) {
  if (read('index.html') !== result) throw Error('npm run build で index.html を更新してください。');
} else {
  writeFileSync(new URL('index.html', root), result);
}
