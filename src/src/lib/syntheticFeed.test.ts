import { describe, expect, it } from 'vitest';
import { SyntheticFeed } from './syntheticFeed';

describe('synthetic live feed', () => {
  const clip = Float32Array.from({ length: 100 }, (_, i) => i);

  it('returns the samples just behind the playback position, looping the clip', () => {
    let now = 0;
    const feed = new SyntheticFeed(clip, 100, () => now);
    now = 500; // 0.5 s at 100 Hz = 50 samples in
    expect(Array.from(feed.latest(3))).toEqual([47, 48, 49]);
    now = 1200; // wrapped once: position 120 -> index 20
    expect(Array.from(feed.latest(2))).toEqual([18, 19]);
  });

  it('wraps backwards past the start of the clip and reports a full ring', () => {
    const feed = new SyntheticFeed(clip, 100, () => 0);
    expect(Array.from(feed.latest(3))).toEqual([97, 98, 99]);
    expect(feed.ringFilled()).toBe(feed.ring.length);
    expect(feed.latest(feed.ring.length + 10).length).toBe(feed.ring.length);
  });
});
