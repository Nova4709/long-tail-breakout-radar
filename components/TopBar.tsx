"use client";

import { useEffect, useRef, useState } from "react";
import type { RadarPool, SearchResponse } from "@/lib/types";
import { price, usd } from "@/lib/format";
import { LogoMark, ScoreCell, TokenAvatar } from "./ui";

const X_URL = "https://x.com/Nova_lyn90";

function SearchBox({ onPick, autoFocus = false, onDone }: { onPick: (p: RadarPool) => void; autoFocus?: boolean; onDone?: () => void }) {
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
        className="h-9 w-full rounded-[5px] border border-line bg-sunk pl-8 pr-12 text-[13px] text-ink placeholder:text-faint outline-none transition focus:border-ink focus:bg-white"
      />
      <svg className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mute" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <span className="num pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[3px] border border-line px-1 text-[10px] text-faint">
        {searching ? "…" : "SOL"}
      </span>
      {open && (results.length > 0 || note) && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-[60vh] overflow-auto rounded-[6px] border border-line bg-white shadow-[0_12px_32px_-12px_rgba(21,23,28,0.25)] scrollbar-thin">
          {note && <div className="px-3 py-3 text-sm text-mute">{note}</div>}
          {results.map((p) => (
            <button
              key={p.address}
              onClick={() => {
                onPick(p);
                setOpen(false);
                onDone?.();
              }}
              className="flex w-full items-center gap-3 border-b border-line/70 px-3 py-2 text-left last:border-0 hover:bg-sunk"
            >
              <TokenAvatar symbol={p.baseSymbol} url={p.imageUrl} size={24} />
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

export function BuilderAvatar({ size = 30, withHandle = false }: { size?: number; withHandle?: boolean }) {
  return (
    <a
      href={X_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Built by @Nova_lyn90"
      title="Built by @Nova_lyn90"
      className="group flex shrink-0 items-center gap-2 rounded-[6px] border border-line bg-white py-[2px] pl-[2px] transition hover:border-ink"
      style={{ paddingRight: withHandle ? 10 : 2 }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/builder-avatar.jpg" alt="@Nova_lyn90" width={size} height={size} className="rounded-[4px] object-cover" style={{ width: size, height: size }} />
      {withHandle && (
        <span className="leading-tight">
          <span className="block text-[10px] text-faint">Built by</span>
          <span className="block text-[12px] font-medium text-ink">@Nova_lyn90</span>
        </span>
      )}
    </a>
  );
}

export default function TopBar(props: {
  loading: boolean;
  countdown: number;
  updatedAt: string | null;
  source: string | null;
  onRefresh: () => void;
  onPick: (p: RadarPool) => void;
}) {
  const [mSearch, setMSearch] = useState(false);
  const updated = props.updatedAt
    ? new Date(props.updatedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC"
    : "—";
  const dateLine = props.updatedAt
    ? new Date(props.updatedAt).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    : "";
  const srcLabel = props.source === "coingecko-pro" ? "CoinGecko Pro API" : props.source === "coingecko-demo" ? "CoinGecko Demo API" : "GeckoTerminal API";

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-3 sm:px-6">
        <a href="/" className="flex min-w-0 items-center gap-2.5">
          <LogoMark />
          <span className="flex min-w-0 items-baseline gap-1.5">
            <span className="whitespace-nowrap font-serif text-[22px] leading-none text-ink">Long-Tail</span>
            <span className="truncate whitespace-nowrap text-[13px] font-medium text-ink-2"><span className="hidden sm:inline">Breakout </span>Radar</span>
          </span>
        </a>
        <span className="hidden rounded-[4px] border border-line bg-white px-1.5 py-0.5 text-[11px] font-medium text-ink-2 md:inline-flex md:items-center md:gap-1">
          <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden><path d="M5 17h13l-2 3H3zM5 10.5h13l-2 3H3zM8 4h13l-2 3H6z" fill="#15171c" /></svg>
          Solana
        </span>

        <div className="ml-auto hidden w-[340px] lg:block">
          <SearchBox onPick={props.onPick} />
        </div>

        <div className="ml-auto flex items-center gap-1.5 lg:ml-3">
          <button
            onClick={props.onRefresh}
            disabled={props.loading}
            title={"Refresh now · auto-refresh every 60s"}
            className="flex h-8 items-center gap-1.5 rounded-[5px] border border-line bg-white px-2 text-[12px] text-ink-2 transition hover:border-ink disabled:opacity-70"
          >
            <span className={"h-1.5 w-1.5 rounded-full " + (props.loading ? "bg-ochre" : "bg-up")} />
            <span className="num tabular-nums">{props.loading ? "scan" : props.countdown + "s"}</span>
            <svg className={"h-3 w-3 " + (props.loading ? "animate-spin" : "")} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
          </button>
          <button
            onClick={() => setMSearch((s) => !s)}
            aria-label="Search"
            className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-line bg-white text-ink-2 lg:hidden"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </button>
          <span className="ml-1 hidden h-6 w-px bg-line sm:block" />
          <div className="ml-1 hidden sm:block"><BuilderAvatar size={30} withHandle /></div>
          <div className="ml-0.5 sm:hidden"><BuilderAvatar size={28} /></div>
        </div>
      </div>
      {mSearch && (
        <div className="border-t border-line px-3 py-2 lg:hidden">
          <SearchBox onPick={props.onPick} autoFocus onDone={() => setMSearch(false)} />
        </div>
      )}
      <div className="border-t border-line bg-sunk">
        <div className="mx-auto flex h-7 max-w-[1440px] items-center gap-3 overflow-hidden whitespace-nowrap px-3 text-[11px] text-mute sm:px-6">
          <span className="font-serif text-[13px] italic text-ink-2">Solana desk</span>
          <span className="hidden sm:inline">{dateLine}</span>
          <span>Last scan <span className="num text-ink-2">{updated}</span></span>
          <span className="hidden md:inline">Source: {srcLabel}</span>
          <span className="ml-auto hidden sm:inline">Auto-refresh 60s</span>
        </div>
      </div>
    </header>
  );
}
