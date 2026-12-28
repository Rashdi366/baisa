import assert from 'node:assert/strict';
import test from 'node:test';
import { pairScreen, waitScreen } from '../js/welcome.js';

const words = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('the first figures: under way, failed, and tried again', () => {
  const say = line => words(waitScreen(line)); assert.match(say({ state: 'busy', problem: '' }), /Reading your sheets The first time takes a few seconds\./);
  const failed = say({ state: 'idle', problem: 'Google is busy.' }); assert.match(failed, /No figures yet Google is busy\. Connection check Try again/); assert.doesNotMatch(failed, /Reading/);
  assert.match(say({ state: 'busy', problem: 'Google is busy.' }), /Reading your sheets/, 'the new try can be seen'); assert.doesNotMatch(say({ state: 'busy', problem: 'Google is busy.' }), /Google is busy|Try again/);
  assert.match(say({ state: 'idle', problem: 'No longer valid.', refused: true }), /No longer valid\. Connection check Enter a new code/);
});
test('the code: what is typed stays text, and there is a way back', () => {
  assert.match(pairScreen({ text: '<b>"' }), /&lt;b&gt;&quot;<\/textarea>/); assert.match(words(pairScreen({ again: true })), /Enter a new code .* Back/); assert.match(pairScreen({ busy: true }), /data-act="connect" disabled/); assert.doesNotMatch(words(pairScreen()), /Back/);
});
