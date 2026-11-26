import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fmtTime, sanitizeRun, sortRuns, summarizeRuns } from '../src/runs.js';
import { GAME_VERSION } from '../src/version.js';

const good = {
  id: 3, v: '1.1.0', ts: 1764180000000, score: 12500, stage: 3, level: 9, time: 312, kills: 140, elites: 2, bosses: 2,
  dmg: 240, blocked: 5, bombs: 3, deaths: 1, xp: 410, threat: 6, biome: 'ПУСТЕЛЯ', bossName: '',
  perks: { gun: 2, laser: 1 }, kinds: { scout: 40, fighter: 30 },
};

test('коректний запис зберігається без змін', () => {
  assert.deepEqual(sanitizeRun(good), good);
});

test('запис без дати або не-об\'єкт відкидається', () => {
  for (const raw of [null, undefined, 'рядок', 42, [], { score: 5 }, { ts: -1 }, { ts: 'вчора' }]) assert.equal(sanitizeRun(raw), null);
});

test('зіпсовані поля замінюються нулями та порожніми рядками', () => {
  const r = sanitizeRun({ ts: 1, score: 'багато', stage: -2, time: NaN, v: 7, biome: { x: 1 }, perks: 'gun', kinds: [1, 2], id: 'x' });
  assert.equal(r.score, 0); assert.equal(r.stage, 0); assert.equal(r.time, 0);
  assert.equal(r.v, ''); assert.equal(r.biome, '');
  assert.deepEqual(r.perks, {}); assert.deepEqual(r.kinds, {});
  assert.equal('id' in r, false);
});

test('словники перків і ворогів не пропускають службові ключі й погані значення', () => {
  const perks = JSON.parse('{"__proto__": 5, "gun": 2, "dmg": -1, "rate": "3", "bad key": 1, "crit": 1.7}');
  const r = sanitizeRun({ ts: 1, perks });
  assert.deepEqual(r.perks, { gun: 2, crit: 1 });
  assert.equal(Object.getPrototypeOf(r.perks), Object.prototype);
});

test('довгі рядки обрізаються', () => {
  assert.equal(sanitizeRun({ ts: 1, bossName: 'Б'.repeat(500) }).bossName.length, 60);
});

test('сортування: останні та найкращі, вихідний масив не змінюється', () => {
  const runs = [{ ts: 1, score: 50 }, { ts: 3, score: 10 }, { ts: 2, score: 50 }];
  assert.deepEqual(sortRuns(runs, 'new').map((r) => r.ts), [3, 2, 1]);
  assert.deepEqual(sortRuns(runs, 'best').map((r) => r.ts), [2, 1, 3]);
  assert.deepEqual(runs.map((r) => r.ts), [1, 3, 2]);
});

test('підсумки за всі забіги', () => {
  const a = sanitizeRun(good), b = sanitizeRun({ ts: 2, score: 2500, stage: 1, time: 60, kills: 10, bosses: 0 });
  assert.deepEqual(summarizeRuns([a, b]), { count: 2, best: 12500, bestStage: 3, time: 372, kills: 150, bosses: 2, avg: 7500 });
  assert.deepEqual(summarizeRuns([]), { count: 0, best: 0, bestStage: 0, time: 0, kills: 0, bosses: 0, avg: 0 });
});

test('формат часу', () => {
  assert.equal(fmtTime(0), '0:00');
  assert.equal(fmtTime(75.9), '1:15');
  assert.equal(fmtTime(3725), '1:02:05');
  assert.equal(fmtTime(-5), '0:00');
});

test('версія гри збігається з package.json', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(GAME_VERSION, pkg.version);
});
