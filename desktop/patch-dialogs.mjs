// Test helper: point the app's Save dialogs at a folder, through the Node inspector.
const [port, dir] = process.argv.slice(2);
const [target] = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
const expression = `(() => { const { dialog } = require('electron'), path = require('path');
  const to = (o) => path.join(${JSON.stringify(dir)}, path.basename(o.defaultPath));
  dialog.showSaveDialogSync = (_w, o) => to(o);
  dialog.showSaveDialog = async (_w, o) => ({ canceled: false, filePath: to(o) });
  return 'patched'; })()`;
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, includeCommandLineAPI: true, returnByValue: true } }));
const reply = await new Promise((ok) => { ws.onmessage = (m) => ok(JSON.parse(m.data)); });
console.log(reply.result?.result?.value ?? JSON.stringify(reply));
ws.close();
