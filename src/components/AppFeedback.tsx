"use client";
// App-wide "something is happening" feedback, so slow gym wifi never looks like a dead tap:
// 1. A thin bar at the top while moving to another page.
// 2. The tapped submit button dims and can't be tapped twice until the save finishes
//    (React resets the form when a server action completes; we clear on that, on a page
//    change, or after 10 s at the latest).
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Is this a React <form action={serverAction}>? (React keeps the props on the element.) */
function hasActionFn(form: HTMLFormElement) {
  if ((form.getAttribute("action") ?? "").startsWith("javascript:")) return true; // server-rendered
  const key = Object.keys(form).find((k) => k.startsWith("__reactProps$"));
  const props = key ? (form as unknown as Record<string, { action?: unknown }>)[key] : null;
  return typeof props?.action === "function";
}

export function AppFeedback() {
  const path = usePathname();
  const search = useSearchParams();
  const [loading, setLoading] = useState(false);
  const busy = useRef(new Set<HTMLElement>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearBusy = () => {
    busy.current.forEach((b) => b.removeAttribute("data-busy"));
    busy.current.clear();
  };

  // Page changed: stop the bar, release buttons
  useEffect(() => {
    setLoading(false);
    clearBusy();
  }, [path, search]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      // (Next <Link> cancels the native click itself, so defaultPrevented is expected here)
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      let url: URL;
      try {
        url = new URL(a.href);
      } catch {
        return;
      }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page / hash
      setLoading(true);
    };
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      // Plain GET forms (filters) navigate; the bar covers those
      if (form.method === "get" && !e.defaultPrevented) {
        setLoading(true);
        return;
      }
      // Only server-action forms (<form action={fn}>). Forms handled in code (onSubmit +
      // preventDefault) show their own state, so leave those alone.
      if (e.defaultPrevented && !hasActionFn(form)) return;
      const btn = (e.submitter as HTMLElement | null) ?? form.querySelector<HTMLElement>("button:not([type=button])");
      if (!btn || btn.closest("[data-no-busy]")) return;
      btn.setAttribute("data-busy", "");
      busy.current.add(btn);
      const release = () => {
        btn.removeAttribute("data-busy");
        busy.current.delete(btn);
      };
      form.addEventListener("reset", release, { once: true });
      setTimeout(release, 10000);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("submit", onSubmit);
    };
  }, []);

  // Never leave the bar stuck (e.g. a link to a file, or a redirect back to the same page)
  useEffect(() => {
    if (!loading) return;
    timer.current = setTimeout(() => setLoading(false), 12000);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [loading]);

  return loading ? (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden">
      <div className="app-progress h-full bg-brand" />
    </div>
  ) : null;
}
