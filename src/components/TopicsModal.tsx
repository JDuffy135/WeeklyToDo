import { useState, type FormEvent } from 'react';
import { useStore } from '../store';
import type { Topic } from '../types';

const PALETTE = [
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#ef4444',
  '#f59e0b',
  '#10b981',
  '#14b8a6',
  '#6b7280',
];

interface Props {
  weekId: string;
  topics: Topic[];
  onClose: () => void;
}

export function TopicsModal({ weekId, topics, onClose }: Props) {
  const store = useStore();
  const [name, setName] = useState('');
  const [color, setColor] = useState(PALETTE[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const active = topics.filter((t) => !t.deleted);

  async function addTopic(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const ok = await store.createTopic(name.trim(), color);
    if (ok) setName('');
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Topics</h2>
        <p className="hint">
          Topics are global across weeks. A topic can only be deleted when it has no incomplete
          tasks in the week you're viewing.
        </p>

        <ul className="topic-list">
          {active.map((t) => (
            <li key={t.id}>
              <span className="dot" style={{ background: t.color }} />
              {editingId === t.id ? (
                <form
                  className="topic-edit"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const ok = await store.updateTopic(t.id, { name: editName });
                    if (ok) setEditingId(null);
                  }}
                >
                  <input autoFocus value={editName} onChange={(e) => setEditName(e.target.value)} />
                  <button type="submit" className="btn-primary">
                    Save
                  </button>
                  <button type="button" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <span className="topic-name">{t.name}</span>
                  <span className="spacer" />
                  <button
                    className="icon-btn"
                    onClick={() => {
                      setEditingId(t.id);
                      setEditName(t.name);
                    }}
                    title="Rename"
                  >
                    ✎
                  </button>
                  <button
                    className="icon-btn"
                    onClick={() => store.deleteTopic(t.id, weekId)}
                    title="Delete topic (existing tasks keep the label)"
                  >
                    🗑
                  </button>
                </>
              )}
            </li>
          ))}
          {active.length === 0 && <li className="empty">No topics yet.</li>}
        </ul>

        <form className="topic-add" onSubmit={addTopic}>
          <input
            placeholder="New topic (e.g. Interview prep)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="palette">
            {PALETTE.map((c) => (
              <button
                type="button"
                key={c}
                className={`swatch${color === c ? ' active' : ''}`}
                style={{ background: c }}
                onClick={() => setColor(c)}
                title={c}
              />
            ))}
          </div>
          <button type="submit" className="btn-primary" disabled={!name.trim()}>
            Add topic
          </button>
        </form>

        <div className="modal-actions">
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
