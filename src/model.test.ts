import { describe, expect, it } from 'vitest';
import {
  TEMPLATES,
  finishWorkout,
  initialData,
  localDateKey,
  makeExercise,
  makeSet,
  makeWorkout,
  parseData,
  remainingSeconds,
  startRest,
  stats,
  validSet,
  weekDays,
} from './model';

describe('rest timer across suspended tabs and reloads', () => {
  it('derives time from a deadline instead of counting browser ticks', () => {
    const timer = startRest(90, 1000);
    expect(remainingSeconds(timer, 41500)).toBe(50);
    expect(remainingSeconds(timer, 125000)).toBe(0);
    expect(remainingSeconds(JSON.parse(JSON.stringify(timer)), 81000)).toBe(10);
  });
  it('keeps paused time fixed even when the clock advances', () => {
    expect(
      remainingSeconds({ ...startRest(90), endAt: null, remaining: 43 }, Date.now() + 100000),
    ).toBe(43);
  });
});

describe('training records', () => {
  it('rejects invalid entries while allowing bodyweight and decimal weights', () => {
    const set = makeSet();
    expect(validSet({ ...set, weight: '0', reps: '12' })).toBe(true);
    expect(validSet({ ...set, weight: '12.5', reps: '8' })).toBe(true);
    for (const weight of ['', '-1', 'Infinity', 'NaN', '1501'])
      expect(validSet({ ...set, weight })).toBe(false);
    for (const reps of ['', '0', '-1', '2.5', '201'])
      expect(validSet({ ...set, reps })).toBe(false);
  });
  it('saves only completed valid sets, clears the active session and timer, and totals volume', () => {
    const data = initialData();
    data.active = makeWorkout(TEMPLATES[0], [], 1000);
    data.active.exercises[0].sets[0] = { ...makeSet(), weight: '42.5', reps: '8', done: true };
    data.active.exercises[0].sets[1] = { ...makeSet(), weight: '40', reps: '10', done: true };
    data.rest = startRest(90, 1000);
    const result = finishWorkout(data, 601000);
    expect(result.active).toBeNull();
    expect(result.rest.active).toBe(false);
    expect(result.history).toHaveLength(1);
    expect(result.history[0].exercises).toHaveLength(1);
    expect(stats(result.history[0])).toEqual({ done: 2, total: 2, volume: 740 });
    expect(finishWorkout(result, 700000).history).toHaveLength(1);
  });
  it('does not create empty training records', () => {
    const data = { ...initialData(), active: makeWorkout(TEMPLATES[0], []) };
    expect(finishWorkout(data)).toBe(data);
  });
  it('uses the latest completed weights without marking new sets as complete', () => {
    const data = initialData();
    data.active = makeWorkout(TEMPLATES[0], [], 1000);
    data.active.exercises[0].sets[0] = { ...makeSet(), weight: '42.5', reps: '8', done: true };
    const result = finishWorkout(data, 2000);
    const exercise = makeExercise('杠铃卧推', result.history);
    expect(exercise.sets[0]).toMatchObject({ weight: '42.5', reps: '8', done: false });
    expect(exercise.id).not.toBe(result.history[0].exercises[0].id);
  });
});

describe('backups and dates', () => {
  it('round-trips active drafts including empty input values', () => {
    const data = { ...initialData(), active: makeWorkout(TEMPLATES[0], [], 1000) };
    data.active.exercises[0].sets[0].weight = '';
    expect(parseData(JSON.stringify(data))).toEqual(data);
  });
  it('rejects malformed backups and invalid completed records', () => {
    expect(() => parseData('{}')).toThrow();
    const data = { ...initialData(), active: makeWorkout(TEMPLATES[0], [], 1000) };
    data.active.exercises[0].sets[0] = { ...makeSet(), weight: '-3', done: true };
    expect(() => parseData(JSON.stringify(data))).toThrow();
    expect(() =>
      parseData(JSON.stringify({ ...initialData(), rest: { ...startRest(90), duration: null } })),
    ).toThrow();
  });
  it('creates Monday-to-Sunday local calendar days across month boundaries', () => {
    const days = weekDays(new Date(2026, 10, 1, 22).getTime());
    expect(localDateKey(days[0])).toBe('2026-10-26');
    expect(localDateKey(days[6])).toBe('2026-11-1');
    expect(days.every((d) => new Date(d).getHours() === 0)).toBe(true);
  });
});
