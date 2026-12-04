"use client";
// Coach: recommended swaps for one exercise. Tap a similar exercise (or search) and say
// what it's for: no equipment, pain, or any reason. Clients see these first when swapping.
import { useEffect, useState, useTransition } from "react";
import { Search, Star, X } from "lucide-react";
import { swapOptions, type SwapOption } from "@/app/train/exercise-actions";
import { addSwapPick, listSwapPicks, removeSwapPick, type SwapPick } from "@/app/coach/library/swap-actions";

const FOR = [
  ["equipment", "No equipment"],
  ["pain", "Pain / niggle"],
  ["any", "Any reason"],
] as const;
const forLabel = (r: string) => FOR.find(([k]) => k === r)?.[1] ?? r;

export function SwapPicksEditor({ exerciseId }: { exerciseId: string }) {
  const [picks, setPicks] = useState<SwapPick[] | null>(null);
  const [reason, setReason] = useState<"equipment" | "pain" | "any">("equipment");
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState<{ suggested: SwapOption[]; results: SwapOption[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const reload = () => listSwapPicks(exerciseId).then(setPicks);
  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseId]);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      swapOptions(exerciseId, reason === "any" ? null : reason, q).then((r) => live && r.data && setOpts(r.data));
    }, q ? 250 : 0);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [exerciseId, reason, q]);

  const add = (o: SwapOption) =>
    start(async () => {
      setError(null);
      const r = await addSwapPick({ exerciseId, swapId: o.id, reason, note });
      if (!r.ok) setError(r.error ?? "Couldn't add it.");
      else {
        setNote("");
        await reload();
      }
    });
  const remove = (p: SwapPick) =>
    start(async () => {
      const r = await removeSwapPick({ exerciseId, swapId: p.swapId, reason: p.reason });
      if (!r.ok) setError(r.error ?? "Couldn't remove it.");
      else await reload();
    });

  const taken = new Set((picks ?? []).filter((p) => p.reason === reason).map((p) => p.swapId));
  const list = (q.trim().length >= 2 ? opts?.results : opts?.suggested)?.filter((o) => !taken.has(o.id)).slice(0, 8) ?? [];

  return (
    <details className="mt-4 rounded-xl border border-line bg-surface-2 p-3" open={!!picks?.length}>
      <summary className="cursor-pointer text-sm font-bold">
        <Star size={13} className="-mt-0.5 mr-1 inline text-brand" fill="currentColor" aria-hidden />
        Recommended swaps {picks ? `(${picks.length})` : ""}
      </summary>
      <p className="mt-1 text-xs text-muted">Clients see these first, with your note, when they swap this exercise.</p>

      {picks && picks.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {picks.map((p) => (
            <li key={`${p.swapId}-${p.reason}`} className="flex items-start gap-2 rounded-lg bg-surface px-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="font-bold">{p.name}</span> <span className="text-xs text-muted">· {forLabel(p.reason)}</span>
                {p.note && <span className="block text-xs text-text/80">{p.note}</span>}
              </span>
              <button type="button" onClick={() => remove(p)} disabled={pending} className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted" aria-label={`Remove ${p.name}`}>
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 space-y-2">
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="What it's for">
          {FOR.map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={reason === k}
              onClick={() => setReason(k)}
              className={`min-h-9 rounded-full border px-3 text-xs font-bold ${reason === k ? "border-brand bg-brand text-white" : "border-line"}`}
            >
              {l}
            </button>
          ))}
        </div>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          placeholder="Note for the client (optional), e.g. Use a backpack for load"
          className="min-h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-text placeholder:text-muted/60"
        />
        <label className="flex min-h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3">
          <Search size={14} className="text-muted" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all exercises" className="min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-muted/60" />
        </label>
        {error && <p className="text-sm font-bold text-brand">{error}</p>}
        <p className="text-xs text-muted">{q.trim().length >= 2 ? "Search results" : "Similar exercises"}: tap to add as a pick for {forLabel(reason).toLowerCase()}</p>
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
          {!opts ? (
            <li className="p-3 text-center text-xs text-muted">Loading…</li>
          ) : list.length === 0 ? (
            <li className="p-3 text-center text-xs text-muted">Nothing found.</li>
          ) : (
            list.map((o) => (
              <li key={o.id}>
                <button type="button" disabled={pending} onClick={() => add(o)} className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm disabled:opacity-60">
                  <span className="min-w-0 flex-1 truncate">{o.name}</span>
                  <span className="shrink-0 text-xs font-extrabold text-brand">+ Add</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </details>
  );
}
