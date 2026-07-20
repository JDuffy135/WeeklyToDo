# Weekly To-Do

A local weekly planner: build a pool of tasks for the week (Mon–Sun), then each
morning drag a few of them — or a pre-made **bundle** — onto today and check
them off as you go.

## Run it

```sh
npm install   # first time only
npm run dev
```

Then open http://localhost:5173. This starts both the UI (Vite) and the API
(Express + SQLite on port 3001).

## How it works

- **Topics** are global (Interview prep, Spanish, …). Every task belongs to one
  ("Misc" exists by default). Pick any color with the color wheel and save
  favorites for reuse. A topic can't be deleted while it still has incomplete
  tasks in the week you're viewing; deleting it never deletes its tasks.
- **Weekly pool**: add 10–15 tasks on Monday (collapsible via the ⟨ button —
  you can still drop tasks onto the collapsed rail). Tasks have a name and an
  optional description (click the name to expand it), an optional
  morning/afternoon/evening label, and an estimate in hours snapped to quarter
  hours (under an hour shows as minutes; 0 means "&lt;15m").
- **Bundles** group tasks that should happen on the same day. A bundle drags
  onto a day as one unit; its tasks check off individually. Un-bundle any time.
- **Off days**: when a new week starts you pick an off-day budget. Mark
  specific days off (up to the budget) — they refuse tasks until unmarked.
  Changing the budget mid-week requires accepting a warning.
- **History**: navigate to any past week (arrows or the 📅 Calendar year view);
  it stays editable so you can backfill days you forgot to log.
- **Reflections**: every working day has a small "✎ reflection" slot at the
  bottom — jot how the day went and read it back when browsing past weeks.
  (Off days don't take notes; clearing a note deletes it.)
- **Dark mode**: 🌙/☀️ toggle in the header; the choice sticks per machine.
- **Carryover**: on a fresh week you're offered last week's unfinished tasks to
  copy forward (bundles included). Last week's record is never modified.

## Your data

Everything lives in `data/weekly-todo.db` (SQLite). To move to another
machine: stop the app (`Ctrl-C`, so the WAL is checkpointed) and copy that one
file into the other machine's `data/` folder.
