import { test } from 'node:test';
import assert from 'node:assert/strict';
import { voiceLine } from '../js/core/voice.js';

test('voz da corrida', () => {
  assert.equal(voiceLine('run', 1, 330, 0), '1 quilômetro. Ritmo 5 minutos e 30.');
  assert.equal(voiceLine('run', 3, 300, 0), '3 quilômetros. Ritmo 5 minutos.');
});
test('voz do pedal', () => {
  assert.equal(voiceLine('ride', 10, 0, 24 / 3.6), '10 quilômetros. Velocidade média 24 quilômetros por hora.');
});
