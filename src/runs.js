// Статистика забігів: перевірка записів з IndexedDB, підсумки, сортування, формат часу.
// Чистий модуль (без DOM і Three.js), покритий тестами.

const NUMS = ['score', 'stage', 'level', 'time', 'kills', 'elites', 'bosses', 'dmg', 'blocked', 'bombs', 'deaths', 'xp', 'threat'];
const KEY = /^\w{1,30}$/;
const MAX_KEYS = 64;

const num = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
// Словник «назва → невід'ємне ціле число»; службові ключі на кшталт __proto__ відкидаються.
function counts(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const k of Object.keys(raw).slice(0, MAX_KEYS)) {
    if (KEY.test(k) && !k.startsWith('__') && Number.isFinite(raw[k]) && raw[k] > 0) out[k] = Math.floor(raw[k]);
  }
  return out;
}

// Повертає коректний запис забігу або null, якщо запис непридатний (немає дати).
function sanitizeRun(raw) {
  if (!raw || typeof raw !== 'object' || !Number.isFinite(raw.ts) || raw.ts <= 0) return null;
  const run = { ts: raw.ts, v: str(raw.v, 20), biome: str(raw.biome, 40), bossName: str(raw.bossName, 60), perks: counts(raw.perks), kinds: counts(raw.kinds) };
  if (Number.isInteger(raw.id) && raw.id > 0) run.id = raw.id;
  for (const k of NUMS) run[k] = num(raw[k]);
  return run;
}

const SORTS = {
  new: (a, b) => b.ts - a.ts,
  best: (a, b) => b.score - a.score || b.ts - a.ts,
};
const sortRuns = (runs, by) => [...runs].sort(SORTS[by] || SORTS.new);

function summarizeRuns(runs) {
  const s = { count: runs.length, best: 0, bestStage: 0, time: 0, kills: 0, bosses: 0, avg: 0 };
  for (const r of runs) {
    s.best = Math.max(s.best, r.score);
    s.bestStage = Math.max(s.bestStage, r.stage);
    s.time += r.time; s.kills += r.kills; s.bosses += r.bosses;
  }
  if (runs.length) s.avg = Math.round(runs.reduce((t, r) => t + r.score, 0) / runs.length);
  return s;
}

// 75 → «1:15», 3725 → «1:02:05».
function fmtTime(sec) {
  const t = Math.max(0, Math.floor(sec)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60;
  const ss = String(s).padStart(2, '0');
  return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : m + ':' + ss;
}

export {
  fmtTime, sanitizeRun, sortRuns, summarizeRuns,
};
