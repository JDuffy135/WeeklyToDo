import { useDroppable } from '@dnd-kit/core';
import { useState } from 'react';
import { useStore } from '../store';
import type { Bundle, Task, Topic, Week } from '../types';
import { dayName, formatEstimate, shortDate, todayISO } from '../utils/dates';
import { BundleCard } from './BundleCard';
import { TaskCard } from './TaskCard';

interface Props {
  date: string;
  week: Week | undefined;
  isToday: boolean;
  note: string;
  tasks: Task[]; // standalone tasks assigned to this day
  bundles: Bundle[]; // bundles assigned to this day
  allTasks: Task[]; // all tasks of the week (to resolve bundle members)
  topics: Topic[];
  onAddTask: () => void;
  onEditTask: (task: Task) => void;
}

export function DayColumn({
  date,
  week,
  isToday,
  note,
  tasks,
  bundles,
  allTasks,
  topics,
  onAddTask,
  onEditTask,
}: Props) {
  const store = useStore();
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const isOff = week?.offDays.includes(date) ?? false;

  async function saveNote() {
    const ok = await store.putDayNote(date, noteDraft);
    if (ok) setEditingNote(false);
  }
  const { setNodeRef, isOver } = useDroppable({ id: `day:${date}`, disabled: isOff });

  const hasContent = tasks.length > 0 || bundles.length > 0;
  const budgetFull = week ? week.offDays.length >= week.offDayBudget : true;

  const memberTasks = (b: Bundle) =>
    allTasks.filter((t) => t.bundleId === b.id).sort((x, y) => x.sortOrder - y.sortOrder);

  const totalMinutes =
    tasks.reduce((sum, t) => sum + (t.estimateMinutes ?? 0), 0) +
    bundles.reduce(
      (sum, b) => sum + memberTasks(b).reduce((s, t) => s + (t.estimateMinutes ?? 0), 0),
      0,
    );

  const TOD_ORDER = { morning: 0, afternoon: 1, evening: 2 } as const;
  const sortedTasks = [...tasks].sort((a, b) => {
    const ta = a.timeOfDay ? TOD_ORDER[a.timeOfDay] : 3;
    const tb = b.timeOfDay ? TOD_ORDER[b.timeOfDay] : 3;
    return ta - tb || a.sortOrder - b.sortOrder;
  });

  async function toggleOff() {
    if (!week) return;
    const offDays = isOff ? week.offDays.filter((d) => d !== date) : [...week.offDays, date];
    await store.putWeek({ ...week, offDays });
  }

  const isPastDay = date < todayISO();

  return (
    <section
      ref={setNodeRef}
      className={`day${isToday ? ' today' : ''}${isOff ? ' off' : ''}${isOver ? ' drop-over' : ''}${
        isPastDay ? ' past' : ''
      }`}
    >
      <header className="day-header">
        <div>
          <span className="day-name">{dayName(date)}</span>
          <span className="day-date">{shortDate(date)}</span>
        </div>
        <div className="day-header-actions">
          {totalMinutes > 0 && !isOff && (
            <span className="day-total" title="Total estimated time">
              {formatEstimate(totalMinutes)}
            </span>
          )}
          {week && (
            <button
              className={`icon-btn off-toggle${isOff ? ' active' : ''}`}
              onClick={toggleOff}
              disabled={!isOff && (budgetFull || hasContent)}
              title={
                isOff
                  ? 'Un-mark as off day'
                  : hasContent
                    ? 'Move this day’s tasks away before marking it off'
                    : budgetFull
                      ? `Off-day budget (${week.offDayBudget}) is used up`
                      : 'Mark as off day'
              }
            >
              {isOff ? '🌴' : '○'}
            </button>
          )}
        </div>
      </header>

      {isOff ? (
        <div className="off-body">
          <span>🌴 Day off</span>
        </div>
      ) : (
        <div className="day-body">
          {bundles.map((b) => (
            <BundleCard
              key={b.id}
              bundle={b}
              members={memberTasks(b)}
              topics={topics}
              addableTasks={allTasks.filter((t) => t.assignedDate === null && t.bundleId === null)}
              onEditTask={onEditTask}
            />
          ))}
          {sortedTasks.map((task) => (
            <TaskCard key={task.id} task={task} topics={topics} onEdit={onEditTask} />
          ))}
          <button className="day-add" onClick={onAddTask} title={`Add a task directly to ${dayName(date)}`}>
            +
          </button>

          {editingNote ? (
            <div className="day-note-editor">
              <textarea
                autoFocus
                rows={3}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="How did the day go?"
              />
              <div className="day-note-actions">
                <button className="btn-primary" onClick={saveNote}>
                  Save
                </button>
                <button onClick={() => setEditingNote(false)}>Cancel</button>
              </div>
            </div>
          ) : note ? (
            <div
              className="day-note"
              onClick={() => {
                setNoteDraft(note);
                setEditingNote(true);
              }}
              title="Edit reflection"
            >
              {note}
            </div>
          ) : (
            <button
              className="day-note-add"
              onClick={() => {
                setNoteDraft('');
                setEditingNote(true);
              }}
            >
              ✎ reflection
            </button>
          )}
        </div>
      )}
    </section>
  );
}
