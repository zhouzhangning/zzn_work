import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
import { createRequire } from 'node:module';
import { buildHandoffZip } from './skill-package.mjs';
const require = createRequire(import.meta.url);
const lucide = require('lucide-react'),
  React = require('react'),
  { renderToStaticMarkup } = require('react-dom/server');
const base = 'src/main/resources/static/',
  out = 'dist/team/',
  ui = 'cloud/ui/';
const read = (path) => readFileSync(path, 'utf8');
mkdirSync(out, { recursive: true });
writeFileSync(out + 'orbit-handoff.zip', buildHandoffZip());
const html = read(base + 'index.html')
  .replace('<main id="main"></main>', '<main id="main"></main><div id="teamRoot"></div>')
  .replace('<script src="/orbit.js">', '<script src="/team.js"></script><script src="/orbit.js">');
writeFileSync(out + 'index.html', html);
writeFileSync(
  out + 'orbit.css',
  read(base + 'orbit.css') + '\n' + read(ui + 'additions.css') + '\n' + read(ui + 'reader.css') + '\n' + read(ui + 'tasks.css') + '\n' + read(ui + 'reports.css') + '\n' + read(ui + 'library-reports.css'),
);
for (const name of ['library.css', 'tool-covers.js']) copyFileSync(base + name, out + name);
copyFileSync(ui + 'library.js', out + 'library.js');
const reader = read(ui + 'reader.js').replace('/* reader-illustrations */', () =>
  read(ui + 'reader-art.js'),
);
const readerIcons = {};
for (const [, name] of reader.matchAll(/'([A-Z][a-zA-Z0-9]*)'/g)) {
  if (Object.hasOwn(lucide, name) && !['XML', 'RSS', 'JSON', 'Atom'].includes(name))
    readerIcons[name] = renderToStaticMarkup(React.createElement(lucide[name])).replace(
      /^<svg[^>]*>|<\/svg>$/g,
      '',
    );
}
readerIcons.Newspaper = renderToStaticMarkup(React.createElement(lucide.Newspaper)).replace(
  /^<svg[^>]*>|<\/svg>$/g,
  '',
);
const directory = JSON.parse(read('cloud/reader-catalog.json'));
const policy = buildSync({
  entryPoints: ['cloud/reader-policy.mjs'],
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'ReaderPolicy',
  target: 'es2021',
}).outputFiles[0].text;
const bootstrap = `${policy}\nconst readerDirectory=${JSON.stringify(directory)},readerIcons=${JSON.stringify(readerIcons)};\n`;
const rules = buildSync({
  entryPoints: [ui + 'rule-guide.mjs'], bundle: true, write: false,
  format: 'iife', globalName: 'RuleGuide', target: 'es2021',
}).outputFiles[0].text;
writeFileSync(out + 'orbit.js', [bootstrap + reader, rules, read(ui + 'rule-book.js'), read(ui + 'dev-rules.js'), read(ui + 'tasks.js'), read(ui + 'reports.js'), read(ui + 'continuity.js'), read(ui + 'workspace-tools.js'), read(ui + 'orbit.js')].join('\n'));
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
