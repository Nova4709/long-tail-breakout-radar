"use client";

import { useEffect, useRef, useState } from "react";
import type { RadarPool, SearchResponse } from "@/lib/types";
import { price, usd } from "@/lib/format";
import { TierPill, TokenAvatar } from "./ui";
import Attribution from "./Attribution";

export default function TopBar(props: {
  loading: boolean;
  countdown: number;
  updatedAt: string | null;
  source: string | null;
  onRefresh: () => void;
  onPick: (p: RadarPool) => void;
}) {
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

  const updated = props.updatedAt ? new Date(props.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—";
  const srcLabel =
    props.source === "coingecko-pro" ? "CoinGecko Pro" : props.source === "coingecko-demo" ? "CoinGecko Demo" : "GeckoTerminal";

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#07090d]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-3 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="pulse-dot relative inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
          <div className="min-w-0">
            <div className="truncate font-mono text-[13px] font-bold tracking-[0.18em] text-white sm:text-sm">
              LONG-TAIL BREAKOUT RADAR
            </div>
            <div className="truncate text-[11px] text-zinc-500">
              Solana · <Attribution compact /> <span className="text-zinc-600">({srcLabel})</span>
            </div>
          </div>
        </div>

        <div ref={boxRef} className="relative order-3 w-full sm:order-none sm:ml-auto sm:w-[360px]">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onFocus={() => results.length && setOpen(true)}
            placeholder="Search any Solana token, symbol or pool address…"
            className="w-full rounded-lg border border-white/[0.08] bg-[#0d1117] px-3 py-2 pl-9 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none transition focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/15"
          />
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          {searching && <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] text-zinc-500">…</span>}
          {open && (results.length > 0 || note) && (
            <div className="absolute left-0 right-0 top-full z-40 mt-2 max-h-[60vh] overflow-auto rounded-xl border border-white/[0.08] bg-[#0d1117] p-1 shadow-2xl shadow-black/60 scrollbar-thin">
              {note && <div className="px-3 py-3 text-sm text-zinc-500">{note}</div>}
              {results.map((p) => (
                <button
                  key={p.address}
                  onClick={() => {
                    props.onPick(p);
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/[0.04]"
                >
                  <TokenAvatar symbol={p.baseSymbol} url={p.imageUrl} size={26} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-zinc-100">
                      {p.baseSymbol} <span className="text-zinc-500">/ {p.quoteSymbol}</span>
                    </div>
                    <div className="truncate font-mono text-[11px] text-zinc-500">
                      {p.dexName} · liq {usd(p.liquidityUsd)} · {price(p.priceUsd)}
                    </div>
                  </div>
                  <TierPill tier={p.tier} score={p.score} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2 sm:ml-0">
          <div className="hidden text-right font-mono text-[11px] leading-tight text-zinc-500 md:block">
            <div>updated {updated}</div>
            <div className="tabular-nums">next in {props.countdown}s</div>
          </div>
          <button
            onClick={props.onRefresh}
            disabled={props.loading}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 font-mono text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-60"
          >
            <svg className={"h-3.5 w-3.5 " + (props.loading ? "animate-spin" : "")} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
            <span className="tabular-nums">{props.loading ? "SCANNING" : `REFRESH · ${props.countdown}s`}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
