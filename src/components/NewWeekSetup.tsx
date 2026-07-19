import { useState } from 'react';
import { useStore } from '../store';
import { weekLabel } from '../utils/dates';

/**
 * Shown once when the current week is opened for the first time:
 * pick this week's off-day budget. (The carryover prompt follows, if
 * last week left unfinished tasks.)
 */
export function NewWeekSetup({ weekId }: { weekId: string }) {
  const store = useStore();
  const [budget, setBudget] = useState(1);

  return (
    <div className="overlay">
      <div className="modal">
        <h2>New week: {weekLabel(weekId)}</h2>
        <p>
          How many <strong>off days</strong> will you take this week? Plan enough tasks for the
          remaining days — if a day goes sideways you can take it off guilt-free and still finish
          the list by Sunday.
        </p>
        <div className="budget-picker">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
            <button
              key={n}
              className={budget === n ? 'active' : ''}
              onClick={() => setBudget(n)}
            >
              {n}
            </button>
          ))}
        </div>
        <p className="hint">
          You'll mark the specific days later, and you can change this number mid-week (with a
          stern warning).
        </p>
        <div className="modal-actions">
          <button
            className="btn-primary"
            onClick={() =>
              store.putWeek({ id: weekId, offDayBudget: budget, offDays: [], carryoverHandled: false })
            }
          >
            Start the week
          </button>
        </div>
      </div>
    </div>
  );
}
