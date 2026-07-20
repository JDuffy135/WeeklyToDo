import {
  DndContext,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { useEffect, useMemo, useState } from 'react';
import { CarryoverModal } from './components/CarryoverModal';
import { DayColumn } from './components/DayColumn';
import { NewWeekSetup } from './components/NewWeekSetup';
import { TaskForm, type TaskFormRequest } from './components/TaskForm';
import { TaskPool } from './components/TaskPool';
import { TopicsModal } from './components/TopicsModal';
import { WeekHeader } from './components/WeekHeader';
import { YearCalendar } from './components/YearCalendar';
import { useStore } from './store';
import type { Bundle, Task } from './types';
import { currentWeekId, prevWeekId, todayISO, weekDates } from './utils/dates';

type Theme = 'light' | 'dark';

function initialTheme(): Theme {
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const store = useStore();
  const { state, error, clearError } = store;
  const [weekId, setWeekId] = useState(currentWeekId());
  const [taskForm, setTaskForm] = useState<TaskFormRequest | null>(null);
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const week = state?.weeks[weekId];
  const today = todayISO();
  const dates = weekDates(weekId);

  const weekTasks = useMemo(
    () => (state ? state.tasks.filter((t) => t.weekId === weekId) : []),
    [state, weekId],
  );
  const weekBundles = useMemo(
    () => (state ? state.bundles.filter((b) => b.weekId === weekId) : []),
    [state, weekId],
  );

  /** A bundle sits wherever its members sit (kept in sync by the server). */
  const bundleLocation = (bundle: Bundle): string | null =>
    weekTasks.find((t) => t.bundleId === bundle.id)?.assignedDate ?? null;

  const isCurrentWeek = weekId === currentWeekId();
  const needsSetup = state !== null && isCurrentWeek && !week;

  const prevIncomplete = useMemo(() => {
    if (!state) return [];
    const prev = prevWeekId(weekId);
    return state.tasks.filter((t) => t.weekId === prev && !t.completed);
  }, [state, weekId]);

  const needsCarryover =
    state !== null && isCurrentWeek && !!week && !week.carryoverHandled && prevIncomplete.length > 0;

  async function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const target = String(over.id); // 'pool' or 'day:YYYY-MM-DD'
    const date = target === 'pool' ? null : target.slice(4);
    const [kind, id] = String(active.id).split(':');
    if (kind === 'task') {
      const task = state?.tasks.find((t) => t.id === id);
      if (task && task.assignedDate !== date) {
        await store.updateTask(id, { assignedDate: date });
      }
    } else if (kind === 'bundle') {
      const bundle = state?.bundles.find((b) => b.id === id);
      if (bundle && bundleLocation(bundle) !== date) {
        await store.assignBundle(id, date);
      }
    }
  }

  if (!state) {
    return <div className="loading">{error ? `Failed to load: ${error}` : 'Loading…'}</div>;
  }

  return (
    <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragEnd={onDragEnd}>
      <div className="app">
        <WeekHeader
          weekId={weekId}
          week={week}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onNavigate={setWeekId}
          onOpenTopics={() => setTopicsOpen(true)}
          onOpenCalendar={() => setCalendarOpen(true)}
        />
        <div className="board">
          <TaskPool
            weekId={weekId}
            tasks={weekTasks}
            bundles={weekBundles.filter((b) => bundleLocation(b) === null)}
            topics={state.topics}
            onAddTask={() => setTaskForm({ defaults: { weekId } })}
            onEditTask={(task: Task) => setTaskForm({ task })}
          />
          <div className="days">
            {dates.map((date) => (
              <DayColumn
                key={date}
                date={date}
                week={week}
                isToday={date === today}
                note={state.dayNotes[date] ?? ''}
                tasks={weekTasks.filter((t) => t.assignedDate === date && !t.bundleId)}
                bundles={weekBundles.filter((b) => bundleLocation(b) === date)}
                allTasks={weekTasks}
                topics={state.topics}
                onAddTask={() => setTaskForm({ defaults: { weekId, assignedDate: date } })}
                onEditTask={(task: Task) => setTaskForm({ task })}
              />
            ))}
          </div>
        </div>
      </div>

      {taskForm && (
        <TaskForm request={taskForm} topics={state.topics} onClose={() => setTaskForm(null)} />
      )}
      {topicsOpen && (
        <TopicsModal weekId={weekId} topics={state.topics} onClose={() => setTopicsOpen(false)} />
      )}
      {calendarOpen && (
        <YearCalendar
          viewedWeekId={weekId}
          weeksWithTasks={new Set(state.tasks.map((t) => t.weekId))}
          onNavigate={setWeekId}
          onClose={() => setCalendarOpen(false)}
        />
      )}
      {needsSetup && <NewWeekSetup weekId={weekId} />}
      {needsCarryover && !needsSetup && (
        <CarryoverModal
          weekId={weekId}
          incompleteTasks={prevIncomplete}
          bundles={state.bundles}
          topics={state.topics}
        />
      )}

      {error && (
        <div className="toast" role="alert" onClick={clearError}>
          {error}
        </div>
      )}
    </DndContext>
  );
}
