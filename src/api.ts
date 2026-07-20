import type {
  AppState,
  Bundle,
  NewTaskInput,
  Task,
  TaskPatch,
  Topic,
  Week,
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'content-type': 'application/json' },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error ?? `request failed (${res.status})`);
  }
  return body as T;
}

export const api = {
  getState: () => request<AppState>('/api/state'),

  createTopic: (name: string, color: string) =>
    request<Topic>('/api/topics', { method: 'POST', body: JSON.stringify({ name, color }) }),
  updateTopic: (id: string, patch: { name?: string; color?: string }) =>
    request<Topic>(`/api/topics/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteTopic: (id: string, weekId: string) =>
    request<Topic>(`/api/topics/${id}?weekId=${weekId}`, { method: 'DELETE' }),

  putDayNote: (date: string, note: string) =>
    request<{ date: string; note: string }>(`/api/days/${date}/note`, {
      method: 'PUT',
      body: JSON.stringify({ note }),
    }),

  saveColors: (colors: string[]) =>
    request<{ savedColors: string[] }>('/api/settings/savedColors', {
      method: 'PUT',
      body: JSON.stringify({ colors }),
    }),

  putWeek: (week: Week) =>
    request<Week>(`/api/weeks/${week.id}`, { method: 'PUT', body: JSON.stringify(week) }),
  carryover: (weekId: string, taskIds: string[]) =>
    request<{ tasks: Task[]; bundles: Bundle[]; weeks: Record<string, Week> }>(
      `/api/weeks/${weekId}/carryover`,
      { method: 'POST', body: JSON.stringify({ taskIds }) },
    ),

  createTask: (input: NewTaskInput) =>
    request<Task>('/api/tasks', { method: 'POST', body: JSON.stringify(input) }),
  updateTask: (id: string, patch: TaskPatch) =>
    request<Task>(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteTask: (id: string) =>
    request<{ ok: true; bundles: Bundle[]; tasks: Task[] }>(`/api/tasks/${id}`, {
      method: 'DELETE',
    }),

  createBundle: (weekId: string, name: string, taskIds: string[]) =>
    request<{ bundle: Bundle; tasks: Task[] }>('/api/bundles', {
      method: 'POST',
      body: JSON.stringify({ weekId, name, taskIds }),
    }),
  renameBundle: (id: string, name: string) =>
    request<Bundle>(`/api/bundles/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
  assignBundle: (id: string, date: string | null) =>
    request<{ tasks: Task[] }>(`/api/bundles/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({ date }),
    }),
  bundleMembers: (id: string, changes: { add?: string[]; remove?: string[] }) =>
    request<{ tasks: Task[]; bundles: Bundle[] }>(`/api/bundles/${id}/members`, {
      method: 'POST',
      body: JSON.stringify(changes),
    }),
  unbundle: (id: string) =>
    request<{ tasks: Task[]; bundles: Bundle[] }>(`/api/bundles/${id}/unbundle`, {
      method: 'POST',
    }),
};
