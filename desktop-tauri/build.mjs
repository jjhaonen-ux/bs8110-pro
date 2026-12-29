// Build the same desktop page and add only the WebView2 bridge.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath, ['desktop/build.mjs'], {stdio:'inherit'});
const read = f => fs.readFileSync(f, 'utf8');
let html = read('desktop/app/index.html');
const insert = (needle, replacement) => {
  if (!html.includes(needle)) throw new Error(`Missing expected desktop markup: ${needle}`);
  html = html.replace(needle, () => replacement);
};
insert("connect-src 'none'", 'connect-src http://ipc.localhost https://ipc.localhost');
insert('</head>', `<script>${read('desktop-tauri/ui/bridge.js')}</script>\n</head>`);
fs.cpSync('licenses', 'desktop-tauri/src-tauri/licenses', {recursive:true});
fs.mkdirSync('desktop-tauri/staged', {recursive:true});
fs.writeFileSync('desktop-tauri/staged/index.html', html);
TauriCheck(html);
function TauriCheck(page) {
  if (/\b(src|href)\s*=\s*["'](?:https?:)?\/\//i.test(read('desktop-tauri/ui/bridge.js'))) throw new Error('Remote asset reference');
  if ((page.match(/\bconnect-src\b/g) || []).length !== 1) throw new Error('Unexpected CSP');
  console.log(`Tauri desktop page staged: ${Buffer.byteLength(page)} bytes, IPC scheme only.`);
}
