"use client";

import { useEffect, useRef } from "react";
import { Icon, LogoMark, type IconName } from "./ui";

export type View = "overview" | "leaderboard" | "launches" | "heatmap" | "map" | "watchlist";

export const NAV: { id: View; label: string; icon: IconName; title: string; sub: string }[] = [
  { id: "overview", label: "Overview", icon: "overview", title: "Overview", sub: "A live read of Solana's long tail" },
  { id: "leaderboard", label: "Leaderboard", icon: "board", title: "Breakout Leaderboard", sub: "Every pool, ranked 0–100 and sortable by any column" },
  { id: "launches", label: "Launches", icon: "launch", title: "Fresh launches", sub: "Pools created in the last 48 hours" },
  { id: "heatmap", label: "Heat grid", icon: "heat", title: "Heat grid", sub: "Average Breakout Score by venue and pool age" },
  { id: "map", label: "Map", icon: "map", title: "Liquidity vs. score", sub: "Where each pool sits on depth and momentum" },
  { id: "watchlist", label: "Watchlist", icon: "watch", title: "Watchlist", sub: "Pools you starred, saved in this browser" },
];

export function ThemeToggle({ theme, onToggle, className = "" }: { theme: "dark" | "light"; onToggle: () => void; className?: string }) {
  return (
    <button
      onClick={onToggle}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      title={theme === "dark" ? "Light theme" : "Dark theme"}
      className={"flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 transition hover:border-line-strong hover:text-ink " + className}
    >
      <Icon name={theme === "dark" ? "sun" : "moon"} size={15} />
    </button>
  );
}

export function SidebarBody(props: {
  view: View;
  onView: (v: View) => void;
  counts: Partial<Record<View, number>>;
  theme: "dark" | "light";
  onTheme: () => void;
  source: string | null;
}) {
  const srcLabel = props.source === "coingecko-pro" ? "CoinGecko Pro API" : props.source === "coingecko-demo" ? "CoinGecko Demo API" : "GeckoTerminal API";
  return (
    <div className="flex h-full flex-col">
      <a href="/" className="flex items-center gap-2.5 px-5 pb-5 pt-5">
        <LogoMark size={30} />
        <span className="leading-none">
          <span className="block font-serif text-[23px] text-ink">Long-Tail</span>
          <span className="mt-0.5 block text-[11.5px] font-medium tracking-wide text-mute">Breakout Radar</span>
        </span>
      </a>
      <nav className="flex-1 overflow-y-auto px-3" aria-label="Views">
        <div className="px-2 pb-1.5 text-[11px] font-medium text-faint">Explore</div>
        {NAV.filter((n) => n.id !== "watchlist").map((n) => (
          <NavItem key={n.id} n={n} active={props.view === n.id} count={props.counts[n.id]} onClick={() => props.onView(n.id)} />
        ))}
        <div className="mt-5 px-2 pb-1.5 text-[11px] font-medium text-faint">Mine</div>
        {NAV.filter((n) => n.id === "watchlist").map((n) => (
          <NavItem key={n.id} n={n} active={props.view === n.id} count={props.counts[n.id]} onClick={() => props.onView(n.id)} />
        ))}
      </nav>
      <div className="space-y-3 border-t border-line px-5 py-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[12px] text-mute">
            <span className="h-1.5 w-1.5 rounded-full bg-up" />
            Solana · live
          </span>
          <ThemeToggle theme={props.theme} onToggle={props.onTheme} />
        </div>
        <div className="text-[11px] leading-relaxed text-faint">
          Data: <a className="underline decoration-line-strong underline-offset-2 hover:text-ink" href="https://www.geckoterminal.com" target="_blank" rel="noopener noreferrer">GeckoTerminal</a> /{" "}
          <a className="underline decoration-line-strong underline-offset-2 hover:text-ink" href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer">CoinGecko API</a>
          <span className="block">via {srcLabel}</span>
        </div>
      </div>
    </div>
  );
}

function NavItem({ n, active, count, onClick }: { n: (typeof NAV)[number]; active: boolean; count?: number; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={
        "group relative mb-0.5 flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition " +
        (active ? "bg-elev text-ink shadow-[inset_0_0_0_1px_var(--line)]" : "text-mute hover:bg-hover hover:text-ink")
      }
    >
      {active && <span className="absolute -left-3 top-2 h-5 w-[3px] rounded-r bg-signal" />}
      <Icon name={n.icon} size={16} className={active ? "text-signal" : "text-faint group-hover:text-ink-2"} />
      <span className="flex-1 font-medium">{n.label}</span>
      {count !== undefined && <span className="num rounded-md bg-sunk px-1.5 py-px text-[11px] text-mute">{count}</span>}
    </button>
  );
}

export function Sidebar(props: Parameters<typeof SidebarBody>[0]) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[240px] border-r border-line bg-side lg:block">
      <SidebarBody {...props} />
    </aside>
  );
}

export function Drawer(props: Parameters<typeof SidebarBody>[0] & { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!props.open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props]);
  if (!props.open) return null;
  return (
    <div className="fixed inset-0 z-[60] lg:hidden">
      <div className="absolute inset-0 bg-black/60" onClick={props.onClose} />
      <div className="drawer-in absolute inset-y-0 left-0 w-[272px] max-w-[84vw] border-r border-line bg-side shadow-[var(--shadow-pop)]">
        <button onClick={props.onClose} aria-label="Close menu" className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-2">
          <Icon name="close" size={14} />
        </button>
        <SidebarBody {...props} onView={(v) => { props.onView(v); props.onClose(); }} />
      </div>
    </div>
  );
}

/** Mobile/tablet segmented view switcher (scrolls horizontally, active segment auto-centred). */
export function SegmentedNav({ view, onView, counts }: { view: View; onView: (v: View) => void; counts: Partial<Record<View, number>> }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[aria-current="page"]');
    el?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [view]);
  return (
    <div className="relative lg:hidden">
      <div ref={ref} className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line bg-canvas px-3 py-2" role="tablist" aria-label="Views">
        {NAV.map((n) => {
          const active = view === n.id;
          const c = counts[n.id];
          return (
            <button
              key={n.id}
              role="tab"
              aria-current={active ? "page" : undefined}
              aria-selected={active}
              onClick={() => onView(n.id)}
              className={"flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition " + (active ? "border-line-strong bg-elev text-ink" : "border-transparent text-mute hover:text-ink")}
            >
              <Icon name={n.icon} size={14} className={active ? "text-signal" : ""} />
              {n.label}
              {c !== undefined && c > 0 && n.id !== "overview" && <span className="num text-[11px] text-faint">{c}</span>}
            </button>
          );
        })}
      </div>
      <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-canvas to-transparent" />
    </div>
  );
}
