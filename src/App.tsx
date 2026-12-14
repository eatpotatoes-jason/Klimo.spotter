import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Clock3,
  CloudOff,
  Dumbbell,
  Flame,
  History,
  LayoutGrid,
  Maximize2,
  Minus,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Target,
  Timer,
  Trash2,
  TrendingUp,
  Upload,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  CATALOG,
  STORAGE_KEY,
  TEMPLATES,
  durationLabel,
  emptyRest,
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
  type AppData,
  type CompletedWorkout,
  type Exercise,
  type Template,
} from './model';

type Page = 'train' | 'plans' | 'history' | 'settings';
type Modal =
  | { type: 'add' }
  | { type: 'finish' }
  | { type: 'cancel' }
  | { type: 'timer' }
  | { type: 'summary'; workout: CompletedWorkout }
  | { type: 'delete'; id: string }
  | { type: 'remove'; exercise: Exercise }
  | { type: 'import'; data: AppData }
  | null;
const number = (value: number) =>
  new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(value);
const dateText = (time: number) =>
  new Date(time).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' });
const icons = { train: LayoutGrid, plans: ClipboardList, history: History, settings: Settings2 };
const pageNames: Record<Page, string> = {
  train: '开始训练',
  plans: '训练计划',
  history: '训练历史',
  settings: '偏好设置',
};

function loadData() {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    return { data: raw ? parseData(raw) : initialData(), error: '', raw: null };
  } catch {
    return {
      data: initialData(),
      error: '暂时无法读取本机记录。原数据不会被覆盖，请先在设置中导出可恢复的数据。',
      raw,
    };
  }
}

function ModalShell({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? 'wide' : ''}`}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      aria-label={title}
    >
      <div className="modal-inner">
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="icon-button" onClick={close} aria-label="关闭弹窗">
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <Dumbbell size={23} strokeWidth={2.6} />
      </span>
      <span>
        klimo<span className="brand-dot">.</span>
        <small>SPOTTER</small>
      </span>
    </div>
  );
}

function WorkoutSummary({ workout }: { workout: CompletedWorkout }) {
  const s = stats(workout);
  return (
    <>
      <div className="summary-banner">
        <div className="success-icon">
          <Check size={32} />
        </div>
        <span className="eyebrow">ONE SESSION STRONGER</span>
        <h3>每一组，都算数。</h3>
        <p>
          {dateText(workout.finishedAt)} · {workout.title}
        </p>
      </div>
      <div className="summary-stats">
        <div>
          <strong>
            {Math.max(1, Math.round((workout.finishedAt - workout.startedAt) / 60000))}
            <small>分钟</small>
          </strong>
          <span>训练时长</span>
        </div>
        <div>
          <strong>
            {s.done}
            <small>组</small>
          </strong>
          <span>完成组数</span>
        </div>
        <div>
          <strong>
            {number(s.volume)}
            <small>kg</small>
          </strong>
          <span>训练容量</span>
        </div>
      </div>
      <div className="summary-exercises">
        {workout.exercises.map((e) => (
          <div key={e.id}>
            <div>
              <Dumbbell size={17} />
              <strong>{e.name}</strong>
            </div>
            <p>{e.sets.map((s) => `${s.weight} kg × ${s.reps}`).join(' / ')}</p>
          </div>
        ))}
      </div>
    </>
  );
}

export default function App() {
  const [boot] = useState(loadData);
  const [data, setData] = useState(boot.data);
  const [storageError, setStorageError] = useState(boot.error);
  const canSave = useRef(!boot.error);
  const [page, setPage] = useState<Page>('train');
  const [modal, setModal] = useState<Modal>(null);
  const [now, setNow] = useState(Date.now());
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState('全部');
  const [customName, setCustomName] = useState('');
  const [invalidRow, setInvalidRow] = useState('');
  const audio = useRef<AudioContext | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const previousRemaining = useRef(remainingSeconds(data.rest));
  const importToken = useRef(0);

  const active = data.active;
  const s = stats(active);
  const restRemaining = remainingSeconds(data.rest, now);
  const days = weekDays(now);
  const thisWeek = data.history.filter(
    (w) =>
      w.finishedAt >= days[0] &&
      w.finishedAt <
        (() => {
          const end = new Date(days[6]);
          end.setDate(end.getDate() + 1);
          return end.getTime();
        })(),
  );
  const weekVolume = thisWeek.reduce((sum, w) => sum + stats(w).volume, 0);
  const totalSets = data.history.reduce((sum, w) => sum + stats(w).done, 0);

  useEffect(() => {
    if (!canSave.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      setStorageError('');
    } catch {
      setStorageError('本机存储空间不足或不可用。本次改动尚未保存，请到设置中导出备份。');
    }
  }, [data]);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue || !canSave.current) return;
      try {
        setData(parseData(event.newValue));
      } catch {
        /* Keep the current usable session. */
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(timeout);
  }, [toast]);
  useEffect(() => {
    if (
      data.rest.active &&
      data.rest.endAt !== null &&
      restRemaining === 0 &&
      previousRemaining.current > 0
    ) {
      setToast('休息结束，准备好下一组了吗？');
      if (data.preferences.sound && audio.current) {
        const context = audio.current;
        void context
          .resume()
          .then(() => {
            for (let i = 0; i < 2; i++) {
              const oscillator = context.createOscillator(),
                gain = context.createGain();
              oscillator.connect(gain);
              gain.connect(context.destination);
              oscillator.frequency.value = i === 0 ? 660 : 880;
              const at = context.currentTime + i * 0.2;
              gain.gain.setValueAtTime(0.12, at);
              gain.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
              oscillator.start(at);
              oscillator.stop(at + 0.17);
            }
          })
          .catch(() => {});
        navigator.vibrate?.([150, 80, 150]);
      }
    }
    previousRemaining.current = restRemaining;
  }, [restRemaining, data.rest.active, data.rest.endAt, data.preferences.sound]);

  function unlockAudio() {
    if (!data.preferences.sound) return;
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume().catch(() => {});
    } catch {
      /* A visual timer is always available. */
    }
  }
  function go(next: Page) {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function start(template: Template | null) {
    if (active) {
      go('train');
      setToast('先完成或结束当前训练，再开始新的训练');
      return;
    }
    unlockAudio();
    setData((d) => ({ ...d, active: makeWorkout(template, d.history), rest: emptyRest() }));
    go('train');
  }
  function editExercise(id: string, update: (exercise: Exercise) => Exercise) {
    setData((d) =>
      d.active
        ? {
            ...d,
            active: {
              ...d.active,
              exercises: d.active.exercises.map((e) => (e.id === id ? update(e) : e)),
            },
          }
        : d,
    );
  }
  function markSet(exerciseId: string, setId: string) {
    const set = active?.exercises
      .find((e) => e.id === exerciseId)
      ?.sets.find((s) => s.id === setId);
    if (!set) return;
    if (!set.done && !validSet(set)) {
      setInvalidRow(set.id);
      setToast('请填写有效重量（0–1500 kg）和次数（1–200）');
      return;
    }
    unlockAudio();
    setInvalidRow('');
    setData((d) =>
      d.active
        ? {
            ...d,
            active: {
              ...d.active,
              exercises: d.active.exercises.map((e) =>
                e.id === exerciseId
                  ? {
                      ...e,
                      sets: e.sets.map((s) => (s.id === setId ? { ...s, done: !s.done } : s)),
                    }
                  : e,
              ),
            },
            rest: set.done ? d.rest : startRest(d.preferences.restSeconds),
          }
        : d,
    );
    setNow(Date.now());
  }
  function addExercise(name: string) {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 60) {
      setToast('动作名称请填写 1–60 个字');
      return;
    }
    if (active && active.exercises.length >= 100) {
      setToast('每次训练最多记录 100 个动作');
      return;
    }
    setData((d) =>
      d.active
        ? {
            ...d,
            active: {
              ...d.active,
              exercises: [...d.active.exercises, makeExercise(trimmed, d.history)],
            },
          }
        : d,
    );
    setToast(`已添加「${trimmed}」`);
    setModal(null);
    setCustomName('');
  }
  function openAdd() {
    setSearch('');
    setMuscle('全部');
    setCustomName('');
    setModal({ type: 'add' });
  }
  function resetTimer(seconds = data.preferences.restSeconds) {
    if (!active) return;
    unlockAudio();
    setData((d) => ({ ...d, rest: startRest(seconds) }));
    setNow(Date.now());
  }
  function pauseTimer() {
    unlockAudio();
    setData((d) => ({
      ...d,
      rest:
        d.rest.endAt === null
          ? { ...d.rest, endAt: Date.now() + d.rest.remaining * 1000 }
          : { ...d.rest, remaining: remainingSeconds(d.rest), endAt: null },
    }));
  }
  function adjustTimer(delta: number) {
    setData((d) => {
      const next = Math.min(600, Math.max(0, remainingSeconds(d.rest) + delta));
      return {
        ...d,
        rest: {
          ...d.rest,
          remaining: next,
          endAt: d.rest.endAt === null ? null : Date.now() + next * 1000,
          duration: Math.max(d.rest.duration, next),
        },
      };
    });
    setNow(Date.now());
  }
  function download(content: string, name: string) {
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function readImport(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setToast('请选择小于 5 MB 的 Klimo JSON 备份');
      return;
    }
    const token = ++importToken.current;
    try {
      const imported = parseData(await file.text());
      if (token === importToken.current) setModal({ type: 'import', data: imported });
    } catch {
      setToast('无法导入：请选择有效的 Klimo JSON 备份文件');
    }
  }

  const timerPanel = (
    <div className="timer-panel">
      <div className="section-label">
        <span>
          <Timer size={17} />
          组间休息
        </span>
        <span className={`tiny-status ${data.rest.active && restRemaining > 0 ? 'on' : ''}`}>
          {!data.rest.active
            ? 'READY'
            : restRemaining === 0
              ? 'LET’S GO'
              : data.rest.endAt === null
                ? 'PAUSED'
                : 'RESTING'}
        </span>
      </div>
      <div
        className={`timer-dial ${data.rest.active && restRemaining === 0 ? 'timer-finished' : ''}`}
      >
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle className="dial-track" cx="100" cy="100" r="90" />
          <circle
            className="dial-progress"
            cx="100"
            cy="100"
            r="90"
            strokeDasharray={565.5}
            strokeDashoffset={
              565.5 * (1 - (data.rest.active ? restRemaining / data.rest.duration : 1))
            }
          />
        </svg>
        <div>
          <span className="timer-number">
            {durationLabel(data.rest.active ? restRemaining : data.preferences.restSeconds)}
          </span>
          <span className="timer-caption">
            {!data.rest.active
              ? '给肌肉一点恢复时间'
              : restRemaining === 0
                ? '恢复完毕 · 继续加油'
                : data.rest.endAt === null
                  ? '计时已暂停'
                  : '深呼吸，为下一组蓄力'}
          </span>
        </div>
      </div>
      {data.rest.active && restRemaining > 0 ? (
        <>
          <div className="timer-actions">
            <button
              className="icon-button"
              onClick={() => adjustTimer(-15)}
              aria-label="减少 15 秒"
            >
              <Minus size={18} />
              <small>15s</small>
            </button>
            <button
              className="round-play"
              onClick={pauseTimer}
              aria-label={data.rest.endAt === null ? '继续计时' : '暂停计时'}
            >
              {data.rest.endAt === null ? (
                <Play size={22} fill="currentColor" />
              ) : (
                <Pause size={22} fill="currentColor" />
              )}
            </button>
            <button className="icon-button" onClick={() => adjustTimer(15)} aria-label="增加 15 秒">
              <Plus size={18} />
              <small>15s</small>
            </button>
          </div>
          <button
            className="text-button skip-button"
            onClick={() => {
              setData((d) => ({ ...d, rest: emptyRest() }));
              if (modal?.type === 'timer') setModal(null);
            }}
          >
            跳过休息 <SkipForward size={14} />
          </button>
        </>
      ) : (
        <>
          <div className="timer-presets">
            {[60, 90, 120].map((seconds) => (
              <button
                key={seconds}
                className={data.preferences.restSeconds === seconds ? 'selected' : ''}
                onClick={() =>
                  setData((d) => ({
                    ...d,
                    preferences: { ...d.preferences, restSeconds: seconds },
                    rest: emptyRest(),
                  }))
                }
              >
                {seconds === 60 ? '1:00' : seconds === 90 ? '1:30' : '2:00'}
              </button>
            ))}
          </div>
          <button
            className="button button-secondary timer-start"
            onClick={() => resetTimer()}
            disabled={!active}
          >
            <Play size={15} />
            {data.rest.active ? '再休息一会' : '开始计时'}
          </button>
        </>
      )}
      <p className="timer-footnote">
        <Zap size={12} />
        完成一组后自动开始计时
      </p>
    </div>
  );

  function templateCard(template: Template, compact = false) {
    return (
      <button
        className={`template-card ${template.color} ${compact ? 'compact' : ''}`}
        key={template.id}
        onClick={() => start(template)}
      >
        <div className="template-top">
          <span className="template-symbol">
            <Dumbbell size={22} />
          </span>
          <ArrowUpRight size={20} />
        </div>
        <span className="eyebrow">{template.english}</span>
        <h3>{template.title}</h3>
        <p>{template.muscles}</p>
        <div className="template-bottom">
          <span>{template.exercises.length} 个动作</span>
          <span>
            <Clock3 size={13} />约 {template.minutes} 分钟
          </span>
        </div>
      </button>
    );
  }

  function exerciseCard(exercise: Exercise, index: number) {
    const previous = data.history.flatMap((w) => w.exercises).find((e) => e.name === exercise.name);
    const completed = exercise.sets.filter((s) => s.done).length;
    return (
      <article
        className={`exercise-card ${completed === exercise.sets.length && completed > 0 ? 'all-done' : ''}`}
        key={exercise.id}
      >
        <header className="exercise-header">
          <div className="exercise-order">{String(index + 1).padStart(2, '0')}</div>
          <div className="exercise-name">
            <h3>{exercise.name}</h3>
            <span>
              {exercise.muscle}
              <i />
              {completed}/{exercise.sets.length} 组完成
            </span>
          </div>
          <button
            className="icon-button"
            onClick={() => setModal({ type: 'remove', exercise })}
            aria-label={`移除${exercise.name}`}
          >
            <MoreHorizontal size={22} />
          </button>
        </header>
        <div className="set-table">
          <div className="set-head">
            <span>组数</span>
            <span>上次记录</span>
            <span>
              重量 <small>kg</small>
            </span>
            <span>次数</span>
            <span>完成</span>
            <span />
          </div>
          {exercise.sets.map((set, i) => (
            <div
              className={`set-row ${set.done ? 'done' : ''} ${invalidRow === set.id ? 'invalid' : ''}`}
              key={set.id}
            >
              <span className="set-index">{i + 1}</span>
              <span className="previous-set">
                {previous?.sets[i] ? `${previous.sets[i].weight} × ${previous.sets[i].reps}` : '—'}
              </span>
              <input
                aria-label={`${exercise.name} 第 ${i + 1} 组重量`}
                type="number"
                inputMode="decimal"
                min="0"
                max="1500"
                step="0.5"
                value={set.weight}
                disabled={set.done}
                onChange={(event) => {
                  setInvalidRow('');
                  editExercise(exercise.id, (e) => ({
                    ...e,
                    sets: e.sets.map((s) =>
                      s.id === set.id ? { ...s, weight: event.target.value } : s,
                    ),
                  }));
                }}
              />
              <input
                aria-label={`${exercise.name} 第 ${i + 1} 组次数`}
                type="number"
                inputMode="numeric"
                min="1"
                max="200"
                step="1"
                value={set.reps}
                disabled={set.done}
                onChange={(event) => {
                  setInvalidRow('');
                  editExercise(exercise.id, (e) => ({
                    ...e,
                    sets: e.sets.map((s) =>
                      s.id === set.id ? { ...s, reps: event.target.value } : s,
                    ),
                  }));
                }}
              />
              <button
                className="check-set"
                aria-label={`${set.done ? '撤销' : '完成'}${exercise.name}第 ${i + 1} 组`}
                aria-pressed={set.done}
                onClick={() => markSet(exercise.id, set.id)}
              >
                <Check size={19} strokeWidth={2.6} />
              </button>
              <button
                className="remove-set"
                disabled={set.done || exercise.sets.length === 1}
                aria-label={`删除${exercise.name}第 ${i + 1} 组`}
                onClick={() =>
                  editExercise(exercise.id, (e) => ({
                    ...e,
                    sets: e.sets.filter((s) => s.id !== set.id),
                  }))
                }
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
        <button
          className="add-set"
          disabled={exercise.sets.length >= 100}
          onClick={() =>
            editExercise(exercise.id, (e) => ({ ...e, sets: [...e.sets, makeSet(e.sets.at(-1))] }))
          }
        >
          <Plus size={15} />
          添加一组
        </button>
      </article>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand-link"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            go('train');
          }}
          aria-label="Klimo 首页"
        >
          <Brand />
        </a>
        <span className="nav-caption">YOUR TRAINING SPACE</span>
        <nav>
          {(Object.keys(pageNames) as Page[]).map((key) => {
            const Icon = icons[key];
            return (
              <button
                key={key}
                className={`nav-item ${page === key ? 'active' : ''}`}
                onClick={() => go(key)}
              >
                <Icon size={20} />
                <span>{pageNames[key]}</span>
                {key === 'train' && active && <span className="live-dot" />}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="little-spark">
              <Sparkles size={18} />
            </span>
            <p>
              让每一次坚持，
              <br />
              都有迹可循。
            </p>
            <span>SHOW UP. GET STRONGER.</span>
          </div>
          <div className="local-profile">
            <div className="avatar">K</div>
            <div>
              <strong>我的训练空间</strong>
              <span>
                <ShieldCheck size={12} />
                数据仅保存在本机
              </span>
            </div>
          </div>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="desktop-breadcrumb">
            我的空间 <ChevronRight size={13} />
            <strong>{pageNames[page]}</strong>
          </div>
          <div className="mobile-brand">
            <Brand />
          </div>
          <div className="topbar-right">
            <span className="today-date">
              <CalendarDays size={15} />
              {dateText(now)}，{new Date(now).toLocaleDateString('zh-CN', { weekday: 'long' })}
            </span>
            <span className="local-badge">
              <span />
              本机保存
            </span>
            <button
              className="avatar avatar-small"
              onClick={() => go('settings')}
              aria-label="打开偏好设置"
            >
              K
            </button>
          </div>
        </header>
        <main>
          {storageError && (
            <div className="storage-warning" role="alert">
              <CloudOff size={20} />
              <span>{storageError}</span>
              <button onClick={() => go('settings')}>前往设置</button>
            </div>
          )}
          {page === 'train' && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">LET’S MAKE IT COUNT</span>
                  <h1>
                    {active ? '保持节奏，继续加油' : '今天，也为自己练一场'}
                    <span className="heading-period">.</span>
                  </h1>
                  <p>
                    {active
                      ? '专注当下这一组，剩下的交给 Klimo。'
                      : '不必比别人更强，只要比昨天的自己更进一步。'}
                  </p>
                </div>
                <div className="heading-tag">
                  <span className="live-dot" />
                  {active ? '训练进行中' : '随时准备出发'}
                </div>
              </div>
              <div className="dashboard-grid">
                <div className="primary-column">
                  <section className={`hero ${active ? 'hero-active' : ''}`}>
                    <div className="hero-content">
                      <div className="hero-kicker">
                        <span />
                        {active ? 'WORKOUT IN PROGRESS' : 'YOUR NEXT GOOD SESSION'}
                      </div>
                      <h2>
                        {active ? (
                          active.title
                        ) : (
                          <>
                            练得专注。
                            <br />
                            进步有迹可循。
                          </>
                        )}
                      </h2>
                      <p>
                        {active
                          ? `${active.exercises.length} 个动作 · 已完成 ${s.done} / ${s.total} 组`
                          : '记录每一组，找到属于你的训练节奏。'}
                      </p>
                      {active ? (
                        <div className="session-clock">
                          <Clock3 size={19} />
                          <span>{durationLabel((now - active.startedAt) / 1000)}</span>
                          <span className="clock-label">训练时长</span>
                        </div>
                      ) : (
                        <button
                          className="button button-primary hero-start"
                          onClick={() => start(TEMPLATES[0])}
                        >
                          <Play size={17} fill="currentColor" />
                          开始今日训练
                          <ArrowUpRight size={19} />
                        </button>
                      )}
                      <span className="hero-bottom-label">
                        {active ? 'ONE REP AT A TIME.' : '从上肢推开始，或选择下方的训练计划'}
                      </span>
                    </div>
                    <div className="hero-art" aria-hidden="true">
                      <div className="orbit orbit-outer" />
                      <div className="orbit orbit-middle" />
                      <div className="orbit orbit-inner" />
                      <div className="orbit-core">
                        <Dumbbell size={72} strokeWidth={1.35} />
                      </div>
                      <span className="orbit-label label-top">STRONGER</span>
                      <span className="orbit-label label-bottom">EVERY DAY</span>
                      <div className="orbit-star">✳</div>
                    </div>
                  </section>

                  {active ? (
                    <>
                      <div className="session-stats">
                        <div>
                          <span>
                            <Check size={14} />
                            完成组数
                          </span>
                          <strong>
                            {s.done}
                            <small> / {s.total}</small>
                          </strong>
                        </div>
                        <div>
                          <span>
                            <Dumbbell size={14} />
                            训练容量
                          </span>
                          <strong>
                            {number(s.volume)}
                            <small> kg</small>
                          </strong>
                        </div>
                        <div>
                          <span>
                            <Target size={14} />
                            训练进度
                          </span>
                          <strong>
                            {s.total ? Math.round((s.done / s.total) * 100) : 0}
                            <small> %</small>
                          </strong>
                        </div>
                      </div>
                      <div className="section-heading">
                        <h2>
                          今日动作 <span className="count-label">{active.exercises.length}</span>
                        </h2>
                        <button className="text-button" onClick={openAdd}>
                          <Plus size={17} />
                          添加动作
                        </button>
                      </div>
                      {active.exercises.length === 0 ? (
                        <div className="empty-state exercise-empty">
                          <Dumbbell size={32} />
                          <h3>从你的第一个动作开始</h3>
                          <p>在动作库中选择，或添加自己的动作。</p>
                          <button className="button button-primary" onClick={openAdd}>
                            <Plus size={17} />
                            添加动作
                          </button>
                        </div>
                      ) : (
                        <div className="exercise-list">{active.exercises.map(exerciseCard)}</div>
                      )}
                      <div className="workout-bottom">
                        <button className="button button-secondary" onClick={openAdd}>
                          <Plus size={17} />
                          添加动作
                        </button>
                        <button
                          className="button button-primary"
                          disabled={s.done === 0}
                          onClick={() => setModal({ type: 'finish' })}
                        >
                          <Check size={18} />
                          完成训练
                        </button>
                      </div>
                      <div className="workout-footnote">
                        <span>重量为 0 表示自重训练 · kg 为每组记录的负重</span>
                        <button
                          className="text-button muted"
                          onClick={() => setModal({ type: 'cancel' })}
                        >
                          放弃本次训练
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="section-heading">
                        <h2>选一个计划，马上开练</h2>
                        <button className="text-button" onClick={() => go('plans')}>
                          全部计划
                          <ArrowRight size={15} />
                        </button>
                      </div>
                      <div className="template-grid">
                        {TEMPLATES.map((t) => templateCard(t, true))}
                      </div>
                      <button className="freestyle-card" onClick={() => start(null)}>
                        <span className="freestyle-icon">
                          <Plus size={22} />
                        </span>
                        <div>
                          <h3>跟着自己的节奏练</h3>
                          <p>自由训练，自己安排今天的动作</p>
                        </div>
                        <ArrowUpRight size={21} />
                      </button>
                      <div className="section-heading recent-heading">
                        <h2>最近一次训练</h2>
                        {data.history.length > 0 && (
                          <button className="text-button" onClick={() => go('history')}>
                            查看全部
                            <ArrowRight size={15} />
                          </button>
                        )}
                      </div>
                      {data.history.length > 0 ? (
                        <button
                          className="recent-workout"
                          onClick={() => setModal({ type: 'summary', workout: data.history[0] })}
                        >
                          <span className="recent-icon">
                            <Activity size={24} />
                          </span>
                          <div>
                            <h3>{data.history[0].title}</h3>
                            <p>
                              {dateText(data.history[0].finishedAt)} · {stats(data.history[0]).done}{' '}
                              组 · {number(stats(data.history[0]).volume)} kg
                            </p>
                          </div>
                          <ChevronRight size={18} />
                        </button>
                      ) : (
                        <div className="empty-recent">
                          <span>
                            <History size={22} />
                          </span>
                          <div>
                            <h3>你的第一条训练记录，等你来写</h3>
                            <p>完成一次训练后，就能在这里回顾。</p>
                          </div>
                          <span className="mini-line">
                            <i />
                            <i />
                            <i />
                            <i />
                            <i />
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
                <aside className="secondary-column">
                  <section className="week-panel">
                    <div className="section-label">
                      <span>本周小目标</span>
                      <TrendingUp size={17} />
                    </div>
                    <div className="week-number">
                      <strong>{thisWeek.length}</strong>
                      <span>
                        次训练<span className="week-cheer">每一次到场，都值得肯定</span>
                      </span>
                    </div>
                    <div className="week-strip">
                      {days.map((day, i) => {
                        const trained = data.history.some(
                          (w) => localDateKey(w.finishedAt) === localDateKey(day),
                        );
                        const today = localDateKey(day) === localDateKey(now);
                        return (
                          <div
                            key={day}
                            className={`${trained ? 'trained' : ''} ${today ? 'today' : ''}`}
                          >
                            <span>{['一', '二', '三', '四', '五', '六', '日'][i]}</span>
                            <span className="day-circle">
                              {trained ? <Check size={14} /> : new Date(day).getDate()}
                            </span>
                            <i />
                          </div>
                        );
                      })}
                    </div>
                    <div className="week-volume">
                      <span>本周训练容量</span>
                      <strong>
                        {number(weekVolume)}
                        <small> kg</small>
                      </strong>
                    </div>
                  </section>
                  <section className="desktop-timer">{timerPanel}</section>
                  <section className="tip-card">
                    <span>
                      <Sparkles size={16} />
                      一点训练灵感
                    </span>
                    <p>好的训练，不是每组都拼尽全力，而是每次都认真对待。</p>
                    <div>
                      记录 · 恢复 · 再出发 <ArrowUpRight size={15} />
                    </div>
                  </section>
                </aside>
              </div>
            </>
          )}

          {page === 'plans' && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">FIND YOUR RHYTHM</span>
                  <h1>
                    练什么，你来定<span className="heading-period">.</span>
                  </h1>
                  <p>选一个起点，再按照自己的习惯调整。每个动作默认 3 组。</p>
                </div>
              </div>
              <div className="plan-list">
                {TEMPLATES.map((t) => (
                  <section className={`plan-detail ${t.color}`} key={t.id}>
                    <div className="plan-art">
                      <Dumbbell size={54} strokeWidth={1.3} />
                      <span>{t.english}</span>
                    </div>
                    <div className="plan-copy">
                      <span className="eyebrow">{t.english}</span>
                      <h2>{t.title}</h2>
                      <p>{t.subtitle}</p>
                      <div className="plan-tags">
                        <span>{t.muscles}</span>
                        <span>
                          <Clock3 size={13} />约 {t.minutes} 分钟
                        </span>
                      </div>
                      <div className="plan-exercises">
                        {t.exercises.map((e, i) => (
                          <span key={e}>
                            <small>{String(i + 1).padStart(2, '0')}</small>
                            {e}
                          </span>
                        ))}
                      </div>
                      <button className="button button-primary" onClick={() => start(t)}>
                        开始这个计划
                        <ArrowRight size={17} />
                      </button>
                    </div>
                  </section>
                ))}
              </div>
              <button className="freestyle-card plan-freestyle" onClick={() => start(null)}>
                <span className="freestyle-icon">
                  <Plus size={23} />
                </span>
                <div>
                  <h3>创建一次自由训练</h3>
                  <p>不用模板，从空白记录开始</p>
                </div>
                <ArrowUpRight size={21} />
              </button>
              <p className="page-note">
                <CircleHelp size={14} />
                模板用于快捷记录，不是个性化训练处方；动作、重量和次数可按自己的能力调整。
              </p>
            </>
          )}

          {page === 'history' && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">PROGRESS YOU CAN SEE</span>
                  <h1>
                    你的坚持，有迹可循<span className="heading-period">.</span>
                  </h1>
                  <p>每一份记录，都是你认真练过的证明。</p>
                </div>
                {data.history.length > 0 && (
                  <button
                    className="button button-secondary"
                    onClick={() =>
                      download(
                        JSON.stringify(data, null, 2),
                        `klimo-backup-${new Date().toISOString().slice(0, 10)}.json`,
                      )
                    }
                  >
                    <ArrowDownToLine size={16} />
                    导出备份
                  </button>
                )}
              </div>
              <div className="history-stats">
                <div>
                  <span>
                    <Activity size={18} />
                    累计训练
                  </span>
                  <strong>
                    {data.history.length}
                    <small>次</small>
                  </strong>
                </div>
                <div>
                  <span>
                    <Check size={18} />
                    累计完成
                  </span>
                  <strong>
                    {totalSets}
                    <small>组</small>
                  </strong>
                </div>
                <div>
                  <span>
                    <Flame size={18} />
                    累计容量
                  </span>
                  <strong>
                    {number(data.history.reduce((sum, w) => sum + stats(w).volume, 0))}
                    <small>kg</small>
                  </strong>
                </div>
              </div>
              {data.history.length === 0 ? (
                <div className="empty-state history-empty">
                  <div className="empty-illustration">
                    <History size={42} strokeWidth={1.3} />
                  </div>
                  <h2>第一份进步，从今天开始</h2>
                  <p>完成训练后，动作、组数和重量会自动保存在这里。</p>
                  <button className="button button-primary" onClick={() => go('train')}>
                    去练一场
                    <ArrowRight size={17} />
                  </button>
                </div>
              ) : (
                <div className="history-list">
                  {data.history.map((w) => (
                    <article key={w.id} className="history-card">
                      <div className="history-date">
                        <strong>
                          {new Date(w.finishedAt).getDate().toString().padStart(2, '0')}
                        </strong>
                        <span>
                          {new Date(w.finishedAt).getFullYear()} /{' '}
                          {new Date(w.finishedAt).getMonth() + 1}月
                        </span>
                      </div>
                      <button
                        className="history-main"
                        onClick={() => setModal({ type: 'summary', workout: w })}
                      >
                        <h3>
                          {w.title}
                          <ArrowUpRight size={17} />
                        </h3>
                        <p>{w.exercises.map((e) => e.name).join(' · ')}</p>
                        <div>
                          <span>
                            <Clock3 size={14} />
                            {Math.max(1, Math.round((w.finishedAt - w.startedAt) / 60000))} 分钟
                          </span>
                          <span>{stats(w).done} 组</span>
                          <span>{number(stats(w).volume)} kg</span>
                        </div>
                      </button>
                      <button
                        className="icon-button muted"
                        aria-label={`删除${w.title}训练记录`}
                        onClick={() => setModal({ type: 'delete', id: w.id })}
                      >
                        <Trash2 size={17} />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}

          {page === 'settings' && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">MAKE IT YOURS</span>
                  <h1>
                    找到舒服的训练节奏<span className="heading-period">.</span>
                  </h1>
                  <p>简单设置，让 Klimo 更适合你。</p>
                </div>
              </div>
              <div className="settings-grid">
                <section className="settings-card">
                  <div className="settings-title">
                    <Timer size={20} />
                    <h2>训练偏好</h2>
                  </div>
                  <div className="setting-row">
                    <div>
                      <h3>默认休息时长</h3>
                      <p>每完成一组，自动开始倒计时</p>
                    </div>
                    <label className="select-wrap">
                      <select
                        aria-label="默认休息时长"
                        value={data.preferences.restSeconds}
                        onChange={(e) =>
                          setData((d) => ({
                            ...d,
                            preferences: { ...d.preferences, restSeconds: Number(e.target.value) },
                          }))
                        }
                      >
                        {[30, 60, 90, 120, 150, 180, 300].map((v) => (
                          <option value={v} key={v}>
                            {v} 秒
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={14} />
                    </label>
                  </div>
                  <div className="setting-row">
                    <div>
                      <h3>
                        <Volume2 size={15} />
                        休息结束提示音
                      </h3>
                      <p>页面开启时，以轻提示音提醒你</p>
                    </div>
                    <button
                      className={`switch ${data.preferences.sound ? 'on' : ''}`}
                      role="switch"
                      aria-label="休息结束提示音"
                      aria-checked={data.preferences.sound}
                      onClick={() =>
                        setData((d) => ({
                          ...d,
                          preferences: { ...d.preferences, sound: !d.preferences.sound },
                        }))
                      }
                    >
                      <span />
                    </button>
                  </div>
                  <p className="settings-footnote">
                    手机锁屏或浏览器在后台时，提示音可能受系统限制；回到页面会显示正确剩余时间。
                  </p>
                </section>
                <section className="settings-card">
                  <div className="settings-title">
                    <ShieldCheck size={20} />
                    <h2>我的训练数据</h2>
                  </div>
                  <div className="data-info">
                    <CloudOff size={25} />
                    <div>
                      <h3>你的记录，留在你的设备上</h3>
                      <p>
                        无需注册，不上传训练数据。清除浏览器数据或更换设备可能丢失记录，记得定期备份。
                      </p>
                    </div>
                  </div>
                  <div className="data-actions">
                    <button
                      className="button button-secondary"
                      onClick={() =>
                        download(
                          JSON.stringify(data, null, 2),
                          `klimo-backup-${new Date().toISOString().slice(0, 10)}.json`,
                        )
                      }
                    >
                      <ArrowDownToLine size={17} />
                      导出备份
                    </button>
                    <button
                      className="button button-secondary"
                      onClick={() => fileInput.current?.click()}
                    >
                      <Upload size={17} />
                      导入备份
                    </button>
                    <input
                      ref={fileInput}
                      type="file"
                      accept=".json,application/json"
                      className="visually-hidden"
                      aria-label="导入 Klimo 备份"
                      onChange={(event) => {
                        void readImport(event.target.files?.[0]);
                        event.target.value = '';
                      }}
                    />
                  </div>
                  {boot.raw && (
                    <button
                      className="text-button recovery-button"
                      onClick={() => download(boot.raw!, 'klimo-recovery.json')}
                    >
                      导出未能读取的原始数据
                    </button>
                  )}
                  <span className="data-count">
                    已保存 {data.history.length} 次训练{active ? ' · 1 次进行中' : ''}
                  </span>
                </section>
                <section className="settings-card install-card">
                  <div className="settings-title">
                    <Maximize2 size={20} />
                    <h2>把训练搭子放进口袋</h2>
                  </div>
                  <p>
                    部署到 HTTPS 网站后，可添加到手机主屏幕。首次打开完成缓存后，还能离线记录训练。
                  </p>
                  <ol>
                    <li>
                      <strong>iPhone / iPad</strong>
                      <span>用 Safari 打开 → 分享 → 添加到主屏幕</span>
                    </li>
                    <li>
                      <strong>Android</strong>
                      <span>用 Chrome 打开 → 菜单 → 添加到主屏幕 / 安装应用</span>
                    </li>
                  </ol>
                </section>
                <section className="about-card">
                  <Brand />
                  <p>
                    你的口袋训练搭子。
                    <br />
                    记录每一组，也记住每一次坚持。
                  </p>
                  <a
                    href="https://github.com/eatpotatoes-jason/Klimo.spotter"
                    target="_blank"
                    rel="noreferrer"
                  >
                    在 GitHub 查看项目
                    <ArrowUpRight size={15} />
                  </a>
                  <span>VERSION 0.1.0 · MADE FOR YOUR NEXT REP</span>
                </section>
              </div>
            </>
          )}
          <footer className="page-footer">
            <span>KLIMO SPOTTER</span>
            <span>
              每一次坚持，都算数。<span className="footer-star">✳</span>
            </span>
          </footer>
        </main>
      </div>

      <nav className="mobile-nav" aria-label="底部导航">
        {(Object.keys(pageNames) as Page[]).map((key) => {
          const Icon = icons[key];
          return (
            <button key={key} className={page === key ? 'active' : ''} onClick={() => go(key)}>
              <Icon size={21} />
              <span>
                {key === 'train'
                  ? '训练'
                  : key === 'plans'
                    ? '计划'
                    : key === 'history'
                      ? '历史'
                      : '设置'}
              </span>
            </button>
          );
        })}
      </nav>
      {active && (
        <button
          className={`mobile-rest ${data.rest.active && restRemaining === 0 ? 'ready' : ''}`}
          onClick={() => setModal({ type: 'timer' })}
        >
          <span>
            <Timer size={19} />
            <strong>
              {durationLabel(data.rest.active ? restRemaining : data.preferences.restSeconds)}
            </strong>
            <span>
              {!data.rest.active
                ? '休息计时'
                : restRemaining === 0
                  ? '下一组，准备出发'
                  : data.rest.endAt === null
                    ? '已暂停'
                    : '休息中'}
            </span>
          </span>
          <ChevronRight size={19} />
        </button>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          <span>{toast}</span>
        </div>
      )}

      {modal && (
        <ModalShell
          title={
            modal.type === 'add'
              ? '添加训练动作'
              : modal.type === 'finish'
                ? '今天的训练完成了？'
                : modal.type === 'cancel'
                  ? '放弃本次训练？'
                  : modal.type === 'timer'
                    ? '调整一下，继续出发'
                    : modal.type === 'summary'
                      ? '训练记录'
                      : modal.type === 'delete'
                        ? '删除这次训练记录？'
                        : modal.type === 'remove'
                          ? '移除这个动作？'
                          : '恢复备份数据？'
          }
          close={() => setModal(null)}
          wide={modal.type === 'add'}
        >
          {modal.type === 'add' && (
            <>
              <label className="search-field">
                <Search size={18} />
                <input
                  placeholder="搜索动作，例如：卧推"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="搜索动作"
                />
              </label>
              <div className="muscle-filters">
                {['全部', '胸部', '背部', '肩部', '手臂', '腿部', '核心'].map((m) => (
                  <button
                    className={muscle === m ? 'selected' : ''}
                    key={m}
                    onClick={() => setMuscle(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="catalog-list">
                {CATALOG.filter(
                  (e) =>
                    e.name.includes(search.trim()) && (muscle === '全部' || e.muscle === muscle),
                ).map((e) => (
                  <button key={e.name} onClick={() => addExercise(e.name)}>
                    <span className="catalog-icon">
                      <Dumbbell size={20} />
                    </span>
                    <span>
                      <strong>{e.name}</strong>
                      <small>
                        {e.muscle} · {e.equipment}
                      </small>
                    </span>
                    <Plus size={18} />
                  </button>
                ))}
                {!CATALOG.some(
                  (e) =>
                    e.name.includes(search.trim()) && (muscle === '全部' || e.muscle === muscle),
                ) && <p className="no-results">没有找到？在下方添加自己的动作。</p>}
              </div>
              <form
                className="custom-exercise"
                onSubmit={(e) => {
                  e.preventDefault();
                  addExercise(customName);
                }}
              >
                <label htmlFor="custom-name">或者，添加自定义动作</label>
                <div>
                  <input
                    id="custom-name"
                    placeholder="输入动作名称"
                    maxLength={60}
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                  />
                  <button
                    className="button button-primary"
                    disabled={!customName.trim()}
                    type="submit"
                  >
                    <Plus size={17} />
                    添加
                  </button>
                </div>
              </form>
            </>
          )}
          {modal.type === 'timer' && timerPanel}
          {modal.type === 'finish' && (
            <>
              <p className="modal-description">
                已完成 <strong>{s.done} 组</strong>，训练容量 <strong>{number(s.volume)} kg</strong>
                。保存后可以在历史记录中回顾，未完成的组不会计入。
              </p>
              <div className="dialog-actions">
                <button className="button button-secondary" onClick={() => setModal(null)}>
                  <ArrowLeft size={16} />
                  继续训练
                </button>
                <button
                  className="button button-primary"
                  onClick={() => {
                    const next = finishWorkout(data);
                    if (next === data) return;
                    setData(next);
                    setModal({ type: 'summary', workout: next.history[0] });
                  }}
                >
                  <Check size={17} />
                  保存训练
                </button>
              </div>
            </>
          )}
          {modal.type === 'summary' && (
            <>
              <WorkoutSummary workout={modal.workout} />
              <button className="button button-primary full-width" onClick={() => setModal(null)}>
                收好这份进步
                <Check size={17} />
              </button>
            </>
          )}
          {modal.type === 'cancel' && (
            <>
              <p className="modal-description">
                本次已记录的 {s.done} 组将被丢弃，不会进入训练历史。
              </p>
              <div className="dialog-actions">
                <button className="button button-secondary" onClick={() => setModal(null)}>
                  继续训练
                </button>
                <button
                  className="button button-danger"
                  onClick={() => {
                    setData((d) => ({ ...d, active: null, rest: emptyRest() }));
                    setModal(null);
                  }}
                >
                  确认放弃
                </button>
              </div>
            </>
          )}
          {modal.type === 'remove' && (
            <>
              <p className="modal-description">
                「{modal.exercise.name}」及其 {modal.exercise.sets.length}{' '}
                组记录将从本次训练中移除。
              </p>
              <div className="dialog-actions">
                <button className="button button-secondary" onClick={() => setModal(null)}>
                  保留动作
                </button>
                <button
                  className="button button-danger"
                  onClick={() => {
                    const id = modal.exercise.id;
                    setData((d) =>
                      d.active
                        ? {
                            ...d,
                            active: {
                              ...d.active,
                              exercises: d.active.exercises.filter((e) => e.id !== id),
                            },
                          }
                        : d,
                    );
                    setModal(null);
                  }}
                >
                  确认移除
                </button>
              </div>
            </>
          )}
          {modal.type === 'delete' && (
            <>
              <p className="modal-description">
                这条记录删除后无法撤销。建议先在设置中导出一份备份。
              </p>
              <div className="dialog-actions">
                <button className="button button-secondary" onClick={() => setModal(null)}>
                  保留记录
                </button>
                <button
                  className="button button-danger"
                  onClick={() => {
                    setData((d) => ({ ...d, history: d.history.filter((w) => w.id !== modal.id) }));
                    setModal(null);
                    setToast('训练记录已删除');
                  }}
                >
                  确认删除
                </button>
              </div>
            </>
          )}
          {modal.type === 'import' && (
            <>
              <p className="modal-description">
                这份备份包含 <strong>{modal.data.history.length} 次训练</strong>
                {modal.data.active ? '和 1 次进行中的训练' : ''}
                。导入将替换本机记录和偏好设置。当前数据会先下载为备份。
              </p>
              <div className="dialog-actions">
                <button className="button button-secondary" onClick={() => setModal(null)}>
                  取消
                </button>
                <button
                  className="button button-primary"
                  onClick={() => {
                    download(
                      boot.raw && !canSave.current ? boot.raw : JSON.stringify(data, null, 2),
                      `klimo-before-import-${Date.now()}.json`,
                    );
                    canSave.current = true;
                    setData(modal.data);
                    setModal(null);
                    setToast('备份已恢复');
                  }}
                >
                  备份并恢复
                  <RotateCcw size={16} />
                </button>
              </div>
            </>
          )}
        </ModalShell>
      )}
    </div>
  );
}
