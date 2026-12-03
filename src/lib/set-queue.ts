// Sets that couldn't reach the server (gym with no signal) wait on the phone and are sent
// when the connection is back. One entry per set (the latest wins), kept per workout in
// localStorage so they survive the app being closed. Saving a set is idempotent server-side.
export type QueuedSet = {
  workoutId: string;
  athleteId?: string;
  itemId: string;
  setNo: number;
  done: boolean;
  values: Record<string, string>;
  asTest: boolean;
  at: number; // when it was queued; used so an older send can't clear a newer edit
};

const key = (workoutId: string, athleteId?: string) => `typ-setq:${workoutId}:${athleteId ?? "me"}`;
export const setKey = (itemId: string, setNo: number) => `${itemId}:${setNo}`;

export function readQueue(workoutId: string, athleteId?: string): Record<string, QueuedSet> {
  try {
    return JSON.parse(localStorage.getItem(key(workoutId, athleteId)) ?? "{}") as Record<string, QueuedSet>;
  } catch {
    return {};
  }
}

function write(workoutId: string, athleteId: string | undefined, q: Record<string, QueuedSet>) {
  try {
    if (Object.keys(q).length) localStorage.setItem(key(workoutId, athleteId), JSON.stringify(q));
    else localStorage.removeItem(key(workoutId, athleteId));
  } catch {
    /* storage full or blocked: the in-page retry still works */
  }
}

export function enqueue(s: QueuedSet) {
  const q = readQueue(s.workoutId, s.athleteId);
  q[setKey(s.itemId, s.setNo)] = s;
  write(s.workoutId, s.athleteId, q);
}

/** Remove a set once it's saved, unless it was edited again since (newer `at`). */
export function dequeue(s: Pick<QueuedSet, "workoutId" | "athleteId" | "itemId" | "setNo" | "at">) {
  const q = readQueue(s.workoutId, s.athleteId);
  const k = setKey(s.itemId, s.setNo);
  if (q[k] && q[k].at <= s.at) {
    delete q[k];
    write(s.workoutId, s.athleteId, q);
  }
}

/** A thrown server-action call (as opposed to { ok: false }) means it never reached us. */
export function isOffline(err: unknown) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const m = String((err as Error)?.message ?? err).toLowerCase();
  return m.includes("fetch") || m.includes("network") || m.includes("load failed") || m.includes("connection");
}
