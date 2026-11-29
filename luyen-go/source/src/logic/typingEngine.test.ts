import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTypingChar,
  computeTypingMetrics,
  createTypingState,
} from './typingEngine';

test('typing engine advances on exact match and records errors without advancing', () => {
  let state = createTypingState('ab c');

  const first = applyTypingChar(state, 'a', 1000);
  assert.equal(first.ok, true);
  assert.equal(first.completed, false);
  assert.equal(first.nextState.pos, 1);
  assert.equal(first.nextState.startedAt, 1000);

  const wrong = applyTypingChar(first.nextState, 'x', 1200);
  assert.equal(wrong.ok, false);
  assert.equal(wrong.nextState.pos, 1);
  assert.equal(wrong.nextState.errors, 1);
  assert.equal(wrong.nextState.lastError, true);

  state = applyTypingChar(wrong.nextState, 'b', 1400).nextState;
  state = applyTypingChar(state, ' ', 1600).nextState;
  const done = applyTypingChar(state, 'c', 2000);
  assert.equal(done.ok, true);
  assert.equal(done.completed, true);
  assert.equal(done.nextState.finishedAt, 2000);

  const metrics = computeTypingMetrics(done.nextState, 5000);
  assert.equal(metrics.isCompleted, true);
  assert.equal(metrics.elapsedSec, 1);
  // 4 correct out of 5 attempts = 80%
  assert.equal(metrics.accuracy, 80);
  assert.equal(metrics.progressPct, 100);
});
