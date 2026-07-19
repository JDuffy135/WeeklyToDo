import { useState, type FormEvent } from 'react';
import { useStore } from '../store';
import type { Task, TimeOfDay, Topic } from '../types';
import { dayName, formatEstimate, shortDate } from '../utils/dates';

export interface TaskFormRequest {
  task?: Task; // editing an existing task
  defaults?: { weekId: string; assignedDate?: string | null }; // creating a new one
}

interface Props {
  request: TaskFormRequest;
  topics: Topic[];
  onClose: () => void;
}

const TODS: (TimeOfDay | null)[] = [null, 'morning', 'afternoon', 'evening'];

export function TaskForm({ request, topics, onClose }: Props) {
  const store = useStore();
  const editing = request.task;
  const activeTopics = topics.filter((t) => !t.deleted || t.id === editing?.topicId);

  const [title, setTitle] = useState(editing?.title ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [topicId, setTopicId] = useState(editing?.topicId ?? activeTopics[0]?.id ?? '');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay | null>(editing?.timeOfDay ?? null);
  const [hours, setHours] = useState(
    editing?.estimateMinutes != null
      ? String(parseFloat((editing.estimateMinutes / 60).toFixed(2)))
      : '',
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  const targetDate = editing ? editing.assignedDate : (request.defaults?.assignedDate ?? null);

  // Entered hours snapped to the nearest quarter, in minutes; null when empty/invalid.
  const parsedHours = hours.trim() === '' ? null : Number(hours);
  const snappedMinutes =
    parsedHours != null && Number.isFinite(parsedHours) && parsedHours >= 0
      ? (Math.round(parsedHours * 4) / 4) * 60
      : null;
  const snapDiffers = snappedMinutes != null && snappedMinutes !== parsedHours! * 60;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const patch = {
      title,
      description: description.trim() === '' ? null : description.trim(),
      topicId,
      timeOfDay,
      estimateMinutes: snappedMinutes,
    };
    const ok = editing
      ? await store.updateTask(editing.id, patch)
      : await store.createTask({
          weekId: request.defaults!.weekId,
          ...patch,
          assignedDate: request.defaults?.assignedDate ?? null,
        });
    if (ok) onClose();
  }

  if (activeTopics.length === 0) {
    return (
      <div className="overlay" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <h2>No topics yet</h2>
          <p>Every task belongs to a topic. Create your first topic (e.g. “Interview prep”, “Spanish”) from the <strong>Topics</strong> button, then add tasks.</p>
          <div className="modal-actions">
            <button className="btn-primary" onClick={onClose}>
              OK
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>
          {editing ? 'Edit task' : 'New task'}
          {targetDate && (
            <span className="modal-subtitle">
              {' '}
              — {dayName(targetDate)} {shortDate(targetDate)}
            </span>
          )}
        </h2>
        <form onSubmit={submit}>
          <label className="field">
            Task
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Do LeetCode tree problems"
              required
            />
          </label>
          <label className="field">
            Description <span className="optional">(optional)</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Details, links, subtasks…"
              rows={3}
            />
          </label>
          <label className="field">
            Topic
            <select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
              {activeTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.deleted ? ' (deleted)' : ''}
                </option>
              ))}
            </select>
          </label>
          <div className="field">
            Time of day <span className="optional">(optional)</span>
            <div className="segmented">
              {TODS.map((tod) => (
                <button
                  type="button"
                  key={tod ?? 'none'}
                  className={timeOfDay === tod ? 'active' : ''}
                  onClick={() => setTimeOfDay(tod)}
                >
                  {tod ?? 'none'}
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            Estimate in hours <span className="optional">(optional, quarter-hour steps)</span>
            <input
              type="number"
              min={0}
              step="any"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="e.g. 0.5, 1, 2.5"
            />
            {snappedMinutes != null && (
              <span className="hint">
                {snapDiffers ? `Rounds to ${formatEstimate(snappedMinutes)}` : `= ${formatEstimate(snappedMinutes)}`}
              </span>
            )}
          </label>
          <div className="modal-actions">
            {editing &&
              (confirmDelete ? (
                <button
                  type="button"
                  className="btn-danger"
                  onClick={async () => {
                    const ok = await store.deleteTask(editing.id);
                    if (ok) onClose();
                  }}
                >
                  Really delete?
                </button>
              ) : (
                <button type="button" className="btn-danger-outline" onClick={() => setConfirmDelete(true)}>
                  Delete
                </button>
              ))}
            <span className="spacer" />
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editing ? 'Save' : 'Add task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
