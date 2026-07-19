import { useDraggable } from '@dnd-kit/core';
import { useState } from 'react';
import { useStore } from '../store';
import type { Bundle, Task, Topic } from '../types';
import { TaskCard } from './TaskCard';

interface Props {
  bundle: Bundle;
  members: Task[];
  topics: Topic[];
  /** Unassigned pool tasks that could be added to this bundle. */
  addableTasks: Task[];
  onEditTask: (task: Task) => void;
}

export function BundleCard({ bundle, members, topics, addableTasks, onEditTask }: Props) {
  const store = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `bundle:${bundle.id}`,
  });

  const style = transform
    ? { transform: `translate(${transform.x}px, ${transform.y}px)`, zIndex: 50 }
    : undefined;

  const assigned = members[0]?.assignedDate != null;
  const done = members.filter((m) => m.completed).length;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`bundle-card${isDragging ? ' dragging' : ''}`}
    >
      <div className="bundle-header" {...listeners} {...attributes} title="Drag to move the whole bundle">
        <span className="bundle-grip">⠿</span>
        <span className="bundle-name">{bundle.name}</span>
        {assigned && (
          <span className="bundle-progress">
            {done}/{members.length}
          </span>
        )}
        <button
          className="icon-btn"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((v) => !v);
            setAddOpen(false);
          }}
          title="Bundle options"
        >
          ⋯
        </button>
      </div>

      {menuOpen && (
        <div className="bundle-menu">
          <button
            onClick={() => {
              const name = prompt('Rename bundle', bundle.name);
              if (name?.trim()) store.renameBundle(bundle.id, name.trim());
              setMenuOpen(false);
            }}
          >
            Rename
          </button>
          <button onClick={() => setAddOpen((v) => !v)} disabled={addableTasks.length === 0}>
            Add task…
          </button>
          <button
            onClick={() => {
              store.unbundle(bundle.id);
              setMenuOpen(false);
            }}
          >
            Un-bundle
          </button>
        </div>
      )}

      {menuOpen && addOpen && (
        <div className="bundle-add-list">
          {addableTasks.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                store.bundleMembers(bundle.id, { add: [t.id] });
                setAddOpen(false);
                setMenuOpen(false);
              }}
            >
              + {t.title}
            </button>
          ))}
        </div>
      )}

      <div className="bundle-members">
        {members.map((task) => (
          <div key={task.id} className="bundle-member">
            <TaskCard task={task} topics={topics} draggable={false} onEdit={onEditTask} />
            {menuOpen && (
              <button
                className="icon-btn remove-member"
                onClick={() => store.bundleMembers(bundle.id, { remove: [task.id] })}
                title="Remove from bundle"
              >
                ✕
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
