import express from 'express';
import { randomUUID } from 'node:crypto';
import type { NewTaskInput, Task, TaskPatch, TimeOfDay } from '../src/types.ts';
import {
  allBundles,
  allDayNotes,
  allTasks,
  allTopics,
  allWeeks,
  bundleTasks,
  db,
  getBundle,
  getSetting,
  getTask,
  getTopic,
  getWeek,
  putSetting,
} from './db.ts';

const app = express();
app.use(express.json());

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const TIME_OF_DAY: TimeOfDay[] = ['morning', 'afternoon', 'evening'];

function parseTimeOfDay(value: unknown): TimeOfDay | null {
  if (value == null) return null;
  if (TIME_OF_DAY.includes(value as TimeOfDay)) return value as TimeOfDay;
  throw new ApiError(400, `invalid timeOfDay: ${value}`);
}

// Estimates are stored in minutes but snapped to the nearest quarter hour.
// 0 is legal and means "less than 15 minutes".
function parseEstimate(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new ApiError(400, `invalid estimateMinutes: ${value}`);
  return Math.round(n / 15) * 15;
}

function parseDescription(value: unknown): string | null {
  if (value == null) return null;
  const s = String(value).trim();
  return s === '' ? null : s;
}

const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

function requireWeekDate(weekId: string, date: string) {
  const monday = new Date(`${weekId}T00:00:00`);
  const d = new Date(`${date}T00:00:00`);
  const diff = (d.getTime() - monday.getTime()) / 86400000;
  if (diff < 0 || diff > 6) throw new ApiError(400, `date ${date} is not in week ${weekId}`);
}

/** Monday of the week containing the given date (local time). */
function mondayOf(date: string): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function assertNotOffDay(weekId: string, date: string) {
  const week = getWeek(weekId);
  if (week?.offDays.includes(date)) {
    throw new ApiError(409, `${date} is marked as an off day — unmark it before adding tasks`);
  }
}

function nextSortOrder(weekId: string, assignedDate: string | null): number {
  const row = db
    .prepare(
      'SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM tasks WHERE week_id = ? AND assigned_date IS ?',
    )
    .get(weekId, assignedDate) as { next: number };
  return row.next;
}

// ---------- state ----------

app.get('/api/state', (_req, res) => {
  const weeks = Object.fromEntries(allWeeks().map((w) => [w.id, w]));
  const settings = { savedColors: getSetting<string[]>('savedColors', []) };
  res.json({
    topics: allTopics(),
    tasks: allTasks(),
    bundles: allBundles(),
    weeks,
    settings,
    dayNotes: allDayNotes(),
  });
});

// ---------- day notes ----------

// Upsert the reflection note for a day; an empty note removes it.
app.put('/api/days/:date/note', (req, res) => {
  const date = req.params.date;
  if (!isDate(date)) throw new ApiError(400, 'invalid date');
  const note = typeof req.body.note === 'string' ? req.body.note.trim() : '';
  const week = getWeek(mondayOf(date));
  if (week?.offDays.includes(date)) {
    throw new ApiError(409, `${date} is an off day — reflections are for working days`);
  }
  if (note === '') {
    db.prepare('DELETE FROM day_notes WHERE date = ?').run(date);
  } else {
    db.prepare(
      'INSERT INTO day_notes (date, note) VALUES (?, ?) ON CONFLICT(date) DO UPDATE SET note = excluded.note',
    ).run(date, note);
  }
  res.json({ date, note });
});

// ---------- settings ----------

app.put('/api/settings/savedColors', (req, res) => {
  const colors = req.body.colors;
  if (!Array.isArray(colors) || colors.some((c) => typeof c !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(c))) {
    throw new ApiError(400, 'colors must be an array of hex colors like #3b82f6');
  }
  const deduped = [...new Set(colors.map((c: string) => c.toLowerCase()))];
  putSetting('savedColors', deduped);
  res.json({ savedColors: deduped });
});

// ---------- topics ----------

app.post('/api/topics', (req, res) => {
  const { name, color } = req.body;
  if (!name?.trim()) throw new ApiError(400, 'topic name is required');
  const topic = { id: randomUUID(), name: name.trim(), color: color || '#6b7280', deleted: false };
  db.prepare('INSERT INTO topics (id, name, color, deleted) VALUES (?, ?, ?, 0)').run(
    topic.id,
    topic.name,
    topic.color,
  );
  res.json(topic);
});

app.patch('/api/topics/:id', (req, res) => {
  const topic = getTopic(req.params.id);
  if (!topic) throw new ApiError(404, 'topic not found');
  const name = req.body.name !== undefined ? String(req.body.name).trim() : topic.name;
  if (!name) throw new ApiError(400, 'topic name is required');
  const color = req.body.color ?? topic.color;
  db.prepare('UPDATE topics SET name = ?, color = ? WHERE id = ?').run(name, color, topic.id);
  res.json({ ...topic, name, color });
});

// Soft delete; blocked when the given week still has incomplete tasks under this topic.
app.delete('/api/topics/:id', (req, res) => {
  const topic = getTopic(req.params.id);
  if (!topic) throw new ApiError(404, 'topic not found');
  const weekId = req.query.weekId as string | undefined;
  if (weekId) {
    const { n } = db
      .prepare(
        'SELECT COUNT(*) AS n FROM tasks WHERE topic_id = ? AND week_id = ? AND completed = 0',
      )
      .get(topic.id, weekId) as { n: number };
    if (n > 0) {
      throw new ApiError(
        409,
        `"${topic.name}" still has ${n} incomplete task${n === 1 ? '' : 's'} this week — finish or delete them first`,
      );
    }
  }
  db.prepare('UPDATE topics SET deleted = 1 WHERE id = ?').run(topic.id);
  res.json({ ...topic, deleted: true });
});

// ---------- weeks ----------

app.put('/api/weeks/:id', (req, res) => {
  const id = req.params.id;
  if (!isDate(id)) throw new ApiError(400, 'invalid week id');
  const existing = getWeek(id);
  const offDayBudget = req.body.offDayBudget ?? existing?.offDayBudget ?? 0;
  const offDays: string[] = req.body.offDays ?? existing?.offDays ?? [];
  const carryoverHandled = req.body.carryoverHandled ?? existing?.carryoverHandled ?? false;

  if (!Number.isInteger(offDayBudget) || offDayBudget < 0 || offDayBudget > 7) {
    throw new ApiError(400, 'offDayBudget must be an integer between 0 and 7');
  }
  if (offDays.length > offDayBudget) {
    throw new ApiError(
      409,
      `cannot have ${offDays.length} off days with a budget of ${offDayBudget} — unmark some days first`,
    );
  }
  for (const d of offDays) {
    requireWeekDate(id, d);
    const { n } = db
      .prepare('SELECT COUNT(*) AS n FROM tasks WHERE week_id = ? AND assigned_date = ?')
      .get(id, d) as { n: number };
    if (n > 0) throw new ApiError(409, `${d} has tasks assigned — move them before marking it off`);
  }

  db.prepare(
    `INSERT INTO weeks (id, off_day_budget, off_days, carryover_handled) VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET off_day_budget = excluded.off_day_budget,
       off_days = excluded.off_days, carryover_handled = excluded.carryover_handled`,
  ).run(id, offDayBudget, JSON.stringify(offDays), carryoverHandled ? 1 : 0);
  res.json({ id, offDayBudget, offDays, carryoverHandled });
});

// Copies selected unfinished tasks from the previous week into this week,
// re-creating bundles whose members travel together.
app.post('/api/weeks/:id/carryover', (req, res) => {
  const weekId = req.params.id;
  const taskIds: string[] = req.body.taskIds ?? [];
  const result = db.transaction(() => {
    const copied: Task[] = [];
    const bundleMap = new Map<string, string>(); // old bundle id -> new bundle id
    for (const oldId of taskIds) {
      const src = getTask(oldId);
      if (!src || src.completed) continue;
      let newBundleId: string | null = null;
      if (src.bundleId) {
        newBundleId = bundleMap.get(src.bundleId) ?? null;
        if (!newBundleId) {
          const srcBundle = getBundle(src.bundleId);
          newBundleId = randomUUID();
          bundleMap.set(src.bundleId, newBundleId);
          db.prepare('INSERT INTO bundles (id, week_id, name, sort_order) VALUES (?, ?, ?, ?)').run(
            newBundleId,
            weekId,
            srcBundle?.name ?? 'Bundle',
            srcBundle?.sortOrder ?? 0,
          );
        }
      }
      const task: Task = {
        ...src,
        id: randomUUID(),
        weekId,
        assignedDate: null,
        bundleId: newBundleId,
        sortOrder: nextSortOrder(weekId, null),
        completed: false,
        completedAt: null,
        carriedFromWeekId: src.weekId,
      };
      db.prepare(
        `INSERT INTO tasks (id, week_id, topic_id, title, description, time_of_day, estimate_minutes,
           assigned_date, bundle_id, sort_order, completed, completed_at, carried_from_week_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?)`,
      ).run(
        task.id,
        task.weekId,
        task.topicId,
        task.title,
        task.description,
        task.timeOfDay,
        task.estimateMinutes,
        task.assignedDate,
        task.bundleId,
        task.sortOrder,
        task.carriedFromWeekId,
      );
      copied.push(task);
    }
    // Bundles with only one carried member stay as single-task bundles? No —
    // dissolve them so a lone task isn't locked inside a group.
    for (const [, newBundleId] of bundleMap) {
      const members = bundleTasks(newBundleId);
      if (members.length === 1) {
        db.prepare('UPDATE tasks SET bundle_id = NULL WHERE bundle_id = ?').run(newBundleId);
        db.prepare('DELETE FROM bundles WHERE id = ?').run(newBundleId);
      }
    }
    db.prepare('UPDATE weeks SET carryover_handled = 1 WHERE id = ?').run(weekId);
    return copied.map((t) => getTask(t.id) ?? t);
  })();
  res.json({ tasks: result, bundles: allBundles(), weeks: Object.fromEntries(allWeeks().map((w) => [w.id, w])) });
});

// ---------- tasks ----------

app.post('/api/tasks', (req, res) => {
  const body = req.body as NewTaskInput;
  if (!body.title?.trim()) throw new ApiError(400, 'task title is required');
  if (!isDate(body.weekId)) throw new ApiError(400, 'invalid weekId');
  if (!getTopic(body.topicId)) throw new ApiError(400, 'unknown topic');
  const assignedDate = body.assignedDate ?? null;
  if (assignedDate) {
    if (!isDate(assignedDate)) throw new ApiError(400, 'invalid assignedDate');
    requireWeekDate(body.weekId, assignedDate);
    assertNotOffDay(body.weekId, assignedDate);
  }
  const task: Task = {
    id: randomUUID(),
    weekId: body.weekId,
    topicId: body.topicId,
    title: body.title.trim(),
    description: parseDescription(body.description),
    timeOfDay: parseTimeOfDay(body.timeOfDay),
    estimateMinutes: parseEstimate(body.estimateMinutes),
    assignedDate,
    bundleId: null,
    sortOrder: nextSortOrder(body.weekId, assignedDate),
    completed: false,
    completedAt: null,
    carriedFromWeekId: null,
  };
  db.prepare(
    `INSERT INTO tasks (id, week_id, topic_id, title, description, time_of_day, estimate_minutes,
       assigned_date, bundle_id, sort_order, completed, completed_at, carried_from_week_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 0, NULL, NULL)`,
  ).run(
    task.id,
    task.weekId,
    task.topicId,
    task.title,
    task.description,
    task.timeOfDay,
    task.estimateMinutes,
    task.assignedDate,
    task.sortOrder,
  );
  res.json(task);
});

app.patch('/api/tasks/:id', (req, res) => {
  const task = getTask(req.params.id);
  if (!task) throw new ApiError(404, 'task not found');
  const patch = req.body as TaskPatch;
  const next = { ...task };

  if (patch.title !== undefined) {
    if (!patch.title.trim()) throw new ApiError(400, 'task title is required');
    next.title = patch.title.trim();
  }
  if (patch.topicId !== undefined) {
    if (!getTopic(patch.topicId)) throw new ApiError(400, 'unknown topic');
    next.topicId = patch.topicId;
  }
  if (patch.description !== undefined) next.description = parseDescription(patch.description);
  if (patch.timeOfDay !== undefined) next.timeOfDay = parseTimeOfDay(patch.timeOfDay);
  if (patch.estimateMinutes !== undefined) next.estimateMinutes = parseEstimate(patch.estimateMinutes);
  if (patch.sortOrder !== undefined) next.sortOrder = patch.sortOrder;
  if (patch.completed !== undefined) {
    next.completed = Boolean(patch.completed);
    next.completedAt = next.completed ? new Date().toISOString() : null;
  }
  if (patch.assignedDate !== undefined) {
    if (task.bundleId) {
      throw new ApiError(409, 'task is part of a bundle — move the bundle instead');
    }
    if (patch.assignedDate !== null) {
      if (!isDate(patch.assignedDate)) throw new ApiError(400, 'invalid assignedDate');
      requireWeekDate(task.weekId, patch.assignedDate);
      assertNotOffDay(task.weekId, patch.assignedDate);
    }
    if (patch.assignedDate !== task.assignedDate) {
      next.assignedDate = patch.assignedDate;
      if (patch.sortOrder === undefined) {
        next.sortOrder = nextSortOrder(task.weekId, patch.assignedDate);
      }
    }
  }

  db.prepare(
    `UPDATE tasks SET topic_id = ?, title = ?, description = ?, time_of_day = ?, estimate_minutes = ?,
       assigned_date = ?, sort_order = ?, completed = ?, completed_at = ? WHERE id = ?`,
  ).run(
    next.topicId,
    next.title,
    next.description,
    next.timeOfDay,
    next.estimateMinutes,
    next.assignedDate,
    next.sortOrder,
    next.completed ? 1 : 0,
    next.completedAt,
    next.id,
  );
  res.json(next);
});

app.delete('/api/tasks/:id', (req, res) => {
  const task = getTask(req.params.id);
  if (!task) throw new ApiError(404, 'task not found');
  db.transaction(() => {
    db.prepare('DELETE FROM tasks WHERE id = ?').run(task.id);
    if (task.bundleId) {
      const remaining = bundleTasks(task.bundleId);
      if (remaining.length <= 1) {
        db.prepare('UPDATE tasks SET bundle_id = NULL WHERE bundle_id = ?').run(task.bundleId);
        db.prepare('DELETE FROM bundles WHERE id = ?').run(task.bundleId);
      }
    }
  })();
  res.json({ ok: true, bundles: allBundles(), tasks: allTasks() });
});

// ---------- bundles ----------

app.post('/api/bundles', (req, res) => {
  const { weekId, name, taskIds } = req.body as { weekId: string; name: string; taskIds: string[] };
  if (!name?.trim()) throw new ApiError(400, 'bundle name is required');
  if (!Array.isArray(taskIds) || taskIds.length < 2) {
    throw new ApiError(400, 'a bundle needs at least 2 tasks');
  }
  const bundle = db.transaction(() => {
    for (const id of taskIds) {
      const t = getTask(id);
      if (!t) throw new ApiError(400, `task ${id} not found`);
      if (t.weekId !== weekId) throw new ApiError(400, 'all tasks must belong to the same week');
      if (t.bundleId) throw new ApiError(409, `"${t.title}" is already in a bundle`);
      if (t.assignedDate) throw new ApiError(409, `"${t.title}" is already assigned to a day — bundles are created from pool tasks`);
    }
    const id = randomUUID();
    const { next } = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM bundles WHERE week_id = ?')
      .get(weekId) as { next: number };
    db.prepare('INSERT INTO bundles (id, week_id, name, sort_order) VALUES (?, ?, ?, ?)').run(
      id,
      weekId,
      name.trim(),
      next,
    );
    const setBundle = db.prepare('UPDATE tasks SET bundle_id = ? WHERE id = ?');
    taskIds.forEach((taskId) => setBundle.run(id, taskId));
    return { id, weekId, name: name.trim(), sortOrder: next };
  })();
  res.json({ bundle, tasks: allTasks() });
});

app.patch('/api/bundles/:id', (req, res) => {
  const bundle = getBundle(req.params.id);
  if (!bundle) throw new ApiError(404, 'bundle not found');
  const name = req.body.name !== undefined ? String(req.body.name).trim() : bundle.name;
  if (!name) throw new ApiError(400, 'bundle name is required');
  db.prepare('UPDATE bundles SET name = ? WHERE id = ?').run(name, bundle.id);
  res.json({ ...bundle, name });
});

// Move every member of the bundle to a day (or back to the pool) atomically.
app.post('/api/bundles/:id/assign', (req, res) => {
  const bundle = getBundle(req.params.id);
  if (!bundle) throw new ApiError(404, 'bundle not found');
  const date: string | null = req.body.date ?? null;
  if (date !== null) {
    if (!isDate(date)) throw new ApiError(400, 'invalid date');
    requireWeekDate(bundle.weekId, date);
    assertNotOffDay(bundle.weekId, date);
  }
  db.transaction(() => {
    const base = nextSortOrder(bundle.weekId, date);
    bundleTasks(bundle.id).forEach((t, i) => {
      db.prepare('UPDATE tasks SET assigned_date = ?, sort_order = ? WHERE id = ?').run(
        date,
        base + i,
        t.id,
      );
    });
  })();
  res.json({ tasks: allTasks() });
});

app.post('/api/bundles/:id/members', (req, res) => {
  const bundle = getBundle(req.params.id);
  if (!bundle) throw new ApiError(404, 'bundle not found');
  const { add, remove } = req.body as { add?: string[]; remove?: string[] };
  db.transaction(() => {
    for (const id of add ?? []) {
      const t = getTask(id);
      if (!t) throw new ApiError(400, `task ${id} not found`);
      if (t.bundleId) throw new ApiError(409, `"${t.title}" is already in a bundle`);
      const members = bundleTasks(bundle.id);
      const location = members[0]?.assignedDate ?? null;
      db.prepare('UPDATE tasks SET bundle_id = ?, assigned_date = ? WHERE id = ?').run(
        bundle.id,
        location,
        id,
      );
    }
    for (const id of remove ?? []) {
      db.prepare('UPDATE tasks SET bundle_id = NULL WHERE id = ? AND bundle_id = ?').run(
        id,
        bundle.id,
      );
    }
    // dissolve if fewer than 2 members remain
    if (bundleTasks(bundle.id).length < 2) {
      db.prepare('UPDATE tasks SET bundle_id = NULL WHERE bundle_id = ?').run(bundle.id);
      db.prepare('DELETE FROM bundles WHERE id = ?').run(bundle.id);
    }
  })();
  res.json({ tasks: allTasks(), bundles: allBundles() });
});

// Dissolve the bundle; members keep their current assignment.
app.post('/api/bundles/:id/unbundle', (req, res) => {
  const bundle = getBundle(req.params.id);
  if (!bundle) throw new ApiError(404, 'bundle not found');
  db.transaction(() => {
    db.prepare('UPDATE tasks SET bundle_id = NULL WHERE bundle_id = ?').run(bundle.id);
    db.prepare('DELETE FROM bundles WHERE id = ?').run(bundle.id);
  })();
  res.json({ tasks: allTasks(), bundles: allBundles() });
});

// ---------- error handling ----------

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: err.message });
  } else {
    console.error(err);
    res.status(500).json({ error: 'internal server error' });
  }
});

const port = 3001;
app.listen(port, () => {
  console.log(`weekly-todo API listening on http://localhost:${port}`);
});
