import * as THREE from 'three';
import { makeObstacle } from './models.js';
import { circleHitsRect, obstacleKinds, PULSE, pulsePhase, segDist } from './balance.js';
import { sfx } from './audio.js';
import { H, rand, scene, TAU, W } from './core.js';
import { particle, Pool, sparks, sweep } from './fx.js';
import { obstacles, P, S, threatDmg } from './state.js';
import { showMsg } from './hud.js';
import { hurtPlayer, shockPlayer } from './player.js';

// ───────────────────────── Перепони ─────────────────────────
// Не мають міцності й не входять до enemies, тому зброя, бомба й ракети не вважають їх цілями.
// Тверді частини (блоки, пілони) зупиняють кулі обох сторін; канат кулі пропускає.
const OBST = { speed: 6, ram: 25, barb: 22, zap: 6, every: 8, everyMin: 5 }; // швидкість, шкода, пауза між появами
const BLOCK = { hx: 3, hy: 1.3 }, MOVER = { hx: 2.6, hy: 1.3, speed: 6 };
const PYLON_R = 1.3, ROPE_R = 0.3, HERO_R = 0.9;
const GAP = 7; // найвужчий прохід збоку від пари, світових одиниць

const modelPools = {};
const getModel = (kind) => (modelPools[kind] ||= new Pool(() => { const m = makeObstacle(kind); scene.add(m); return m; })).get();

// Канат лежить уздовж локальної осі X. Світіння = небезпечно; без світіння крізь канат можна летіти.
const BOLT_SEG = 18, BOLT_LINES = 3, BARB_STEP = 0.75, BARB_MAX = 32;
const plane = new THREE.PlaneGeometry(1, 1), cableGeo = new THREE.BoxGeometry(1, 0.2, 0.2), barbGeo = new THREE.OctahedronGeometry(0.5);
const cableMat = new THREE.MeshStandardMaterial({ color: 0x3a3f48, flatShading: true });
const barbMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, emissive: 0x661010, flatShading: true });
const additive = (color) => ({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const boltMat = new THREE.LineBasicMaterial(additive(0xd6f3ff));
const ropePool = new Pool(() => {
  const g = new THREE.Group();
  const cable = new THREE.Mesh(cableGeo, cableMat);
  const glow = new THREE.Mesh(plane, new THREE.MeshBasicMaterial(additive(0xffffff)));
  glow.position.z = 0.1;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BOLT_LINES * BOLT_SEG * 6), 3));
  const bolts = new THREE.LineSegments(geo, boltMat);
  const barbs = new THREE.InstancedMesh(barbGeo, barbMat, BARB_MAX);
  bolts.frustumCulled = barbs.frustumCulled = false;
  g.add(cable, glow, bolts, barbs);
  g.userData = { cable, glow, bolts, barbs };
  scene.add(g);
  return g;
});
const mat4 = new THREE.Matrix4();
function setupRope(o) {
  const { cable, glow, bolts, barbs } = o.rope.userData;
  const len = Math.hypot(o.dx, o.dy) * 2;
  o.len = len;
  o.rope.rotation.z = Math.atan2(o.dy, o.dx);
  cable.scale.x = len;
  glow.scale.set(len, 1, 1);
  glow.material.color.setHex(o.electro ? 0x2f9cff : 0xff3020);
  bolts.visible = o.electro;
  barbs.visible = !o.electro;
  const n = Math.min(BARB_MAX, Math.floor((len - 2 * PYLON_R) / BARB_STEP));
  barbs.count = n;
  for (let i = 0; i < n; i++) {
    // вузькі шипи, почергово нахилені в різні боки
    mat4.makeRotationZ(i % 2 ? 0.5 : -0.5).scale(new THREE.Vector3(0.45, 1.7, 0.45)).setPosition((i - (n - 1) / 2) * BARB_STEP, 0, 0.15);
    barbs.setMatrixAt(i, mat4);
  }
  barbs.instanceMatrix.needsUpdate = true;
}
function rebuildBolts(o, amp) {
  const attr = o.rope.userData.bolts.geometry.attributes.position, a = attr.array;
  let k = 0;
  for (let b = 0; b < BOLT_LINES; b++) {
    let x = -o.len / 2, y = 0;
    for (let i = 1; i <= BOLT_SEG; i++) {
      const nx = (i / BOLT_SEG - 0.5) * o.len, ny = i < BOLT_SEG ? rand(-amp, amp) : 0;
      a[k++] = x; a[k++] = y; a[k++] = 0.4; a[k++] = nx; a[k++] = ny; a[k++] = 0.4;
      x = nx; y = ny;
    }
  }
  attr.needsUpdate = true;
}

const add = (o) => { obstacles.push(o); place(o); return o; };
function place(o) {
  if (o.kind !== 'pair') { o.m.position.set(o.x, o.y, 0); return; }
  o.m.position.set(o.x - o.dx, o.y - o.dy, 0);
  o.m2.position.set(o.x + o.dx, o.y + o.dy, 0);
  o.rope.position.set(o.x, o.y, 0);
}
function spawnBlock(x, y) { return add({ kind: 'block', x, y, ...BLOCK, m: getModel('block') }); }
function spawnMover(x, y, dir) { return add({ kind: 'mover', x, y, dir, ...MOVER, m: getModel('mover') }); }
function spawnPair(electro, pulse) {
  // збоку завжди лишається прохід щонайменше GAP
  const half = Math.min(rand(4.5, 7), W - GAP / 2 - PYLON_R);
  const side = Math.random() < 0.5 ? -1 : 1, edge = W - half - PYLON_R;
  const x = side * rand(Math.max(0, GAP - edge), edge);
  const o = { kind: 'pair', x, y: H + 5, dx: half, dy: rand(-2, 2), electro, pulse, t: rand(0, PULSE.off), boltT: 0, m: getModel('pylon'), m2: getModel('pylon'), rope: ropePool.get() };
  setupRope(o);
  return add(o);
}

// Що саме з'являється для кожного різновиду.
const OBSTACLES = {
  block() {
    const n = W > 13 ? 3 : 2, s = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < n; i++) spawnBlock((i % 2 ? -s : s) * rand(0, W - BLOCK.hx), H + 3 + i * 7);
  },
  mover() {
    const dir = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < 2; i++) spawnMover(rand(-(W - MOVER.hx), W - MOVER.hx), H + 3 + i * 9, i ? -dir : dir);
  },
  rope() { spawnPair(Math.random() < 0.5, false); },
  pulse() { spawnPair(Math.random() < 0.5, true); },
};
function spawnObstacle() {
  const kinds = obstacleKinds(S.stage, S.stageT);
  if (!kinds.length) return;
  if (!S.obsSeen) { S.obsSeen = true; showMsg('ПЕРЕПОНИ! ЇХ НЕ ЗНИЩИТИ', 2.2, 'sm'); sfx.elite(); }
  OBSTACLES[kinds[Math.floor(Math.random() * kinds.length)]]();
}
const obstacleGap = () => Math.max(OBST.everyMin, OBST.every - 0.5 * (S.stage - 4));

// Чи зачіпає коло радіуса r тверду частину перепони o.
function hitsSolid(o, x, y, r) {
  if (o.kind !== 'pair') return circleHitsRect(x, y, r, o);
  const rr = (PYLON_R + r) ** 2;
  return (x - o.x + o.dx) ** 2 + (y - o.y + o.dy) ** 2 < rr || (x - o.x - o.dx) ** 2 + (y - o.y - o.dy) ** 2 < rr;
}
const solidAt = (x, y, r) => obstacles.some((o) => !o.dead && hitsSolid(o, x, y, r));
const ropePhase = (o) => (o.pulse ? pulsePhase(o.t) : 'on');

function updateRope(o, dt) {
  o.t += dt;
  const phase = ropePhase(o), on = phase === 'on', warn = phase === 'warn';
  const { glow, bolts, barbs } = o.rope.userData;
  const blink = Math.floor(o.t * 14) % 2;
  glow.visible = on || (warn && blink === 1);
  glow.material.opacity = on ? 0.5 + Math.sin(o.t * 20) * 0.12 : 0.3;
  glow.scale.y = on ? (o.electro ? 1.5 : 0.6) : 0.5;
  if (o.electro) {
    bolts.visible = on || (warn && blink === 1);
    if (bolts.visible && (o.boltT -= dt) <= 0) { o.boltT = 0.05; rebuildBolts(o, on ? 0.8 : 0.25); }
    if (on && Math.random() < 0.3) {
      const k = rand(-1, 1), a = rand(0, TAU);
      particle(o.x + o.dx * k, o.y + o.dy * k, 0.5, Math.cos(a) * 4, Math.sin(a) * 4, 0, 0.25, 0.4, 0.8, 1);
    }
  } else {
    const k = on ? 1 : warn ? 0.35 : 0.08; // вимкнений колючий канат ховає шипи
    barbs.scale.y += (k - barbs.scale.y) * Math.min(1, 16 * dt);
  }
  if (!on || P.dead || segDist(P.x, P.y, o.x - o.dx, o.y - o.dy, o.x + o.dx, o.y + o.dy) > ROPE_R + HERO_R) return;
  // hurtPlayer дає коротку невразливість, тож розряд не повторюється щокадру
  if (o.electro) { shockPlayer(); hurtPlayer(OBST.zap * threatDmg()); } else hurtPlayer(OBST.barb * threatDmg());
}

function updateObstacles(dt) {
  for (const o of obstacles) {
    o.y -= OBST.speed * dt;
    if (o.y < -H - 5) { o.dead = true; continue; }
    if (o.kind === 'mover') {
      o.x += o.dir * MOVER.speed * dt;
      if (Math.abs(o.x) > W - o.hx) o.dir = -Math.sign(o.x);
    }
    place(o);
    if (!P.dead && hitsSolid(o, P.x, P.y, HERO_R) && hurtPlayer(OBST.ram * threatDmg())) sparks(P.x, P.y + 1);
    if (o.kind === 'pair') updateRope(o, dt);
  }
  sweep(obstacles, freeObstacle);
}
function freeObstacle(o) {
  const pool = modelPools[o.kind === 'pair' ? 'pylon' : o.kind];
  pool.put(o.m);
  if (o.kind === 'pair') { pool.put(o.m2); ropePool.put(o.rope); }
}

export {
  freeObstacle, OBSTACLES, obstacleGap, solidAt, spawnObstacle, spawnPair, updateObstacles,
};
