import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBeatDifference,
  classifyBrainwaveBand,
  clampFrequency,
  clampVolume,
  computeChannelBalances,
  computeIsochronicEnvelope,
  computeRightFromBeat,
  formatDeltaBadge,
  formatDuration,
  getContrastRatio,
  getContrastTextColor,
  lerp,
  snapToStep,
  validatePresetInput,
} from './audioMath';

test('calculateBeatDifference computes exact stereo difference', () => {
  assert.equal(calculateBeatDifference(200, 210), 10);
  assert.equal(calculateBeatDifference(210, 200), 10);
  assert.equal(calculateBeatDifference(174.5, 180.75), 6.25);
});

test('computeRightFromBeat derives right carrier safely', () => {
  assert.equal(computeRightFromBeat(200, 10), 210);
  assert.equal(computeRightFromBeat(150, 40), 190);
});

test('classifyBrainwaveBand maps approximate EEG ranges accurately', () => {
  assert.equal(classifyBrainwaveBand(2.5), 'delta');
  assert.equal(classifyBrainwaveBand(6.0), 'theta');
  assert.equal(classifyBrainwaveBand(10.0), 'alpha');
  assert.equal(classifyBrainwaveBand(18.0), 'beta');
  assert.equal(classifyBrainwaveBand(40.0), 'gamma');
});

test('computeChannelBalances handles center, left, and right pan', () => {
  assert.deepEqual(computeChannelBalances(0), { leftGain: 1, rightGain: 1 });
  assert.deepEqual(computeChannelBalances(-1), { leftGain: 1, rightGain: 0 });
  assert.deepEqual(computeChannelBalances(1), { leftGain: 0, rightGain: 1 });
  assert.deepEqual(computeChannelBalances(0.5), { leftGain: 0.5, rightGain: 1 });
});

test('computeIsochronicEnvelope stays bounded in [1 - depth, 1]', () => {
  const minVal = computeIsochronicEnvelope(0, 0.8, 'sine');
  const maxVal = computeIsochronicEnvelope(0.5, 0.8, 'sine');
  assert.equal(minVal, 0.2);
  assert.equal(maxVal, 1);

  const sqPeak = computeIsochronicEnvelope(0.25, 1.0, 'smooth-square');
  const sqTrough = computeIsochronicEnvelope(0.8, 1.0, 'smooth-square');
  assert.equal(sqPeak, 1);
  assert.equal(sqTrough, 0);
});

test('clampVolume and clampFrequency guard invalid or out-of-range values', () => {
  assert.equal(clampVolume(1.5), 1);
  assert.equal(clampVolume(-0.2), 0);
  assert.equal(clampVolume(Number.NaN), 0);
  assert.equal(clampFrequency(10), 40);
  assert.equal(clampFrequency(2500), 1200);
});

test('formatDuration formats MM:SS and HH:MM:SS cleanly', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatDuration(3661), '01:01:01');
});

test('validatePresetInput rejects empty names and out-of-range durations', () => {
  assert.equal(validatePresetInput({ name: '', durationMinutes: 15 }).valid, false);
  assert.equal(validatePresetInput({ name: 'Alpha Focus', durationMinutes: 0 }).valid, false);
  assert.equal(validatePresetInput({ name: 'Alpha Focus', durationMinutes: 20 }).valid, true);
});

test('snapToStep clamps and rounds cleanly without floating point drift', () => {
  assert.equal(snapToStep(10.26, 0.5, 0.5, 100), 10.5);
  assert.equal(snapToStep(0.1, 0.5, 0.5, 100), 0.5);
  assert.equal(snapToStep(120, 0.5, 0.5, 100), 100);
  assert.equal(snapToStep(35.4, 1, 0, 100), 35);
});

test('formatDeltaBadge formats directional cumulative step deltas', () => {
  assert.equal(formatDeltaBadge(2.5, 0.5, 'Hz'), '▲ +2.5 Hz');
  assert.equal(formatDeltaBadge(-1.0, 0.5, 'Hz'), '▼ −1.0 Hz');
  assert.equal(formatDeltaBadge(4, 1, '%'), '▲ +4%');
  assert.equal(formatDeltaBadge(0.05, 0.5, 'Hz'), '');
});

test('lerp and getContrastTextColor maintain smooth bounds and >= 4.5:1 WCAG contrast', () => {
  assert.equal(lerp(0, 100, 0.25), 25);
  assert.equal(lerp(10, 20, 2), 20);
  const accents = ['#5E5CE6', '#BF5AF2', '#64D2FF', '#0A84FF', '#FF9F0A'];
  for (const hex of accents) {
    const fg = getContrastTextColor(hex);
    const ratio = getContrastRatio(hex, fg);
    assert.ok(ratio >= 4.5, `Expected WCAG contrast >= 4.5 for ${hex} with ${fg}, got ${ratio}`);
  }
  assert.equal(getContrastTextColor('#5E5CE6'), '#FFFFFF');
  assert.equal(getContrastTextColor('#64D2FF'), '#000000');
});


