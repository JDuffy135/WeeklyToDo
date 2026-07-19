import { useState, type FormEvent } from 'react';
import { useStore } from '../store';
import type { Topic } from '../types';

interface Props {
  weekId: string;
  topics: Topic[];
  onClose: () => void;
}

interface SwatchRowProps {
  colors: string[];
  active: string;
  onPick: (color: string) => void;
  onRemove: (color: string) => void;
}

function SwatchRow({ colors, active, onPick, onRemove }: SwatchRowProps) {
  if (colors.length === 0) return null;
  return (
    <div className="palette">
      {colors.map((c) => (
        <span className="swatch-wrap" key={c}>
          <button
            type="button"
            className={`swatch${active.toLowerCase() === c ? ' active' : ''}`}
            style={{ background: c }}
            onClick={() => onPick(c)}
            title={c}
          />
          <button
            type="button"
            className="swatch-remove"
            onClick={() => onRemove(c)}
            title="Remove saved color"
          >
            ×
          </button>
        </span>
      ))}
    </div>
  );
}

export function TopicsModal({ weekId, topics, onClose }: Props) {
  const store = useStore();
  const savedColors = store.state?.settings.savedColors ?? [];
  const [name, setName] = useState('');
  const [color, setColor] = useState(savedColors[0] ?? '#3b82f6');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#3b82f6');

  const active = topics.filter((t) => !t.deleted);
  const isSaved = (c: string) => savedColors.includes(c.toLowerCase());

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
                    const ok = await store.updateTopic(t.id, { name: editName, color: editColor });
                    if (ok) setEditingId(null);
                  }}
                >
                  <input autoFocus value={editName} onChange={(e) => setEditName(e.target.value)} />
                  <input
                    type="color"
                    className="color-input"
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                    title="Topic color"
                  />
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
                      setEditColor(t.color);
                    }}
                    title="Edit name & color"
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
          <div className="color-picker-row">
            <input
              type="color"
              className="color-input"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              title="Pick any color"
            />
            <button
              type="button"
              onClick={() => store.saveColors([...savedColors, color.toLowerCase()])}
              disabled={isSaved(color)}
              title={isSaved(color) ? 'Already saved' : 'Save this color for future use'}
            >
              Save color
            </button>
          </div>
          <SwatchRow
            colors={savedColors}
            active={color}
            onPick={setColor}
            onRemove={(c) => store.saveColors(savedColors.filter((x) => x !== c))}
          />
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
