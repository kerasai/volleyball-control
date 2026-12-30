// Saves the match after every change, so a crash or restart picks up at the same score.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function load(file) {
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch (e) {
    if (e.code !== 'ENOENT') { // keep a damaged file for inspection rather than overwrite it
      const kept = `${file}.damaged-${Date.now()}`;
      renameSync(file, kept);
      console.error(`Could not read the saved match (${e.message}). Kept it as ${kept} and started fresh.`);
    }
    return null;
  }
}
export function save(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(data));
  renameSync(`${file}.tmp`, file); // swap in one step, so a crash mid-write cannot damage the saved match
}
