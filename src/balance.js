// Чисті формули балансу: без DOM і Three.js, тож їх можна перевіряти тестами в Node.

// Рівень загрози росте щохвилини забігу.
export const threatLevel = (playT) => Math.floor(playT / 60);
// +35% міцності ворогів і +8% їхньої шкоди за кожен рівень загрози.
export const hpMul = (threat) => 1 + 0.35 * threat;
export const dmgMul = (threat) => 1 + 0.08 * threat;
// Досвід, потрібний для наступного рівня.
export const xpForLevel = (level) => 12 + 8 * level;
// Міцність боса: базова × коло проходження × час забігу.
export const bossHp = (base, loop, playT) => Math.round(base * (1 + 0.6 * loop) * (1 + playT / 400));

// Базовий радіус притягування зірок і час відновлення одного заряду щита, с.
export const BASE_MAGNET = 7;
export const SHIELD_RECHARGE = 20;

// Рідкість зірки 0..3 (зелена → синя → фіолетова → золота) для випадкового r з [0, 1).
export function starRarity(luck, boost, r) {
  const k = 1 + luck * 0.6 + boost;
  if (r < 0.012 * k) return 3;
  if (r < 0.07 * k) return 2;
  if (r < 0.27 * Math.min(k, 2.5)) return 1;
  return 0;
}

// До n різних елементів з pool з урахуванням ваги w (типово 1). Сам pool не змінюється.
export function weightedPick(pool, n, rng = Math.random) {
  const rest = pool.slice(), out = [];
  while (out.length < n && rest.length) {
    let r = rng() * rest.reduce((a, p) => a + (p.w || 1), 0), i = 0;
    while (i < rest.length - 1 && (r -= rest[i].w || 1) > 0) i++;
    out.push(rest.splice(i, 1)[0]);
  }
  return out;
}

// ── Перепони ──
export const OBSTACLE_STAGE = 4; // індекс етапу (з нуля): перепони з'являються з 5-го
// Різновиди, доступні на етапі stage через t секунд: на 5-му вони додаються поступово, далі — усі одразу.
export function obstacleKinds(stage, t) {
  if (stage < OBSTACLE_STAGE) return [];
  if (stage > OBSTACLE_STAGE) return ['block', 'mover', 'rope', 'pulse'];
  return ['block', ...(t > 12 ? ['mover'] : []), ...(t > 20 ? ['rope'] : []), ...(t > 28 ? ['pulse'] : [])];
}
// Цикл каната, що вмикається: вимкнений → попередження → увімкнений, с.
export const PULSE = { off: 1.4, warn: 0.6, on: 1.6 };
export function pulsePhase(t) {
  const k = t % (PULSE.off + PULSE.warn + PULSE.on);
  return k < PULSE.off ? 'off' : k < PULSE.off + PULSE.warn ? 'warn' : 'on';
}
// Відстань від точки до відрізка a–b.
export function segDist(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const k = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
  return Math.hypot(x - ax - dx * k, y - ay - dy * k);
}
// Чи зачіпає коло прямокутник із центром (o.x, o.y) та пів-розмірами hx, hy.
export function circleHitsRect(x, y, r, o) {
  const dx = Math.max(0, Math.abs(x - o.x) - o.hx), dy = Math.max(0, Math.abs(y - o.y) - o.hy);
  return dx * dx + dy * dy < r * r;
}
