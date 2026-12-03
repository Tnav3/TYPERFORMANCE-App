"use client";
// Search box that filters a server-rendered list: hides children of #{listId} whose
// data-name doesn't contain the text. Keeps the list itself a server component.
import { useState } from "react";
import { Search } from "lucide-react";

export function ListSearch({ listId, placeholder }: { listId: string; placeholder: string }) {
  const [q, setQ] = useState("");
  const [none, setNone] = useState(false);
  const filter = (v: string) => {
    setQ(v);
    const needle = v.trim().toLowerCase();
    let shown = 0;
    document.querySelectorAll<HTMLElement>(`#${listId} > [data-name]`).forEach((el) => {
      const hit = !needle || (el.dataset.name ?? "").includes(needle);
      el.hidden = !hit;
      if (hit) shown++;
    });
    setNone(shown === 0);
  };
  return (
    <div className="mb-3">
      <label className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 focus-within:border-brand">
        <Search size={16} className="shrink-0 text-muted" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => filter(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="min-w-0 flex-1 bg-transparent text-text outline-none"
        />
      </label>
      {none && <p className="mt-2 text-sm text-muted">No exercise matches “{q.trim()}”.</p>}
    </div>
  );
}
