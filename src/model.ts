export interface SetRecord {
  id: string;
  weight: string;
  reps: string;
  done: boolean;
}
export interface Exercise {
  id: string;
  name: string;
  muscle: string;
  sets: SetRecord[];
}
export interface Workout {
  id: string;
  title: string;
  startedAt: number;
  exercises: Exercise[];
}
export interface CompletedWorkout extends Workout {
  finishedAt: number;
}
export interface RestTimer {
  endAt: number | null;
  remaining: number;
  duration: number;
  active: boolean;
}
export interface AppData {
  version: 1;
  active: Workout | null;
  history: CompletedWorkout[];
  rest: RestTimer;
  preferences: { restSeconds: number; sound: boolean };
}
export interface Template {
  id: string;
  title: string;
  english: string;
  subtitle: string;
  muscles: string;
  minutes: number;
  exercises: string[];
  color: string;
}
export const STORAGE_KEY = 'klimo-spotter-v1';
export const uid = () =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) =>
        value.toString(16).padStart(2, '0'),
      ).join('');
export const CATALOG = [
  { name: '杠铃卧推', muscle: '胸部', equipment: '杠铃' },
  { name: '上斜哑铃卧推', muscle: '胸部', equipment: '哑铃' },
  { name: '绳索夹胸', muscle: '胸部', equipment: '器械' },
  { name: '俯卧撑', muscle: '胸部', equipment: '自重' },
  { name: '坐姿哑铃推举', muscle: '肩部', equipment: '哑铃' },
  { name: '哑铃侧平举', muscle: '肩部', equipment: '哑铃' },
  { name: '绳索下压', muscle: '手臂', equipment: '器械' },
  { name: '哑铃弯举', muscle: '手臂', equipment: '哑铃' },
  { name: '高位下拉', muscle: '背部', equipment: '器械' },
  { name: '坐姿划船', muscle: '背部', equipment: '器械' },
  { name: '引体向上', muscle: '背部', equipment: '自重' },
  { name: '杠铃划船', muscle: '背部', equipment: '杠铃' },
  { name: '杠铃深蹲', muscle: '腿部', equipment: '杠铃' },
  { name: '罗马尼亚硬拉', muscle: '腿部', equipment: '杠铃' },
  { name: '坐姿腿举', muscle: '腿部', equipment: '器械' },
  { name: '腿弯举', muscle: '腿部', equipment: '器械' },
  { name: '保加利亚分腿蹲', muscle: '腿部', equipment: '哑铃' },
  { name: '卷腹', muscle: '核心', equipment: '自重' },
];
export const TEMPLATES: Template[] = [
  {
    id: 'push',
    title: '上肢推',
    english: 'PUSH DAY',
    subtitle: '每一次推起，都向前一点',
    muscles: '胸部 · 肩部 · 三头',
    minutes: 45,
    exercises: ['杠铃卧推', '上斜哑铃卧推', '坐姿哑铃推举', '绳索下压'],
    color: 'lime',
  },
  {
    id: 'pull',
    title: '上肢拉',
    english: 'PULL DAY',
    subtitle: '稳稳拉起自己的节奏',
    muscles: '背部 · 二头',
    minutes: 45,
    exercises: ['高位下拉', '坐姿划船', '杠铃划船', '哑铃弯举'],
    color: 'lilac',
  },
  {
    id: 'legs',
    title: '下肢训练',
    english: 'LEG DAY',
    subtitle: '把力量，扎进每一步',
    muscles: '腿部 · 臀部 · 核心',
    minutes: 50,
    exercises: ['杠铃深蹲', '罗马尼亚硬拉', '腿弯举', '卷腹'],
    color: 'peach',
  },
];
export const emptyRest = (): RestTimer => ({
  endAt: null,
  remaining: 0,
  duration: 90,
  active: false,
});
export const initialData = (): AppData => ({
  version: 1,
  active: null,
  history: [],
  rest: emptyRest(),
  preferences: { restSeconds: 90, sound: true },
});
export function makeSet(previous?: SetRecord): SetRecord {
  return { id: uid(), weight: previous?.weight ?? '0', reps: previous?.reps ?? '10', done: false };
}
export function makeExercise(name: string, history: CompletedWorkout[], muscle?: string): Exercise {
  const last = [...history]
    .sort((a, b) => b.finishedAt - a.finishedAt)
    .flatMap((w) => w.exercises)
    .find((e) => e.name === name && e.sets.some((s) => s.done));
  const done = last?.sets.filter((s) => s.done);
  return {
    id: uid(),
    name,
    muscle: muscle ?? CATALOG.find((e) => e.name === name)?.muscle ?? '自定义',
    sets: Array.from({ length: 3 }, (_, i) => makeSet(done?.[i] ?? done?.[0])),
  };
}
export function makeWorkout(
  template: Template | null,
  history: CompletedWorkout[],
  now = Date.now(),
): Workout {
  return {
    id: uid(),
    title: template?.title ?? '自由训练',
    startedAt: now,
    exercises: template?.exercises.map((name) => makeExercise(name, history)) ?? [],
  };
}
export function validSet(set: SetRecord): boolean {
  const weight = Number(set.weight),
    reps = Number(set.reps);
  return (
    set.weight.trim() !== '' &&
    set.reps.trim() !== '' &&
    Number.isFinite(weight) &&
    weight >= 0 &&
    weight <= 1500 &&
    Number.isInteger(reps) &&
    reps >= 1 &&
    reps <= 200
  );
}
export function stats(workout: Workout | null) {
  const sets = workout?.exercises.flatMap((e) => e.sets) ?? [];
  const done = sets.filter((s) => s.done && validSet(s));
  return {
    total: sets.length,
    done: done.length,
    volume: done.reduce((sum, s) => sum + Number(s.weight) * Number(s.reps), 0),
  };
}
export function remainingSeconds(timer: RestTimer, now = Date.now()): number {
  if (!timer.active) return 0;
  return timer.endAt === null
    ? timer.remaining
    : Math.max(0, Math.ceil((timer.endAt - now) / 1000));
}
export function startRest(seconds: number, now = Date.now()): RestTimer {
  return { endAt: now + seconds * 1000, duration: seconds, remaining: seconds, active: true };
}
export function finishWorkout(data: AppData, now = Date.now()): AppData {
  if (!data.active || stats(data.active).done === 0) return data;
  const workout: CompletedWorkout = {
    ...data.active,
    finishedAt: Math.max(now, data.active.startedAt),
    exercises: data.active.exercises
      .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done && validSet(s)) }))
      .filter((e) => e.sets.length > 0),
  };
  return { ...data, active: null, rest: emptyRest(), history: [workout, ...data.history] };
}
export function durationLabel(seconds: number): string {
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 60)
    .toString()
    .padStart(2, '0')}:${(value % 60).toString().padStart(2, '0')}`;
}
export function localDateKey(time: number): string {
  const date = new Date(time);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}
export function weekDays(now: number): number[] {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(date.getDate() + i);
    return date.getTime();
  });
}
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function text(value: unknown, max = 100): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}
function timestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 8.64e15;
}
function validWorkout(value: unknown, completed: boolean): boolean {
  if (
    !isObject(value) ||
    !text(value.id) ||
    !text(value.title) ||
    !timestamp(value.startedAt) ||
    !Array.isArray(value.exercises) ||
    value.exercises.length > 100
  )
    return false;
  if (
    completed &&
    (!timestamp(value.finishedAt) ||
      value.finishedAt < value.startedAt ||
      value.exercises.length === 0)
  )
    return false;
  const exerciseIds = new Set<string>();
  for (const exercise of value.exercises) {
    if (
      !isObject(exercise) ||
      !text(exercise.id) ||
      exerciseIds.has(exercise.id) ||
      !text(exercise.name) ||
      !text(exercise.muscle) ||
      !Array.isArray(exercise.sets) ||
      exercise.sets.length > 100
    )
      return false;
    if (completed && exercise.sets.length === 0) return false;
    exerciseIds.add(exercise.id);
    const setIds = new Set<string>();
    for (const set of exercise.sets) {
      if (
        !isObject(set) ||
        !text(set.id) ||
        setIds.has(set.id) ||
        typeof set.weight !== 'string' ||
        set.weight.length > 20 ||
        typeof set.reps !== 'string' ||
        set.reps.length > 20 ||
        typeof set.done !== 'boolean'
      )
        return false;
      if ((completed && !set.done) || (set.done && !validSet(set as unknown as SetRecord)))
        return false;
      setIds.add(set.id);
    }
  }
  return true;
}
export function parseData(raw: string): AppData {
  const value: unknown = JSON.parse(raw);
  if (
    !isObject(value) ||
    value.version !== 1 ||
    (value.active !== null && !validWorkout(value.active, false)) ||
    !Array.isArray(value.history) ||
    value.history.length > 10000 ||
    !value.history.every((w) => validWorkout(w, true))
  )
    throw new Error('不是有效的 Klimo 备份文件');
  const historyIds = value.history.map((w) => w.id);
  if (new Set(historyIds).size !== historyIds.length) throw new Error('备份中存在重复训练记录');
  const prefs = value.preferences;
  const rest = value.rest;
  if (
    !isObject(prefs) ||
    !Number.isInteger(prefs.restSeconds) ||
    Number(prefs.restSeconds) < 15 ||
    Number(prefs.restSeconds) > 600 ||
    typeof prefs.sound !== 'boolean'
  )
    throw new Error('备份中的偏好设置无效');
  if (
    !isObject(rest) ||
    typeof rest.active !== 'boolean' ||
    (rest.endAt !== null && !timestamp(rest.endAt)) ||
    !Number.isInteger(rest.duration) ||
    Number(rest.duration) < 15 ||
    Number(rest.duration) > 600 ||
    !Number.isInteger(rest.remaining) ||
    Number(rest.remaining) < 0 ||
    Number(rest.remaining) > 600
  )
    throw new Error('备份中的计时数据无效');
  if (rest.active && value.active === null) throw new Error('休息计时缺少对应的训练');
  value.history.sort((a, b) => b.finishedAt - a.finishedAt);
  return value as unknown as AppData;
}
