"use client";
// The bottom of Home: the nice-to-haves (team, booking, today's quote) as one row of small
// tiles instead of three full cards. Tap a tile to open it; booking goes straight to /book.
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { CalendarPlus, Quote, Users } from "lucide-react";

export function HomeExtras({
  team,
  booking,
  quote,
}: {
  team: ReactNode;
  booking: { label: string; cadence: string | null } | null;
  quote: { body: string; author: string | null; source?: string | null } | null;
}) {
  const [open, setOpen] = useState<"team" | "quote" | null>(null);
  if (!team && !booking && !quote) return null;
  const tile = "flex min-h-16 flex-1 flex-col items-center justify-center gap-1 rounded-2xl border px-2 text-center text-xs font-bold";
  const off = "border-line bg-surface text-text";
  const on = "border-brand bg-brand/10 text-brand";
  return (
    <section className="mb-5" aria-label="Extras">
      <div className="flex gap-2">
        {team && (
          <button type="button" aria-expanded={open === "team"} onClick={() => setOpen(open === "team" ? null : "team")} className={`${tile} ${open === "team" ? on : off}`}>
            <Users size={18} aria-hidden /> Team
          </button>
        )}
        {booking && (
          <Link href="/book" className={`${tile} ${off}`}>
            <CalendarPlus size={18} aria-hidden /> Book
          </Link>
        )}
        {quote && (
          <button type="button" aria-expanded={open === "quote"} onClick={() => setOpen(open === "quote" ? null : "quote")} className={`${tile} ${open === "quote" ? on : off}`}>
            <Quote size={18} aria-hidden /> Today&apos;s fuel
          </button>
        )}
      </div>
      {open === "team" && <div className="mt-3">{team}</div>}
      {open === "quote" && quote && (
        <figure className="mt-3 rounded-2xl border border-line bg-surface px-4 py-3.5">
          <blockquote className="text-base font-bold leading-snug">{quote.body}</blockquote>
          {quote.author && (
            <figcaption className="mt-2 text-xs">
              <span className="font-black uppercase tracking-wide text-brand">{quote.author}</span>
              {quote.source && <span className="text-muted"> · {quote.source}</span>}
            </figcaption>
          )}
        </figure>
      )}
    </section>
  );
}
