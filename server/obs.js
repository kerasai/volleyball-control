// Connection to OBS through its built-in WebSocket server. Reconnects by itself.
import OBSWebSocket from 'obs-websocket-js';

export function connectObs({ url, password, onChange, retryMs = 3000 }) {
  const obs = new OBSWebSocket();
  const status = { connected: false, scene: '', scenes: [], error: '' };
  let stopped = false, timer = null;
  const set = patch => { Object.assign(status, patch); onChange(status); };

  const refresh = async () => {
    const r = await obs.call('GetSceneList');
    set({ connected: true, error: '', scene: r.currentProgramSceneName, scenes: r.scenes.map(s => s.sceneName).reverse() });
  };
  const connect = async () => {
    try { await obs.connect(url, password || undefined); await refresh(); }
    catch (e) {
      const error = e.code === 4009 ? 'Wrong OBS password in config.json' : 'OBS is not reachable';
      if (error !== status.error) console.log(`${error} (${url}). Trying again every ${retryMs / 1000} s.`);
      set({ connected: false, error });
      retry();
    }
  };
  const retry = () => { clearTimeout(timer); if (!stopped) timer = setTimeout(connect, retryMs); };

  obs.on('ConnectionClosed', () => { if (status.connected) { set({ connected: false, error: 'OBS closed' }); retry(); } });
  obs.on('CurrentProgramSceneChanged', e => set({ scene: e.sceneName }));
  obs.on('SceneListChanged', () => refresh().catch(() => {}));
  connect();

  return {
    status,
    async switchTo(sceneName) {
      if (!status.connected) throw new Error('OBS is not connected');
      await obs.call('SetCurrentProgramScene', { sceneName });
    },
    async stop() { stopped = true; clearTimeout(timer); await obs.disconnect().catch(() => {}); },
  };
}
