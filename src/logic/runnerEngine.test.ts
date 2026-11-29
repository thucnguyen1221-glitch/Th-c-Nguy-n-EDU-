import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRunnerChar,
  getRunnerAccuracy,
  startRunnerGame,
  stepRunnerSimulation,
} from './runnerEngine';

test('runner spawns obstacle on start and awards score & combo when word is completed', () => {
  let state = startRunnerGame('normal');
  assert.equal(state.phase, 'playing');
  assert.ok(state.obstacle);

  const word = state.obstacle.word;
  for (let i = 0; i < word.length - 1; i++) {
    const res = applyRunnerChar(state, word[i]);
    assert.equal(res.ok, true);
    assert.equal(res.clearedObstacle, null);
    state = res.nextState;
  }

  const finalRes = applyRunnerChar(state, word[word.length - 1]);
  assert.equal(finalRes.ok, true);
  assert.ok(finalRes.clearedObstacle);
  assert.ok(finalRes.pointsAwarded > 0);
  assert.equal(finalRes.nextState.cleared, 1);
  assert.equal(finalRes.nextState.combo, 1);
  assert.ok(finalRes.nextState.obstacle);
  assert.notEqual(finalRes.nextState.obstacle?.id, finalRes.clearedObstacle.id);
});

test('mistyping resets combo and reduces accuracy', () => {
  let state = startRunnerGame('normal');
  const word = state.obstacle!.word;
  for (const c of word) {
    state = applyRunnerChar(state, c).nextState;
  }
  assert.equal(state.combo, 1);

  const wrongRes = applyRunnerChar(state, '#');
  assert.equal(wrongRes.ok, false);
  assert.equal(wrongRes.nextState.combo, 0);
  assert.ok(getRunnerAccuracy(wrongRes.nextState) < 100);
});

test('collision decrements lives and triggers gameover when lives reach zero', () => {
  let state = startRunnerGame('hard');
  assert.equal(state.lives, 3);

  // Force 3 collisions by advancing simulation in clamped 0.05s steps
  let collisions = 0;
  let guard = 0;
  while (state.phase === 'playing' && guard < 2000) {
    const step = stepRunnerSimulation(state, 0.05);
    if (step.collided) collisions++;
    state = step.nextState;
    guard++;
  }

  assert.equal(collisions, 3);
  assert.equal(state.lives, 0);
  assert.equal(state.phase, 'gameover');
});
