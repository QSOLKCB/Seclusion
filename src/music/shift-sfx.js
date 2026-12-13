// SPDX-License-Identifier: Apache-2.0
import {CHIP_AUDIO_RATE as RATE, makeChipWave} from '../../vendor/fpsjs/vendor/vanillajs/modules/chip-audio/index.js';

// Original layers in [delay ms, length ms, start Hz, end Hz, level, pan,
// decay]. A zero start selects seeded chip noise filtered at the end Hz.
// Pan runs left to right from -1 to +1. Decay is in time constants.
const layers = {
  'cab-pulse': [
    [0, 144, 1140, 125, 1.1], [0, 70, 2150, 390, .45, -.48],
    [3, 85, 195, 62, .82], [8, 106, 825, 166, .32, .66],
    [0, 29, 0, 4800, .65, .2]
  ],
  'cab-arc': [
    [0, 52, 1190, 3190, .9, -.45, 2], [2, 59, 1830, 570, .72, .25],
    [22, 56, 1540, 2660, .75, .67], [0, 43, 0, 6300, .88, .3]
  ],
  'cab-nova': [
    [0, 388, 285, 47, 1.18, 0, 4.5], [0, 124, 890, 131, .83, -.22],
    [0, 83, 0, 3900, 1.1, .4], [18, 184, 0, 770, .95, -.53],
    [46, 275, 525, 1190, .26, .65], [64, 240, 177, 62, .55]
  ],
  'cab-blast': [
    // Glass, a low pressure wave, then scattered panels ringing out.
    [0, 128, 0, 7800, 1.23, -.4], [6, 180, 0, 4100, 1.16, .56],
    [1, 640, 145, 39, 1.25, 0, 4], [12, 935, 0, 255, 1.15, -.26, 4],
    [71, 725, 0, 395, .85, .52], [119, 167, 0, 2170, .81, -.83],
    [126, 592, 1560, 1430, .27, -.65], [203, 310, 2480, 2220, .21, .75],
    [326, 147, 0, 3260, .38, .81], [428, 386, 718, 694, .18, .57]
  ],
  'cab-hit': [
    [0, 113, 2460, 1850, .72, .4], [2, 138, 3710, 3440, .52, -.45],
    [0, 34, 0, 8100, 1.06], [4, 45, 490, 201, .67]
  ],
  'cab-impact': [
    [0, 249, 181, 67, 1.08], [0, 197, 0, 960, 1.45, -.34],
    [31, 132, 0, 3060, 1.12, .68], [53, 320, 571, 406, .5, .34],
    [94, 181, 0, 1240, .62, -.74], [107, 251, 232, 163, .49, -.4]
  ],
  'cab-incoming': [
    [0, 121, 887, 455, .88, -.54, 2], [2, 118, 1331, 681, .51, -.24],
    [113, 152, 693, 334, .95, .52, 2], [116, 149, 1039, 501, .57, .28]
  ],
  'cab-pickup': [
    [0, 590, 1319, 1319, .87, -.17, 4], [0, 287, 3522, 3515, .35, .43],
    [5, 399, 1324, 1324, .42, .61], [0, 27, 0, 3300, .4]
  ],
  'cab-paid': [
    [0, 58, 0, 2960, .92, -.33], [0, 111, 659, 659, .82, -.55, 2],
    [63, 115, 988, 988, .85, .1, 2], [126, 306, 1319, 1319, .88, .37],
    [127, 213, 1976, 1976, .48, -.52], [145, 256, 2637, 2637, .24, .6]
  ],
  'cab-fit': [
    [0, 103, 0, 1480, 1.23, -.47], [0, 76, 523, 139, .94, -.2],
    [56, 284, 141, 594, .67, 0, 1.2], [59, 244, 287, 1188, .43, .52, 1.4],
    [274, 89, 0, 2370, 1.13, .5], [278, 173, 1490, 1480, .53, -.42]
  ]
};
export const SHIFT_EFFECTS = Object.freeze(Object.keys(layers));
const frames = ms => Math.round(ms * RATE / 1000);

// One interleaved stereo buffer per event, independent of the number of
// layers. The caller owns playback, caching and the effects volume control.
export function shiftEffect(id) {
  if (!SHIFT_EFFECTS.includes(id)) throw RangeError('Unknown cab effect');
  const duration = Math.max(...layers[id].map(([delay, length]) => delay + length));
  const pcm = new Float32Array(2 * frames(duration));
  for (const [delay, length, from, to, level, pan = 0, decay = 3] of layers[id]) {
    const start = frames(delay), count = frames(length);
    const left = Math.sqrt(1 - pan), right = Math.sqrt(1 + pan);
    const alpha = 1 - Math.exp(-2 * Math.PI * to / RATE);
    const noiseGain = 1 / (128 * Math.sqrt(alpha));
    let phase = 0, filtered = 0, noise;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      let sample;
      if (from) {
        phase += (to + (from - to) * (1 - t) ** 3) * 2 * Math.PI / RATE;
        sample = Math.sin(phase);
      } else {
        // Regenerate instead of looping the same short block in long tails.
        if (i % 4096 === 0) noise = makeChipWave({wave:'noise', frames:4096,
          seed:2096 + to * 4093 + length * 33 + delay + i});
        filtered += alpha * (noise[i % 4096] * noiseGain - filtered);
        sample = filtered;
      }
      const edge = Math.min(1, i / frames(1), (count - 1 - i) / frames(5));
      const value = sample * level * edge * Math.exp(-decay * t);
      const index = 2 * (start + i);
      pcm[index] += value * left;
      pcm[index + 1] += value * right;
    }
  }
  // Gentle saturation keeps attacks distinct, with space for eight voices,
  // the engine and the street score even at full slider levels.
  for (let i = 0; i < pcm.length; i++) pcm[i] = .068 * Math.tanh(1.7 * pcm[i]);
  return pcm;
}
