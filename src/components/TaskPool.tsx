import { useDroppable } from '@dnd-kit/core';
import { useState } from 'react';
import { useStore } from '../store';
import type { Bundle, Task, Topic } from '../types';
import { BundleCard } from './BundleCard';
import { TaskCard } from './TaskCard';

interface Props {
  weekId: string;
  tasks: Task[]; // all tasks of the week
  bundles: Bundle[]; // bundles currently sitting in the pool
  topics: Topic[];
  onAddTask: () => void;
  onEditTask: (task: Task) => void;
}

export function TaskPool({ weekId, tasks, bundles, topics, onAddTask, onEditTask }: Props) {
  const store = useStore();
  const { setNodeRef, isOver } = useDroppable({ id: 'pool' });
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [bundleName, setBundleName] = useState('');
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('poolCollapsed') === '1');

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem('poolCollapsed', c ? '0' : '1');
      return !c;
    });
  };

  const poolStandalone = tasks
    .filter((t) => t.assignedDate === null && t.bundleId === null)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const unassignedStandalone = poolStandalone; // candidates for bundling

  const byTopic = new Map<string, Task[]>();
  for (const t of poolStandalone) {
    byTopic.set(t.topicId, [...(byTopic.get(t.topicId) ?? []), t]);
  }
  const topicOrder = topics
    .filter((t) => byTopic.has(t.id))
    .sort((a, b) => a.name.localeCompare(b.name));

  const toggleSelect = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  async function createBundle() {
    if (selected.length < 2 || !bundleName.trim()) return;
    const ok = await store.createBundle(weekId, bundleName.trim(), selected);
    if (ok) {
      setSelecting(false);
      setSelected([]);
      setBundleName('');
    }
  }

  if (collapsed) {
    return (
      <aside className={`pool collapsed${isOver ? ' drop-over' : ''}`} ref={setNodeRef}>
        <button className="icon-btn pool-toggle" onClick={toggleCollapsed} title="Expand weekly pool">
          ⟩
        </button>
        <span className="pool-rail-label">
          Weekly pool{poolStandalone.length + bundles.length > 0 ? ` (${poolStandalone.length + bundles.length})` : ''}
        </span>
      </aside>
    );
  }

  return (
    <aside className={`pool${isOver ? ' drop-over' : ''}`} ref={setNodeRef}>
      <div className="pool-header">
        <h2>
          Weekly pool
          <button className="icon-btn pool-toggle" onClick={toggleCollapsed} title="Collapse weekly pool">
            ⟨
          </button>
        </h2>
        <div className="pool-actions">
          <button className="btn-primary" onClick={onAddTask}>
            + Task
          </button>
          {!selecting ? (
            <button
              onClick={() => setSelecting(true)}
              disabled={unassignedStandalone.length < 2}
              title={
                unassignedStandalone.length < 2
                  ? 'Need at least 2 unbundled pool tasks'
                  : 'Group pool tasks into a bundle'
              }
            >
              New bundle
            </button>
          ) : (
            <button
              onClick={() => {
                setSelecting(false);
                setSelected([]);
                setBundleName('');
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {selecting && (
        <div className="bundle-builder">
          <input
            placeholder="Bundle name (e.g. Heavy interview day)"
            value={bundleName}
            onChange={(e) => setBundleName(e.target.value)}
          />
          <button
            className="btn-primary"
            disabled={selected.length < 2 || !bundleName.trim()}
            onClick={createBundle}
          >
            Bundle {selected.length} task{selected.length === 1 ? '' : 's'}
          </button>
          <p className="hint">Select at least 2 tasks below.</p>
        </div>
      )}

      {bundles.length > 0 && (
        <div className="pool-section">
          <h3>Bundles</h3>
          {bundles.map((b) => (
            <BundleCard
              key={b.id}
              bundle={b}
              members={tasks
                .filter((t) => t.bundleId === b.id)
                .sort((a, b2) => a.sortOrder - b2.sortOrder)}
              topics={topics}
              addableTasks={unassignedStandalone}
              onEditTask={onEditTask}
            />
          ))}
        </div>
      )}

      {topicOrder.map((topic) => (
        <div className="pool-section" key={topic.id}>
          <h3>
            <span className="dot" style={{ background: topic.color }} />
            {topic.name}
          </h3>
          {byTopic.get(topic.id)!.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              topics={topics}
              onEdit={onEditTask}
              selectable={selecting}
              selected={selected.includes(task.id)}
              onToggleSelect={toggleSelect}
            />
          ))}
        </div>
      ))}

      {poolStandalone.length === 0 && bundles.length === 0 && (
        <p className="empty">
          The pool is empty. Add this week's tasks here, then drag them onto days each morning.
        </p>
      )}
    </aside>
  );
}
