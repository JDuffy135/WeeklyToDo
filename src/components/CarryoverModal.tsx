import { useState } from 'react';
import { useStore } from '../store';
import type { Bundle, Task, Topic } from '../types';
import { prevWeekId, weekLabel } from '../utils/dates';

interface Props {
  weekId: string;
  incompleteTasks: Task[]; // unfinished tasks from the previous week
  bundles: Bundle[];
  topics: Topic[];
}

export function CarryoverModal({ weekId, incompleteTasks, bundles, topics }: Props) {
  const store = useStore();
  const [selected, setSelected] = useState<string[]>(incompleteTasks.map((t) => t.id));

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const topicName = (id: string) => topics.find((t) => t.id === id)?.name ?? '';

  const grouped = new Map<string | null, Task[]>();
  for (const t of incompleteTasks) {
    grouped.set(t.bundleId, [...(grouped.get(t.bundleId) ?? []), t]);
  }

  const renderTask = (t: Task) => (
    <label key={t.id} className="carry-task">
      <input type="checkbox" checked={selected.includes(t.id)} onChange={() => toggle(t.id)} />
      <span>{t.title}</span>
      <span className="carry-topic">{topicName(t.topicId)}</span>
    </label>
  );

  return (
    <div className="overlay">
      <div className="modal">
        <h2>Carry over from last week?</h2>
        <p className="hint">
          These tasks from the week of {weekLabel(prevWeekId(weekId))} weren't finished. Selected
          tasks are <em>copied</em> into this week's pool — last week's record stays untouched.
          Bundled tasks that travel together stay bundled.
        </p>

        <div className="carry-list">
          {[...grouped.entries()].map(([bundleId, tasks]) =>
            bundleId ? (
              <div key={bundleId} className="carry-bundle">
                <div className="carry-bundle-name">
                  📦 {bundles.find((b) => b.id === bundleId)?.name ?? 'Bundle'}
                </div>
                {tasks.map(renderTask)}
              </div>
            ) : (
              <div key="standalone">{tasks.map(renderTask)}</div>
            ),
          )}
        </div>

        <div className="modal-actions">
          <button onClick={() => store.carryover(weekId, [])}>Start fresh</button>
          <button
            className="btn-primary"
            onClick={() => store.carryover(weekId, selected)}
            disabled={selected.length === 0}
          >
            Carry over {selected.length} task{selected.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
}
