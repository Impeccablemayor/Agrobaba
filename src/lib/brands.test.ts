import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitCategories } from './brandUtils.ts';

test('splitCategories handles csv with spaces, empty parts and casing', () => {
  assert.deepEqual(splitCategories('aquaculture, feed , animal-health'),
    ['aquaculture', 'feed', 'animal-health']);
  assert.deepEqual(splitCategories(''), []);
  assert.deepEqual(splitCategories(null), []);
  assert.deepEqual(splitCategories(undefined), []);
  assert.deepEqual(splitCategories(', ,'), []);
});
