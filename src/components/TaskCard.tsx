import { useDraggable } from '@dnd-kit/core';
import { useState } from 'react';
import { useStore } from '../store';
import type { Task, Topic } from '../types';
import { formatEstimate } from '../utils/dates';

interface Props {
  task: Task;
  topics: Topic[];
  /** Bundled tasks are not individually draggable. */
  draggable?: boolean;
  onEdit?: (task: Task) => void;
  /** Bundle-creation select mode. */
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
}

export function TaskCard({
  task,
  topics,
  draggable = true,
  onEdit,
  selectable,
  selected,
  onToggleSelect,
}: Props) {
  const store = useStore();
  const [showDescription, setShowDescription] = useState(false);
  const topic = topics.find((t) => t.id === task.topicId);
  const hasDescription = !!task.description;
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `task:${task.id}`,
    disabled: !draggable || selectable,
  });

  const style = transform
    ? { transform: `translate(${transform.x}px, ${transform.y}px)`, zIndex: 50 }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`task-card${task.completed ? ' completed' : ''}${isDragging ? ' dragging' : ''}${
        selected ? ' selected' : ''
      }`}
      {...(draggable && !selectable ? { ...listeners, ...attributes } : {})}
      onClick={selectable ? () => onToggleSelect?.(task.id) : undefined}
    >
      <div className="task-main">
        {selectable ? (
          <input type="checkbox" checked={!!selected} readOnly />
        ) : (
          task.assignedDate && (
            <input
              type="checkbox"
              checked={task.completed}
              onChange={(e) => store.updateTask(task.id, { completed: e.target.checked })}
              onPointerDown={(e) => e.stopPropagation()}
              title={task.completed ? 'Mark incomplete' : 'Mark complete'}
            />
          )
        )}
        <span
          className={`task-title${hasDescription && !selectable ? ' has-description' : ''}`}
          onClick={
            hasDescription && !selectable
              ? (e) => {
                  e.stopPropagation();
                  setShowDescription((v) => !v);
                }
              : undefined
          }
          title={hasDescription && !selectable ? 'Show description' : undefined}
        >
          {task.title}
          {hasDescription && !selectable && (
            <span className={`desc-caret${showDescription ? ' open' : ''}`}>⌄</span>
          )}
        </span>
        {!selectable && onEdit && (
          <button
            className="icon-btn edit-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onEdit(task);
            }}
            title="Edit task"
          >
            ✎
          </button>
        )}
      </div>
      {hasDescription && !selectable && showDescription && (
        <p className="task-description">{task.description}</p>
      )}
      <div className="task-meta">
        {topic && (
          <span className="chip" style={{ background: topic.color }}>
            {topic.name}
          </span>
        )}
        {task.timeOfDay && <span className={`tag tod-${task.timeOfDay}`}>{task.timeOfDay}</span>}
        {task.estimateMinutes != null && (
          <span className="tag tag-time">{formatEstimate(task.estimateMinutes)}</span>
        )}
        {task.carriedFromWeekId && <span className="tag tag-carried" title={`Carried over from the week of ${task.carriedFromWeekId}`}>↻</span>}
      </div>
    </div>
  );
}
