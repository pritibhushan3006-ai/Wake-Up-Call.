import test from 'node:test';
import assert from 'node:assert/strict';
import { TEXT } from '../public/text.js';

test('every language has the same words', () => {
  const keys = Object.keys(TEXT.en).sort();
  for (const words of Object.values(TEXT)) assert.deepEqual(Object.keys(words).sort(), keys);
});
