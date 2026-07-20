import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api } from './api';
import type { AppState, NewTaskInput, TaskPatch, Week } from './types';

interface Store {
  state: AppState | null;
  error: string | null;
  clearError: () => void;

  createTopic: (name: string, color: string) => Promise<boolean>;
  updateTopic: (id: string, patch: { name?: string; color?: string }) => Promise<boolean>;
  deleteTopic: (id: string, weekId: string) => Promise<boolean>;

  saveColors: (colors: string[]) => Promise<boolean>;
  putDayNote: (date: string, note: string) => Promise<boolean>;

  putWeek: (week: Week) => Promise<boolean>;
  carryover: (weekId: string, taskIds: string[]) => Promise<boolean>;

  createTask: (input: NewTaskInput) => Promise<boolean>;
  updateTask: (id: string, patch: TaskPatch) => Promise<boolean>;
  deleteTask: (id: string) => Promise<boolean>;

  createBundle: (weekId: string, name: string, taskIds: string[]) => Promise<boolean>;
  renameBundle: (id: string, name: string) => Promise<boolean>;
  assignBundle: (id: string, date: string | null) => Promise<boolean>;
  bundleMembers: (id: string, changes: { add?: string[]; remove?: string[] }) => Promise<boolean>;
  unbundle: (id: string) => Promise<boolean>;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const errorTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    api
      .getState()
      .then(setState)
      .catch((e) => setError(e.message));
  }, []);

  const showError = useCallback((message: string) => {
    setError(message);
    clearTimeout(errorTimer.current);
    errorTimer.current = setTimeout(() => setError(null), 6000);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  /**
   * Runs an API call and merges its result into state. Returns true on
   * success so callers (forms, dialogs) know whether to close.
   */
  const run = useCallback(
    async (fn: () => Promise<Partial<AppState> | void>): Promise<boolean> => {
      try {
        const patch = await fn();
        if (patch) setState((s) => (s ? { ...s, ...patch } : s));
        return true;
      } catch (e) {
        showError(e instanceof Error ? e.message : String(e));
        return false;
      }
    },
    [showError],
  );

  const store: Store = {
    state,
    error,
    clearError,

    createTopic: (name, color) =>
      run(async () => {
        const topic = await api.createTopic(name, color);
        return { topics: [...state!.topics, topic] };
      }),
    updateTopic: (id, patch) =>
      run(async () => {
        const topic = await api.updateTopic(id, patch);
        return { topics: state!.topics.map((t) => (t.id === id ? topic : t)) };
      }),
    deleteTopic: (id, weekId) =>
      run(async () => {
        const topic = await api.deleteTopic(id, weekId);
        return { topics: state!.topics.map((t) => (t.id === id ? topic : t)) };
      }),

    saveColors: (colors) =>
      run(async () => {
        const res = await api.saveColors(colors);
        return { settings: { ...state!.settings, savedColors: res.savedColors } };
      }),

    putDayNote: (date, note) =>
      run(async () => {
        const res = await api.putDayNote(date, note);
        const dayNotes = { ...state!.dayNotes };
        if (res.note === '') delete dayNotes[res.date];
        else dayNotes[res.date] = res.note;
        return { dayNotes };
      }),

    putWeek: (week) =>
      run(async () => {
        const saved = await api.putWeek(week);
        return { weeks: { ...state!.weeks, [saved.id]: saved } };
      }),
    carryover: (weekId, taskIds) =>
      run(async () => {
        const res = await api.carryover(weekId, taskIds);
        return {
          tasks: [...state!.tasks, ...res.tasks],
          bundles: res.bundles,
          weeks: res.weeks,
        };
      }),

    createTask: (input) =>
      run(async () => {
        const task = await api.createTask(input);
        return { tasks: [...state!.tasks, task] };
      }),
    updateTask: (id, patch) =>
      run(async () => {
        const task = await api.updateTask(id, patch);
        return { tasks: state!.tasks.map((t) => (t.id === id ? task : t)) };
      }),
    deleteTask: (id) =>
      run(async () => {
        const res = await api.deleteTask(id);
        return { tasks: res.tasks, bundles: res.bundles };
      }),

    createBundle: (weekId, name, taskIds) =>
      run(async () => {
        const res = await api.createBundle(weekId, name, taskIds);
        return { bundles: [...state!.bundles, res.bundle], tasks: res.tasks };
      }),
    renameBundle: (id, name) =>
      run(async () => {
        const bundle = await api.renameBundle(id, name);
        return { bundles: state!.bundles.map((b) => (b.id === id ? bundle : b)) };
      }),
    assignBundle: (id, date) =>
      run(async () => {
        const res = await api.assignBundle(id, date);
        return { tasks: res.tasks };
      }),
    bundleMembers: (id, changes) =>
      run(async () => {
        const res = await api.bundleMembers(id, changes);
        return { tasks: res.tasks, bundles: res.bundles };
      }),
    unbundle: (id) =>
      run(async () => {
        const res = await api.unbundle(id);
        return { tasks: res.tasks, bundles: res.bundles };
      }),
  };

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used within StoreProvider');
  return store;
}
