import { useState } from 'react';
import { useStore } from '../store';
import type { Week } from '../types';
import { addWeeks, currentWeekId, weekLabel } from '../utils/dates';
import { ConfirmDialog } from './ConfirmDialog';

interface Props {
  weekId: string;
  week: Week | undefined;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigate: (weekId: string) => void;
  onOpenTopics: () => void;
  onOpenCalendar: () => void;
}

export function WeekHeader({
  weekId,
  week,
  theme,
  onToggleTheme,
  onNavigate,
  onOpenTopics,
  onOpenCalendar,
}: Props) {
  const store = useStore();
  const [budgetDialog, setBudgetDialog] = useState(false);
  const [budgetInput, setBudgetInput] = useState(week?.offDayBudget ?? 0);

  const current = currentWeekId();
  const nextAllowed = addWeeks(current, 1);
  const canGoNext = weekId < nextAllowed;

  const isCurrent = weekId === current;
  const isPast = weekId < current;

  return (
    <header className="week-header">
      <div className="week-nav">
        <button onClick={() => onNavigate(addWeeks(weekId, -1))} title="Previous week">
          ←
        </button>
        <button onClick={() => onNavigate(current)} disabled={isCurrent}>
          Today
        </button>
        <button
          onClick={() => onNavigate(addWeeks(weekId, 1))}
          disabled={!canGoNext}
          title={canGoNext ? 'Next week' : 'Planning further ahead than next week is not supported'}
        >
          →
        </button>
      </div>
      <h1>
        {weekLabel(weekId)}
        {isCurrent && <span className="badge badge-current">this week</span>}
        {isPast && <span className="badge badge-past">past week</span>}
      </h1>
      <div className="week-actions">
        {week && (
          <button
            className="off-budget"
            onClick={() => {
              setBudgetInput(week.offDayBudget);
              setBudgetDialog(true);
            }}
            title="Change off-day budget"
          >
            Off days: {week.offDays.length}/{week.offDayBudget}
          </button>
        )}
        <button onClick={onOpenCalendar} title="Jump to a specific week">
          📅 Calendar
        </button>
        <button onClick={onOpenTopics}>Topics</button>
        <button
          className="icon-btn theme-toggle"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
      </div>

      {budgetDialog && week && (
        <ConfirmDialog
          title="Change off-day budget"
          confirmLabel="Change budget"
          onConfirm={async () => {
            const ok = await store.putWeek({ ...week, offDayBudget: budgetInput });
            if (ok) setBudgetDialog(false);
          }}
          onCancel={() => setBudgetDialog(false)}
        >
          <p className="warning">
            ⚠️ You set this budget at the start of the week for a reason: enough working days to
            finish the whole list, with slack for the days you need off. Changing it mid-week
            changes that promise to yourself — make sure the remaining days still cover the
            remaining tasks.
          </p>
          <label className="field">
            New budget (days off this week)
            <input
              type="number"
              min={week.offDays.length}
              max={7}
              value={budgetInput}
              onChange={(e) => setBudgetInput(Number(e.target.value))}
            />
          </label>
          {budgetInput < week.offDays.length && (
            <p className="error-text">
              You already have {week.offDays.length} days marked off — unmark some before lowering
              the budget below that.
            </p>
          )}
        </ConfirmDialog>
      )}
    </header>
  );
}
