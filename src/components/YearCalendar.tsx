import { useState } from 'react';
import { addWeeks, currentWeekId, fromISODate, mondaysOfYear, weekDates, shortDate } from '../utils/dates';

interface Props {
  viewedWeekId: string;
  /** Weeks that have any tasks (shown with a dot). */
  weeksWithTasks: Set<string>;
  onNavigate: (weekId: string) => void;
  onClose: () => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function YearCalendar({ viewedWeekId, weeksWithTasks, onNavigate, onClose }: Props) {
  const [year, setYear] = useState(fromISODate(viewedWeekId).getFullYear());
  const current = currentWeekId();
  const nextAllowed = addWeeks(current, 1);

  // A week belongs to the month its Monday falls in.
  const byMonth = new Map<number, string[]>();
  for (const monday of mondaysOfYear(year)) {
    const m = fromISODate(monday).getMonth();
    byMonth.set(m, [...(byMonth.get(m) ?? []), monday]);
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal calendar-modal" onClick={(e) => e.stopPropagation()}>
        <div className="calendar-header">
          <h2>Jump to a week</h2>
          <div className="week-nav">
            <button onClick={() => setYear((y) => y - 1)} title="Previous year">
              ←
            </button>
            <span className="calendar-year">{year}</span>
            <button onClick={() => setYear((y) => y + 1)} title="Next year">
              →
            </button>
          </div>
        </div>

        <div className="calendar-months">
          {[...byMonth.entries()].map(([month, mondays]) => (
            <div className="calendar-month" key={month}>
              <h3>{MONTH_NAMES[month]}</h3>
              {mondays.map((monday) => {
                const dates = weekDates(monday);
                const disabled = monday > nextAllowed;
                return (
                  <button
                    key={monday}
                    className={`calendar-week${monday === viewedWeekId ? ' viewing' : ''}${
                      monday === current ? ' current' : ''
                    }`}
                    disabled={disabled}
                    title={disabled ? 'Planning further ahead than next week is not supported' : undefined}
                    onClick={() => {
                      onNavigate(monday);
                      onClose();
                    }}
                  >
                    <span>
                      {shortDate(dates[0])} – {shortDate(dates[6])}
                    </span>
                    {monday === current && <span className="badge badge-current">this week</span>}
                    {weeksWithTasks.has(monday) && <span className="calendar-dot" title="Has tasks" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="modal-actions">
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
