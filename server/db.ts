import Database from 'better-sqlite3';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Bundle, Task, Topic, Week } from '../src/types.ts';

const here = dirname(fileURLToPath(import.meta.url));
const dataDir = join(here, '..', 'data');
mkdirSync(dataDir, { recursive: true });

export const db: Database.Database = new Database(join(dataDir, 'weekly-todo.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(readFileSync(join(here, 'schema.sql'), 'utf8'));

interface TopicRow {
  id: string;
  name: string;
  color: string;
  deleted: number;
}

interface WeekRow {
  id: string;
  off_day_budget: number;
  off_days: string;
  carryover_handled: number;
}

interface BundleRow {
  id: string;
  week_id: string;
  name: string;
  sort_order: number;
}

interface TaskRow {
  id: string;
  week_id: string;
  topic_id: string;
  title: string;
  time_of_day: string | null;
  estimate_minutes: number | null;
  assigned_date: string | null;
  bundle_id: string | null;
  sort_order: number;
  completed: number;
  completed_at: string | null;
  carried_from_week_id: string | null;
}

export function topicFromRow(r: TopicRow): Topic {
  return { id: r.id, name: r.name, color: r.color, deleted: r.deleted === 1 };
}

export function weekFromRow(r: WeekRow): Week {
  return {
    id: r.id,
    offDayBudget: r.off_day_budget,
    offDays: JSON.parse(r.off_days),
    carryoverHandled: r.carryover_handled === 1,
  };
}

export function bundleFromRow(r: BundleRow): Bundle {
  return { id: r.id, weekId: r.week_id, name: r.name, sortOrder: r.sort_order };
}

export function taskFromRow(r: TaskRow): Task {
  return {
    id: r.id,
    weekId: r.week_id,
    topicId: r.topic_id,
    title: r.title,
    timeOfDay: (r.time_of_day as Task['timeOfDay']) ?? null,
    estimateMinutes: r.estimate_minutes,
    assignedDate: r.assigned_date,
    bundleId: r.bundle_id,
    sortOrder: r.sort_order,
    completed: r.completed === 1,
    completedAt: r.completed_at,
    carriedFromWeekId: r.carried_from_week_id,
  };
}

export function getTopic(id: string): Topic | undefined {
  const row = db.prepare('SELECT * FROM topics WHERE id = ?').get(id) as TopicRow | undefined;
  return row && topicFromRow(row);
}

export function getWeek(id: string): Week | undefined {
  const row = db.prepare('SELECT * FROM weeks WHERE id = ?').get(id) as WeekRow | undefined;
  return row && weekFromRow(row);
}

export function getBundle(id: string): Bundle | undefined {
  const row = db.prepare('SELECT * FROM bundles WHERE id = ?').get(id) as BundleRow | undefined;
  return row && bundleFromRow(row);
}

export function getTask(id: string): Task | undefined {
  const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as TaskRow | undefined;
  return row && taskFromRow(row);
}

export function allTopics(): Topic[] {
  return (db.prepare('SELECT * FROM topics ORDER BY name').all() as TopicRow[]).map(topicFromRow);
}

export function allWeeks(): Week[] {
  return (db.prepare('SELECT * FROM weeks').all() as WeekRow[]).map(weekFromRow);
}

export function allBundles(): Bundle[] {
  return (db.prepare('SELECT * FROM bundles ORDER BY sort_order').all() as BundleRow[]).map(
    bundleFromRow,
  );
}

export function allTasks(): Task[] {
  return (db.prepare('SELECT * FROM tasks ORDER BY sort_order').all() as TaskRow[]).map(
    taskFromRow,
  );
}

export function bundleTasks(bundleId: string): Task[] {
  return (
    db.prepare('SELECT * FROM tasks WHERE bundle_id = ? ORDER BY sort_order').all(bundleId) as TaskRow[]
  ).map(taskFromRow);
}
