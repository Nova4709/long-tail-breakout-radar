"use client";

import { useEffect, useRef, useState } from "react";
import type { RadarPool, SearchResponse } from "@/lib/types";
import { price, usd } from "@/lib/format";
import { Icon, LogoMark, ScoreCell, TokenAvatar } from "./ui";
import { ThemeToggle } from "./Sidebar";

const X_URL = "https://x.com/Nova_lyn90";

export function SearchBox({ onPick, autoFocus = false, onDone }: { onPick: (p: RadarPool) => void; autoFocus?: boolean; onDone?: () => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<RadarPool[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setNote(null);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch("/api/solana/search?q=" + encodeURIComponent(term), { signal: ctrl.signal });
        const json = (await res.json()) as SearchResponse;
        setResults(json.pools);
        setNote(json.pools.length ? null : json.warnings[0] ?? "No Solana pools found");
        setOpen(true);
      } catch {
        /* aborted */
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div ref={boxRef} className="relative w-full">
      <input
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => results.length && setOpen(true)}
        placeholder="Search token, symbol or pool address"
        className="h-9 w-full rounded-lg border border-line bg-sunk pl-9 pr-12 text-[13px] text-ink placeholder:text-faint outline-none transition focus:border-line-strong focus:bg-surface"
      />
      <Icon name="search" size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
      <span className="num pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-line px-1 text-[10px] text-faint">{searching ? "…" : "SOL"}</span>
      {open && (results.length > 0 || note) && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-[60vh] overflow-auto rounded-xl border border-line bg-elev shadow-[var(--shadow-pop)] scrollbar-thin">
          {note && <div className="px-3 py-3 text-sm text-mute">{note}</div>}
          {results.map((p) => (
            <button
              key={p.address}
              onClick={() => {
                onPick(p);
                setOpen(false);
                onDone?.();
              }}
              className="flex w-full items-center gap-3 border-b border-line/70 px-3 py-2 text-left last:border-0 hover:bg-hover"
            >
              <TokenAvatar symbol={p.baseSymbol} url={p.imageUrl} size={26} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium text-ink">
                  {p.baseSymbol} <span className="font-normal text-faint">/ {p.quoteSymbol}</span>
                </div>
                <div className="num truncate text-[11px] text-mute">
                  {p.dexName} · liq {usd(p.liquidityUsd)} · {price(p.priceUsd)}
                </div>
              </div>
              <ScoreCell score={p.score} tier={p.tier} compact />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function BuilderAvatar({ size = 32 }: { size?: number }) {
  return (
    <a
      href={X_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Built by @Nova_lyn90"
      title="Built by @Nova_lyn90"
      className="block shrink-0 rounded-full ring-2 ring-line transition hover:ring-signal"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/builder-avatar.jpg" alt="@Nova_lyn90" width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />
    </a>
  );
}

export default function TopBar(props: {
  title: string;
  sub: string;
  loading: boolean;
  countdown: number;
  updatedAt: string | null;
  onRefresh: () => void;
  onPick: (p: RadarPool) => void;
  onMenu: () => void;
  theme: "dark" | "light";
  onTheme: () => void;
}) {
  const [mSearch, setMSearch] = useState(false);
  const updated = props.updatedAt ? new Date(props.updatedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC" : "—";
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/95">
      <div className="flex h-14 items-center gap-2.5 px-3 sm:px-6 lg:h-[68px] lg:px-8">
        <button onClick={props.onMenu} aria-label="Open menu" className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 lg:hidden">
          <Icon name="menu" size={16} />
        </button>
        <a href="/" className="flex items-center gap-2 lg:hidden">
          <LogoMark size={26} />
          <span className="font-serif text-[21px] leading-none text-ink">Long-Tail</span>
        </a>
        <div className="hidden min-w-0 lg:block">
          <h1 className="truncate font-serif text-[28px] leading-none text-ink">{props.title}</h1>
          <p className="mt-1.5 truncate text-[12.5px] text-mute">{props.sub}</p>
        </div>

        <div className="ml-auto hidden w-[300px] xl:block"><SearchBox onPick={props.onPick} /></div>
        <div className="ml-auto flex items-center gap-2 xl:ml-0">
          <button
            onClick={() => setMSearch((s) => !s)}
            aria-label="Search"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 xl:hidden"
          >
            <Icon name="search" size={15} />
          </button>
          <button
            onClick={props.onRefresh}
            disabled={props.loading}
            title={"Last scan " + updated + " · auto-refresh every 60s"}
            className="flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-[12px] text-ink-2 transition hover:border-line-strong disabled:opacity-70"
          >
            <span className={"h-1.5 w-1.5 rounded-full " + (props.loading ? "bg-ochre" : "bg-up")} />
            <span className="hidden sm:inline">{props.loading ? "Scanning" : "Live"}</span>
            <span className="num tabular-nums text-mute">{props.loading ? "…" : props.countdown + "s"}</span>
            <Icon name="refresh" size={12} className={props.loading ? "animate-spin" : ""} />
          </button>
          <ThemeToggle theme={props.theme} onToggle={props.onTheme} className="hidden h-9 w-9 sm:flex lg:hidden" />
          <BuilderAvatar size={34} />
        </div>
      </div>
      {mSearch && (
        <div className="border-t border-line px-3 py-2 xl:hidden">
          <SearchBox onPick={props.onPick} autoFocus onDone={() => setMSearch(false)} />
        </div>
      )}
    </header>
  );
}
