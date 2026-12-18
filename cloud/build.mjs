import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
const base = 'src/main/resources/static/',
  out = 'dist/team/',
  ui = 'cloud/ui/';
const read = (path) => readFileSync(path, 'utf8');
mkdirSync(out, { recursive: true });
const html = read(base + 'index.html')
  .replace('<main id="main"></main>', '<main id="main"></main><div id="teamRoot"></div>')
  .replace('<script src="/orbit.js">', '<script src="/team.js"></script><script src="/orbit.js">');
writeFileSync(out + 'index.html', html);
writeFileSync(out + 'orbit.css', read(base + 'orbit.css') + '\n' + read(ui + 'additions.css'));
for (const name of ['library.css', 'tool-covers.js']) copyFileSync(base + name, out + name);
for (const name of ['library.js', 'orbit.js']) copyFileSync(ui + name, out + name);
buildSync({
  entryPoints: [ui + 'team.jsx'],
  outfile: out + 'team.js',
  bundle: true,
  jsx: 'automatic',
  loader: { '.css': 'text' },
  target: 'es2021',
  minify: true,
  legalComments: 'inline',
  define: { 'process.env.NODE_ENV': '"production"' },
});
for (const path of ['team.js', 'orbit.js', 'library.js']) {
  const content = read(out + path);
  if (
    [
      '模拟扫码',
      '切换演示账号',
      '返回管理员演示',
      '模拟接收事件',
      '星河智造',
      '体验此账号',
      'localApi(',
    ].some((text) => content.includes(text))
  )
    throw Error('Demo code in ' + path);
}
