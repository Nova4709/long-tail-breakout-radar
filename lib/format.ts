export function usd(n: number | null | undefined, compact = true): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  if (compact) {
    const a = Math.abs(n);
    if (a >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
    if (a >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
    if (a >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
  }
  return "$" + n.toFixed(2);
}

export function price(n: number): string {
  if (!Number.isFinite(n) || n === 0) return "$0";
  const a = Math.abs(n);
  if (a >= 1000) return "$" + n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (a >= 1) return "$" + n.toFixed(3);
  if (a >= 0.01) return "$" + n.toFixed(4);
  // tiny prices: $0.0₅4123 style
  const s = a.toExponential(3); // e.g. 4.123e-7
  const [mant, expStr] = s.split("e");
  const exp = Math.abs(parseInt(expStr, 10));
  const zeros = exp - 1;
  const digits = mant.replace(".", "").slice(0, 4);
  const sub = String(zeros).split("").map((d) => "₀₁₂₃₄₅₆₇₈₉"[parseInt(d, 10)]).join("");
  return "$0.0" + sub + digits;
}

export function pct(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return "—";
  const sign = n > 0 ? "+" : "";
  if (Math.abs(n) >= 1000) return sign + (n / 1000).toFixed(1) + "K%";
  return sign + n.toFixed(digits) + "%";
}

export function age(hours: number | null): string {
  if (hours === null) return "—";
  if (hours < 1) return Math.max(1, Math.round(hours * 60)) + "m";
  if (hours < 48) return Math.round(hours) + "h";
  if (hours < 24 * 60) return Math.round(hours / 24) + "d";
  if (hours < 24 * 365) return Math.round(hours / 24 / 30) + "mo";
  return (hours / 24 / 365).toFixed(1) + "y";
}

export function compact(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (a >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return String(Math.round(n));
}

export function shortAddr(a: string): string {
  return a.length > 12 ? a.slice(0, 4) + "…" + a.slice(-4) : a;
}

export const TIER_COLOR: Record<string, string> = {
  BREAKOUT: "#10b981",
  HEATING: "#f59e0b",
  WATCH: "#06b6d4",
  COOLING: "#f43f5e",
};

export const TIER_LABEL: Record<string, string> = {
  BREAKOUT: "Breakout",
  HEATING: "Heating",
  WATCH: "Watch",
  COOLING: "Cooling",
};
