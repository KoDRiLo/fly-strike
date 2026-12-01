import { audioPause, initAudio, music } from './audio.js';
import { $, world } from './core.js';
import { missilePool } from './fx.js';
import { eBullets, enemies, freshPlayer, freshRun, hi, missiles, obstacles, P, pBullets, pickups, queue, S, setHi, threat } from './state.js';
import { freeEnemy } from './enemies.js';
import { freeObstacle } from './obstacles.js';
import { boss, clearBoss } from './bosses.js';
import { drones, input, playerHolder } from './player.js';
import { startStage } from './stage.js';
import { pickQueue, toggleInfo } from './perkui.js';
import { toggleRuns } from './runsui.js';
import { saveRun } from './db.js';
import { GAME_VERSION } from './version.js';

// ───────────────────────── Перебіг гри ─────────────────────────
function clearAll() {
  for (const e of enemies) freeEnemy(e);
  for (const o of obstacles) freeObstacle(o);
  for (const b of pBullets) b.pool.put(b.m);
  for (const b of eBullets) b.pool.put(b.m);
  for (const m of missiles) missilePool.put(m.m);
  for (const p of pickups) p.pool.put(p.m);
  enemies.length = obstacles.length = pBullets.length = eBullets.length = missiles.length = pickups.length = queue.length = pickQueue.length = 0;
  clearBoss();
}

function startGame() {
  audioPause(false);
  initAudio();
  clearAll();
  Object.assign(S, { mode: 'play', score: 0, shake: 0, kills: 0, playT: 0, obsSeen: false, run: freshRun() });
  Object.assign(P, freshPlayer());
  for (const d of drones) d.m.visible = false;
  music.start('stage');
  input.useTarget = false;
  playerHolder.visible = true;
  for (const id of ['menu', 'over', 'pause', 'pick', 'settings']) $(id).classList.add('hidden');
  toggleInfo(false);
  toggleRuns(false);
  $('hud').classList.remove('hidden');
  startStage(0);
}
// Запис забігу для історії; v — версія гри (лише для даних, гравцеві не показується).
function runRecord() {
  const r = S.run;
  return {
    v: GAME_VERSION, ts: Date.now(), score: S.score, stage: S.stage + 1, level: P.level + 1, time: Math.round(S.playT),
    kills: S.kills, elites: r.elites, bosses: r.bosses, dmg: Math.round(r.dmg), blocked: r.blocked, bombs: r.bombs,
    deaths: r.deaths, xp: Math.round(r.xp), threat: threat() + 1, biome: world.name(S.stage), bossName: boss?.def.name || '',
    perks: { ...P.perks }, kinds: { ...r.kinds },
  };
}
function gameOver() {
  S.mode = 'over';
  music.stop();
  const record = S.score > hi;
  if (record) { setHi(S.score); try { localStorage.setItem('skystorm_hi', hi); } catch {} }
  saveRun(runRecord());
  $('final').innerHTML = `Рахунок: <b>${S.score.toLocaleString('uk')}</b><br>Етап: ${S.stage + 1} · Рівень: ${P.level + 1}` + (record ? '<br>🏆 Новий рекорд!' : `<br>Рекорд: ${hi.toLocaleString('uk')}`);
  $('over').classList.remove('hidden');
}
function togglePause() {
  if (S.mode === 'play') { S.mode = 'pause'; $('pause').classList.remove('hidden'); audioPause(true); }
  else if (S.mode === 'pause') { S.mode = 'play'; $('pause').classList.add('hidden'); audioPause(false); }
}

export {
  gameOver, startGame, togglePause,
};
