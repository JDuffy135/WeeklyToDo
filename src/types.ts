export type TimeOfDay = 'morning' | 'afternoon' | 'evening';

export interface Topic {
  id: string;
  name: string;
  color: string;
  deleted: boolean;
}

export interface Task {
  id: string;
  weekId: string; // Monday 'YYYY-MM-DD' of the week this task belongs to
  topicId: string;
  title: string;
  description: string | null;
  timeOfDay: TimeOfDay | null;
  estimateMinutes: number | null;
  assignedDate: string | null; // date within the week, or null = weekly pool
  bundleId: string | null;
  sortOrder: number;
  completed: boolean;
  completedAt: string | null;
  carriedFromWeekId: string | null;
}

export interface Bundle {
  id: string;
  weekId: string;
  name: string;
  sortOrder: number;
}

export interface Week {
  id: string; // Monday 'YYYY-MM-DD'
  offDayBudget: number;
  offDays: string[]; // dates marked off; length <= offDayBudget
  carryoverHandled: boolean;
}

export interface Settings {
  savedColors: string[];
}

export interface AppState {
  topics: Topic[];
  tasks: Task[];
  bundles: Bundle[];
  weeks: Record<string, Week>;
  settings: Settings;
  /** Reflection notes keyed by date ('YYYY-MM-DD'). */
  dayNotes: Record<string, string>;
}

export interface NewTaskInput {
  weekId: string;
  topicId: string;
  title: string;
  description?: string | null;
  timeOfDay?: TimeOfDay | null;
  estimateMinutes?: number | null;
  assignedDate?: string | null;
}

export type TaskPatch = Partial<
  Pick<
    Task,
    | 'topicId'
    | 'title'
    | 'description'
    | 'timeOfDay'
    | 'estimateMinutes'
    | 'assignedDate'
    | 'sortOrder'
    | 'completed'
  >
>;
