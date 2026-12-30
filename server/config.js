// config.json holds this Mac's own settings, including the OBS password. It is created on first run and never committed.
import { readFileSync, writeFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';

export function loadConfig(file) {
  let saved = {};
  try { saved = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw new Error(`${file} is not valid JSON: ${e.message}`); }
  const config = { port: 4400, pin: String(randomInt(100000, 1000000)), obsUrl: 'ws://127.0.0.1:4455', obsPassword: '', ...saved };
  config.pin = String(config.pin);
  if (Object.keys(config).some(k => !(k in saved))) writeFileSync(file, JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
  return config;
}
