import test from 'node:test';
import assert from 'node:assert/strict';
import { circleHitsRect, OBSTACLE_STAGE, obstacleKinds, PULSE, pulsePhase, segDist } from '../src/balance.js';

test('перепони починаються з 5-го етапу й додаються поступово', () => {
  assert.equal(OBSTACLE_STAGE, 4);
  assert.deepEqual(obstacleKinds(3, 40), []);
  assert.deepEqual(obstacleKinds(4, 0), ['block']);
  assert.deepEqual(obstacleKinds(4, 15), ['block', 'mover']);
  assert.equal(obstacleKinds(4, 30).length, 4);
  assert.equal(obstacleKinds(5, 0).length, 4);
});
test('канат завжди попереджає перед увімкненням', () => {
  assert.equal(pulsePhase(0), 'off');
  assert.equal(pulsePhase(PULSE.off + 0.01), 'warn');
  assert.equal(pulsePhase(PULSE.off + PULSE.warn + 0.01), 'on');
  assert.equal(pulsePhase(PULSE.off + PULSE.warn + PULSE.on + 0.01), 'off');
});
test('відстань до відрізка', () => {
  assert.equal(segDist(0, 3, -5, 0, 5, 0), 3);
  assert.equal(segDist(8, 4, -5, 0, 5, 0), 5);
  assert.equal(segDist(3, 4, 0, 0, 0, 0), 5);
});
test('коло й прямокутник', () => {
  const o = { x: 0, y: 0, hx: 3, hy: 1 };
  assert.ok(circleHitsRect(0, 0, 0.1, o));
  assert.ok(circleHitsRect(3.5, 0, 0.6, o));
  assert.ok(!circleHitsRect(3.5, 1.5, 0.6, o));
});
