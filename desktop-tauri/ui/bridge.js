(() => {
  const invoke = (cmd, args) => window.__TAURI_INTERNALS__.invoke(cmd, args);
  function toast(message) {
    const n = document.createElement('div');
    n.id = 'deskNote'; n.setAttribute('role', 'status'); n.textContent = message;
    (document.querySelector('dialog:modal') || document.body).append(n);
    setTimeout(() => n.remove(), 4500);
  }
  async function saveFile(blob, name) {
    // Send binary IPC, not a JSON array or an arbitrary local path.
    try {
      if (blob.size > 32 * 1024 * 1024) throw Error('export too large');
      const data = await blob.arrayBuffer();
      if (await window.__TAURI_INTERNALS__.invoke('save_export', data, {headers:{'X-Export-Name':encodeURIComponent(name)}})) toast('حُفظ الملف');
    } catch { toast('تعذّر حفظ الملف. تحقق من حجم الملف والمجلد.'); }
  }
  let zoom = 1;
  Object.defineProperty(window, 'desktop', {value:Object.freeze({
    platform:'win32', saveFile,
    exportPDF: async name => {
      try { return {saved:await invoke('export_pdf', {name})}; }
      catch { return {saved:false,error:true}; }
    },
    setChrome: mode => invoke('set_chrome', {dark:mode !== 'light'}).catch(() => {}),
  })});
  // The common desktop layer captures this function for its printer button.
  window.print = () => invoke('open_printer').catch(() => toast('تعذّر فتح شاشة الطباعة'));
  // Registered after the splash key guard; it never acts on a skip key.
  addEventListener('DOMContentLoaded', () => addEventListener('keydown', e => {
    if (e.key === 'F11') { e.preventDefault(); invoke('toggle_fullscreen').catch(() => {}); }
    else if (e.ctrlKey && !e.altKey && ['=', '+', '-', '0'].includes(e.key)) {
      e.preventDefault(); zoom = e.key === '0' ? 1 : Math.max(.67, Math.min(1.73, zoom * (e.key === '-' ? 1/1.12 : 1.12)));
      invoke('set_zoom', {zoom}).catch(() => {});
    }
  }));
})();
