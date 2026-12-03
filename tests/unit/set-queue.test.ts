import { describe, it, expect, beforeEach } from "vitest";
import { enqueue, dequeue, readQueue, isOffline } from "@/lib/set-queue";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  } as Storage;
});
const base = { workoutId: "w1", itemId: "i1", setNo: 1, done: true, values: { weight: "100", reps: "5" }, asTest: false };

describe("offline set queue", () => {
  it("keeps the latest edit per set and clears it once saved", () => {
    enqueue({ ...base, at: 1 });
    enqueue({ ...base, values: { weight: "102.5", reps: "5" }, at: 2 });
    expect(Object.values(readQueue("w1"))).toHaveLength(1);
    expect(readQueue("w1")["i1:1"].values.weight).toBe("102.5");
    dequeue({ ...base, at: 1 }); // an older send finishing late must not drop the newer edit
    expect(readQueue("w1")["i1:1"]).toBeDefined();
    dequeue({ ...base, at: 2 });
    expect(readQueue("w1")).toEqual({});
    expect(store.size).toBe(0);
  });
  it("keeps clients apart when a coach logs for them", () => {
    enqueue({ ...base, athleteId: "a1", at: 1 });
    expect(readQueue("w1")).toEqual({});
    expect(readQueue("w1", "a1")["i1:1"]).toBeDefined();
  });
  it("tells a lost connection from a refused save", () => {
    expect(isOffline(new TypeError("Failed to fetch"))).toBe(true);
    expect(isOffline(new TypeError("Load failed"))).toBe(true);
    expect(isOffline(new Error("Something else"))).toBe(false);
  });
});
