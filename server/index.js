import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { startApp } from './app.js';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const config = loadConfig(at('config.json'));
try {
  const { port } = await startApp({ config, stateFile: at('data/state.json'), artDir: at('art') });
  const ips = Object.values(networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => i.address);
  console.log(`
  OBS browser source   http://localhost:${port}/overlay   (1920 x 1080)
  Setup on this Mac    http://localhost:${port}/setup
  Phone                ${ips.map(ip => `http://${ip}:${port}/phone`).join('\n                       ') || 'join a network first'}
  PIN                  ${config.pin}
`);
} catch (e) {
  console.error(e.code === 'EADDRINUSE' ? `Port ${config.port} is already in use. The app may already be running in another window.` : e);
  process.exit(1);
}
