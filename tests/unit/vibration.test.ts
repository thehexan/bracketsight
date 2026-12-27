import { describe, expect, it } from 'vitest';
import { effect, judge, judgeTriggers, triggerEffect } from '../../src/lib/engine/vibration.ts';
import { price } from '../../src/lib/engine/price.ts';

describe('vibration', () => {
  it('runs one motor at a time and never asks for more than the hardware range', () => {
    expect(effect('strong', 1)).toMatchObject({ strongMagnitude: 1, weakMagnitude: 0 });
    expect(effect('weak', 0.5)).toMatchObject({ strongMagnitude: 0, weakMagnitude: 0.5 });
    expect(effect('both', 9, 60_000)).toMatchObject({ strongMagnitude: 1, weakMagnitude: 1, duration: 2000 });
  });
  it('gives no verdict before both motors were judged', () => {
    expect(judge({}).tone).toBe('none');
    expect(judge({ strong: 'left' }).tone).toBe('none');
  });
  it('blames a motor only when the other one works', () => {
    expect(judge({ strong: 'nowhere', weak: 'right' })).toMatchObject({
      tone: 'fault',
      title: 'The low, heavy motor was not felt',
    });
    expect(judge({ strong: 'left', weak: 'nowhere' }).title).toContain('high, light');
    expect(judge({ strong: 'nowhere', weak: 'nowhere' })).toMatchObject({
      tone: 'warn',
      title: 'Neither motor was felt',
    });
  });
  it('says healthy only after the strength steps', () => {
    expect(judge({ strong: 'left', weak: 'both' }).tone).toBe('none');
    expect(judge({ strong: 'left', weak: 'both', steps: 'yes' }).tone).toBe('ok');
    expect(judge({ strong: 'left', weak: 'both', steps: 'no' }).tone).toBe('warn');
  });
});
describe('trigger vibration', () => {
  it('runs one trigger and leaves the handles still', () => {
    expect(triggerEffect('left')).toMatchObject({
      leftTrigger: 1,
      rightTrigger: 0,
      strongMagnitude: 0,
      weakMagnitude: 0,
    });
  });
  it('says nothing when the triggers were not tested, and names the silent one when they were', () => {
    expect(judgeTriggers({ strong: 'left' })).toBeNull();
    expect(judgeTriggers({ triggers: { left: 'yes' } })).toBeNull();
    expect(judgeTriggers({ triggers: { left: 'yes', right: 'yes' } })?.tone).toBe('ok');
    expect(judgeTriggers({ triggers: { left: 'yes', right: 'no' } })?.title).toBe('The right trigger was not felt');
    expect(judgeTriggers({ triggers: { left: 'no', right: 'no' } })?.tone).toBe('warn');
  });
});

describe('prices', () => {
  it.each([
    ['45', 45],
    ['45.50', 45.5],
    ['45,50', 45.5],
    ['$45', 45],
    ['45 €', 45],
    ['Rs 900', 900],
  ])('reads %s', (t, n) => expect(price(t)).toBe(n));
  it.each(['', 'free', '-5', '\u22125', '5-', '-5x9', '<b>9</b>', '12.345', '1e9'])('refuses %s', (t) =>
    expect(price(t)).toBeNull(),
  );
});
