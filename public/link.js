// Keeps one page connected to the control app. Reconnects by itself and never replays old presses.
export function link({ role = 'control', onState, onStatus = () => {}, onNotice = () => {} }) {
  let ws, heard = 0, wait = 0, offset = 0, pin = '';
  const inUrl = new URLSearchParams(location.hash.slice(1)).get('pin');
  if (inUrl) { localStorage.setItem('pin', inUrl); history.replaceState(null, '', location.pathname); }
  pin = localStorage.getItem('pin') || '';

  const open = () => {
    clearTimeout(wait);
    const me = ws = new WebSocket(`ws${location.protocol === 'https:' ? 's' : ''}://${location.host}`);
    heard = Date.now();
    me.onopen = () => me.send(JSON.stringify({ do: 'hello', role, pin }));
    me.onmessage = e => {
      if (me !== ws) return;
      heard = Date.now();
      const m = JSON.parse(e.data);
      if (m.now) offset = m.now - Date.now();
      if (m.type === 'state') { onStatus('ok'); onState(m); }
      else if (m.type === 'denied') onStatus('pin');
      else if (m.type === 'notice') onNotice(m.text);
    };
    me.onclose = () => { if (me === ws) { onStatus('lost'); wait = setTimeout(open, 1000); } };
  };
  const drop = () => { const old = ws; ws = null; old.close(); onStatus('lost'); open(); };
  setInterval(() => { if (ws && Date.now() - heard > 5000) drop(); }, 1000); // a dead Wi-Fi link gives no error, only silence
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - heard > 3000) drop(); });
  open();

  return {
    send: (action, o) => { if (ws?.readyState === 1) { ws.send(JSON.stringify({ ...o, do: action })); return true; } onNotice('Not connected, so that press was not counted'); return false; },
    now: () => Date.now() + offset, // the Mac's clock, so countdowns agree on every screen
    setPin: p => { pin = p.trim(); localStorage.setItem('pin', pin); const old = ws; open(); old?.close(); },
  };
}
