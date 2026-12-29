// Builds the shared web bundle, then adds the desktop-only layer for the Electron shell.
// src/ (web and Android) is not changed by this step.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
execSync('node build.mjs && node scripts/check-offline.mjs', { stdio: 'inherit' });
const read = (f) => fs.readFileSync(f, 'utf8');
let html = read('dist/index.html');
const inject = (tag, block) => {
  const i = html.lastIndexOf(tag);
  if (i < 0) throw new Error('missing ' + tag);
  html = html.slice(0, i) + block + '\n' + html.slice(i);
};
inject('</head>', `<style id="desktopLayer">${read('desktop/ui/desktop.css')}</style>`);
inject('</body>', `<script>${read('desktop/ui/desktop.js')}</script>`);
// Launch screen: first thing in <body>, so the app is never visible before it.
const splash = read('desktop/ui/splash.html');
const design = /<script>([\s\S]*)<\/script>/.exec(splash)?.[1];
if (!design) throw new Error('splash script not found');
if (/https?:|<link|\bsrc=|@import|url\(|fetch\(|XMLHttpRequest|WebSocket|sendBeacon/i.test(splash)) throw new Error('splash must not load anything');
const bodyAt = /<body[^>]*>/.exec(html);
if (!bodyAt) throw new Error('missing <body>');
const launch = `<div id="splash"><canvas id="c" aria-label="مهندس 8110"></canvas></div>
<script>{const design = (addEventListener, requestAnimationFrame) => {${design}};
${read('desktop/ui/splash.js')}}</script>`;
html = html.slice(0, bodyAt.index + bodyAt[0].length) + '\n' + launch + html.slice(bodyAt.index + bodyAt[0].length);
if (/(src|href)\s*=\s*["']https?:/i.test(read('desktop/ui/desktop.css') + read('desktop/ui/desktop.js'))) throw new Error('remote reference in desktop layer');
fs.writeFileSync('desktop/app/index.html', html);
console.log('Desktop page staged:', html.length, 'bytes');
