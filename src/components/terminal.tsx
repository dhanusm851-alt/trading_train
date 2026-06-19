import { useEffect, useMemo, useRef, useState } from "react";
import type { Quote, NewsItem, Position, Fill, OrderResult, StopOrder, EarningsEvent, Config } from "@/lib/market";
import { UNIVERSE, midOf, midHistory, bucketCandles } from "@/lib/market";

export const fmtUsd = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtSigned = (n: number) =>
  (n >= 0 ? "+" : "") + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtPct = (n: number) => (n >= 0 ? "+" : "") + (n * 100).toFixed(2) + "%";
export const fmtInt = (n: number) => Math.round(n).toLocaleString("en-US");

/* ---------- Sparkline ---------- */
export function Sparkline({ data, width = 88, height = 22 }: { data: number[]; width?: number; height?: number }) {
  const slice = data.slice(-30);
  if (slice.length < 2) return <svg width={width} height={height} />;
  const min = Math.min(...slice);
  const max = Math.max(...slice);
  const range = max - min || 1;
  const stepX = width / (slice.length - 1);
  const pts = slice.map((v, i) => `${(i * stepX).toFixed(1)},${(height - ((v - min) / range) * height).toFixed(1)}`).join(" ");
  const up = slice[slice.length - 1] >= slice[0];
  const color = up ? "var(--color-up)" : "var(--color-down)";
  return (
    <svg width={width} height={height} className="overflow-visible">
      <polyline fill="none" stroke={color} strokeWidth="1.2" points={pts} />
    </svg>
  );
}

/* ---------- Color-aware price cell ---------- */
function usePulseOnChange(value: number) {
  const prev = useRef(value);
  const [pulse, setPulse] = useState<"up" | "down" | null>(null);
  useEffect(() => {
    if (value > prev.current) setPulse("up");
    else if (value < prev.current) setPulse("down");
    prev.current = value;
    const id = setTimeout(() => setPulse(null), 700);
    return () => clearTimeout(id);
  }, [value]);
  return pulse;
}

export function PriceCell({ value, decimals = 2 }: { value: number; decimals?: number }) {
  const pulse = usePulseOnChange(value);
  return (
    <span
      className={`num inline-block px-1 rounded-sm ${
        pulse === "up" ? "flash-up text-up" : pulse === "down" ? "flash-down text-down" : ""
      }`}
    >
      {value.toFixed(decimals)}
    </span>
  );
}

/* ---------- Header / Session clock / Pro Mode / Regime ---------- */
export function TerminalHeader({
  isOpen, countdown, countdownLabel, etTime, weekday, mounted,
  netWorth, cash, dayPL, regime, config,
  soundOn, onToggleSound, onToggleProMode,
}: {
  isOpen: boolean; countdown: string; countdownLabel: string; etTime: string; weekday: string; mounted: boolean;
  netWorth: number; cash: number; dayPL: number; regime: number; config: Config;
  soundOn: boolean; onToggleSound: () => void; onToggleProMode: () => void;
}) {
  const regimeLabel = regime > 0.2 ? "RISK-ON" : regime < -0.2 ? "RISK-OFF" : "NEUTRAL";
  const regimeColor = regime > 0.2 ? "text-up" : regime < -0.2 ? "text-down" : "text-muted-foreground";
  return (
    <header className="border-b border-border-strong bg-surface">
      <div className="flex items-center gap-4 px-3 h-11 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-alert" />
          <span className="font-semibold tracking-widest text-foreground">VANTAGE FLOOR</span>
          <span className="text-muted-foreground">/ TERMINAL v0.2</span>
        </div>
        <div className="flex items-center gap-2 pl-3 border-l border-border" suppressHydrationWarning>
          <span className={`w-1.5 h-1.5 rounded-full ${isOpen ? "bg-up" : "bg-down"}`} />
          <span className="text-muted-foreground">{mounted ? (isOpen ? "MKT OPEN" : "MKT CLOSED") : "—"}</span>
          <span className="num text-foreground">{mounted ? `${weekday} ${etTime} ET` : "— --:--:--"}</span>
          <span className="text-muted-foreground">·</span>
          <span className="num text-alert">{countdown}</span>
          <span className="text-muted-foreground">TO {countdownLabel}</span>
        </div>
        <div className="flex items-center gap-2 pl-3 border-l border-border">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Regime</span>
          <span className={`num text-xs ${regimeColor}`}>{regime >= 0 ? "+" : ""}{regime.toFixed(2)}</span>
          <span className={`text-[10px] uppercase tracking-wider ${regimeColor}`}>{regimeLabel}</span>
        </div>
        <div className="ml-auto flex items-center gap-5">
          <div className="flex flex-col items-end leading-tight">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Net Worth</span>
            <span className="num text-base text-foreground">${fmtUsd(netWorth)}</span>
          </div>
          <div className="flex flex-col items-end leading-tight">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Cash</span>
            <span className="num text-foreground">${fmtUsd(cash)}</span>
          </div>
          <div className="flex flex-col items-end leading-tight">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Total P/L</span>
            <span className={`num ${dayPL >= 0 ? "text-up" : "text-down"}`}>${fmtSigned(dayPL)}</span>
          </div>
          <button
            onClick={onToggleProMode}
            title="Disables 25% position cap"
            className={`text-[10px] uppercase tracking-wider px-2 py-1 border ${
              config.proMode ? "border-alert text-alert bg-alert/10" : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            Pro {config.proMode ? "ON" : "OFF"}
          </button>
          <button
            onClick={onToggleSound}
            className="text-[10px] uppercase tracking-wider px-2 py-1 border border-border hover:border-border-strong text-muted-foreground hover:text-foreground"
          >
            Sound {soundOn ? "ON" : "OFF"}
          </button>
        </div>
      </div>
    </header>
  );
}

/* ---------- Scrolling Ticker Tape ---------- */
export function TickerTape({ quotes }: { quotes: Record<string, Quote> }) {
  const items = UNIVERSE.map((t) => {
    const q = quotes[t.symbol];
    const mid = midOf(q);
    const chg = mid - q.prevClose;
    const pct = chg / q.prevClose;
    return { sym: t.symbol, price: mid, chg, pct };
  });
  const doubled = [...items, ...items];
  return (
    <div className="relative overflow-hidden border-b border-border bg-surface-2 h-7">
      <div className="ticker-scroll flex whitespace-nowrap absolute top-0 left-0 h-7 items-center">
        {doubled.map((it, i) => (
          <div key={i} className="flex items-center gap-1.5 px-4 text-xs">
            <span className="font-semibold tracking-wider">{it.sym}</span>
            <span className="num text-foreground">{it.price.toFixed(2)}</span>
            <span className={`num ${it.chg >= 0 ? "text-up" : "text-down"}`}>
              {it.chg >= 0 ? "▲" : "▼"} {Math.abs(it.chg).toFixed(2)} ({fmtPct(it.pct)})
            </span>
            <span className="text-muted-foreground/40 pl-2">·</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Earnings Strip ---------- */
export function EarningsStrip({ earnings, mounted }: { earnings: EarningsEvent[]; mounted: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const upcoming = earnings.filter((e) => !e.triggered).sort((a, b) => a.scheduledAt - b.scheduledAt).slice(0, 5);
  return (
    <div className="flex items-center gap-3 border-b border-border bg-background h-6 px-3 text-[10px] uppercase tracking-wider">
      <span className="text-alert">EARNINGS CAL</span>
      <span className="text-muted-foreground">·</span>
      {upcoming.length === 0 && <span className="text-muted-foreground">no scheduled events</span>}
      {mounted && upcoming.map((e) => {
        const secs = Math.max(0, Math.floor((e.scheduledAt - now) / 1000));
        const mins = Math.floor(secs / 60);
        const ss = secs % 60;
        return (
          <span key={e.id} className="flex items-center gap-1.5">
            <span className="text-foreground font-semibold">{e.symbol}</span>
            <span className="num text-alert">T-{String(mins).padStart(2, "0")}:{String(ss).padStart(2, "0")}</span>
          </span>
        );
      })}
    </div>
  );
}

/* ---------- Watchlist (list + heatmap toggle) ---------- */
export function Watchlist({
  quotes, selected, onSelect,
}: { quotes: Record<string, Quote>; selected: string; onSelect: (s: string) => void }) {
  const [view, setView] = useState<"list" | "heat">("list");
  return (
    <section className="flex flex-col border border-border bg-surface min-h-0">
      <div className="flex items-center justify-between px-3 h-8 border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>Watchlist · {UNIVERSE.length}</span>
        <div className="flex gap-0">
          {(["list", "heat"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-2 py-0.5 border ${view === v ? "border-alert text-alert" : "border-border text-muted-foreground"}`}
            >
              {v.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      {view === "list" ? (
        <div className="flex-1 overflow-auto">
          <table className="w-full text-xs">
            <thead className="text-[10px] uppercase text-muted-foreground border-b border-border">
              <tr>
                <th className="text-left px-3 py-1.5 font-normal">Sym</th>
                <th className="text-right px-2 py-1.5 font-normal">Last</th>
                <th className="text-right px-2 py-1.5 font-normal">Chg%</th>
                <th className="text-right px-3 py-1.5 font-normal">Trend</th>
              </tr>
            </thead>
            <tbody>
              {UNIVERSE.map((t) => {
                const q = quotes[t.symbol];
                const mid = midOf(q);
                const chg = mid - q.prevClose;
                const pct = chg / q.prevClose;
                const active = t.symbol === selected;
                return (
                  <tr
                    key={t.symbol}
                    onClick={() => onSelect(t.symbol)}
                    className={`cursor-pointer border-b border-border/40 hover:bg-surface-2 ${active ? "bg-surface-2" : ""}`}
                  >
                    <td className="px-3 py-1.5">
                      <div className="font-semibold">{t.symbol}</div>
                      <div className="text-[10px] text-muted-foreground truncate max-w-[110px]">{t.name}</div>
                    </td>
                    <td className="text-right px-2">
                      <PriceCell value={mid} />
                    </td>
                    <td className={`text-right px-2 num ${pct >= 0 ? "text-up" : "text-down"}`}>
                      {fmtPct(pct)}
                    </td>
                    <td className="text-right px-3"><Sparkline data={midHistory(q)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-2 gap-1 p-1">
          {UNIVERSE.map((t) => {
            const q = quotes[t.symbol];
            const mid = midOf(q);
            const pct = (mid - q.prevClose) / q.prevClose;
            const intensity = Math.min(Math.abs(pct) * 30, 1);
            const bg = pct >= 0
              ? `color-mix(in oklab, var(--up) ${intensity * 60}%, var(--surface-2))`
              : `color-mix(in oklab, var(--down) ${intensity * 60}%, var(--surface-2))`;
            return (
              <button
                key={t.symbol}
                onClick={() => onSelect(t.symbol)}
                className="text-left p-2 border border-border/30 flex flex-col justify-between min-h-[78px]"
                style={{ background: bg }}
              >
                <div className="font-semibold text-sm">{t.symbol}</div>
                <div className="flex items-end justify-between">
                  <span className="num text-xs">{mid.toFixed(2)}</span>
                  <span className={`num text-xs ${pct >= 0 ? "text-up" : "text-down"}`}>{fmtPct(pct)}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ---------- Chart (line / candle + volume bars) ---------- */
type TF = "1m" | "5m" | "1d";
const TF_BUCKETS: Record<TF, number> = { "1m": 5, "5m": 25, "1d": 60 };

export function Chart({ quote }: { quote: Quote }) {
  const [mode, setMode] = useState<"line" | "candle">("line");
  const [tf, setTf] = useState<TF>("1m");
  const mid = midOf(quote);
  const chg = mid - quote.prevClose;
  const pct = chg / quote.prevClose;
  const candles = useMemo(() => bucketCandles(quote.ticks, TF_BUCKETS[tf]), [quote.ticks, tf]);

  return (
    <section className="flex flex-col border border-border bg-surface min-h-0">
      <div className="flex items-center justify-between px-3 h-10 border-b border-border">
        <div className="flex items-baseline gap-3">
          <span className="font-semibold text-base tracking-wide">{quote.symbol}</span>
          <PriceCell value={mid} />
          <span className={`num text-xs ${chg >= 0 ? "text-up" : "text-down"}`}>
            {fmtSigned(chg)} ({fmtPct(pct)})
          </span>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
            Vol {fmtInt(quote.cumVolume)}
          </span>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
            Borrow {fmtInt(quote.borrowable)}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider">
          <div className="flex">
            {(["1m", "5m", "1d"] as const).map((t) => (
              <button key={t} onClick={() => setTf(t)}
                className={`px-2 py-0.5 border ${tf === t ? "border-alert text-alert" : "border-border text-muted-foreground"}`}>
                {t}
              </button>
            ))}
          </div>
          <div className="flex">
            {(["line", "candle"] as const).map((m) => (
              <button key={m} onClick={() => setMode(m)}
                className={`px-2 py-0.5 border ${mode === m ? "border-alert text-alert" : "border-border text-muted-foreground"}`}>
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="flex-1 relative">
        {mode === "line"
          ? <LineChart data={midHistory(quote)} volumes={quote.ticks.map((t) => t.vol)} prev={quote.prevClose} />
          : <CandleChart candles={candles} />}
      </div>
    </section>
  );
}

function LineChart({ data, volumes, prev }: { data: number[]; volumes: number[]; prev: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 600, h: 280 });
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const { w, h } = size;
  const volH = 40;
  const padL = 8, padR = 56, padT = 10, padB = 18;
  const priceH = Math.max(40, h - volH - padT - padB - 4);
  const iw = Math.max(10, w - padL - padR);
  const min = Math.min(...data, prev);
  const max = Math.max(...data, prev);
  const range = max - min || 1;
  const stepX = iw / Math.max(1, data.length - 1);
  const y = (v: number) => padT + priceH - ((v - min) / range) * priceH;
  const pts = data.map((v, i) => `${(padL + i * stepX).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const areaPts = `${padL},${padT + priceH} ${pts} ${padL + (data.length - 1) * stepX},${padT + priceH}`;
  const up = data[data.length - 1] >= prev;
  const color = up ? "var(--color-up)" : "var(--color-down)";
  const ticks = 4;
  const gridY = Array.from({ length: ticks + 1 }, (_, i) => min + (range * i) / ticks);
  const maxVol = Math.max(1, ...volumes);
  const volTop = padT + priceH + 4;
  const volStepX = iw / Math.max(1, volumes.length);
  const vbw = Math.max(1, volStepX * 0.8);
  return (
    <div ref={ref} className="absolute inset-0">
      <svg width={w} height={h}>
        {gridY.map((v, i) => (
          <g key={i}>
            <line x1={padL} x2={padL + iw} y1={y(v)} y2={y(v)} stroke="var(--color-border)" strokeDasharray="2 4" />
            <text x={padL + iw + 4} y={y(v) + 3} fill="var(--color-muted-foreground)" fontSize="10" fontFamily="JetBrains Mono">
              {v.toFixed(2)}
            </text>
          </g>
        ))}
        <line x1={padL} x2={padL + iw} y1={y(prev)} y2={y(prev)} stroke="var(--color-alert)" strokeDasharray="3 3" opacity="0.5" />
        <polygon points={areaPts} fill={color} opacity="0.08" />
        <polyline points={pts} fill="none" stroke={color} strokeWidth="1.4" />
        {/* volume bars */}
        {volumes.map((v, i) => {
          const x = padL + i * volStepX + (volStepX - vbw) / 2;
          const bh = (v / maxVol) * volH;
          const direction = i > 0 ? data[i] >= data[i - 1] : true;
          return (
            <rect key={i} x={x} y={volTop + (volH - bh)} width={vbw} height={bh}
              fill={direction ? "var(--color-up)" : "var(--color-down)"} opacity="0.35" />
          );
        })}
        <text x={padL} y={volTop + 10} fill="var(--color-muted-foreground)" fontSize="9" fontFamily="JetBrains Mono">VOL</text>
      </svg>
    </div>
  );
}

function CandleChart({ candles }: { candles: { o: number; h: number; l: number; c: number; v: number }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 600, h: 280 });
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const { w, h } = size;
  const volH = 40;
  const padL = 8, padR = 56, padT = 10, padB = 18;
  const priceH = Math.max(40, h - volH - padT - padB - 4);
  const iw = Math.max(10, w - padL - padR);
  const min = Math.min(...candles.map((c) => c.l));
  const max = Math.max(...candles.map((c) => c.h));
  const range = max - min || 1;
  const stepX = iw / Math.max(1, candles.length);
  const cw = Math.max(2, stepX * 0.65);
  const y = (v: number) => padT + priceH - ((v - min) / range) * priceH;
  const ticks = 4;
  const gridY = Array.from({ length: ticks + 1 }, (_, i) => min + (range * i) / ticks);
  const maxVol = Math.max(1, ...candles.map((c) => c.v));
  const volTop = padT + priceH + 4;
  return (
    <div ref={ref} className="absolute inset-0">
      <svg width={w} height={h}>
        {gridY.map((v, i) => (
          <g key={i}>
            <line x1={padL} x2={padL + iw} y1={y(v)} y2={y(v)} stroke="var(--color-border)" strokeDasharray="2 4" />
            <text x={padL + iw + 4} y={y(v) + 3} fill="var(--color-muted-foreground)" fontSize="10" fontFamily="JetBrains Mono">
              {v.toFixed(2)}
            </text>
          </g>
        ))}
        {candles.map((c, i) => {
          const x = padL + i * stepX + (stepX - cw) / 2;
          const up = c.c >= c.o;
          const color = up ? "var(--color-up)" : "var(--color-down)";
          const bodyTop = y(Math.max(c.o, c.c));
          const bodyH = Math.max(1, Math.abs(y(c.o) - y(c.c)));
          const bh = (c.v / maxVol) * volH;
          return (
            <g key={i}>
              <line x1={x + cw / 2} x2={x + cw / 2} y1={y(c.h)} y2={y(c.l)} stroke={color} strokeWidth="1" />
              <rect x={x} y={bodyTop} width={cw} height={bodyH} fill={color} opacity={up ? 0.9 : 1} />
              <rect x={x} y={volTop + (volH - bh)} width={cw} height={bh} fill={color} opacity="0.35" />
            </g>
          );
        })}
        <text x={padL} y={volTop + 10} fill="var(--color-muted-foreground)" fontSize="9" fontFamily="JetBrains Mono">VOL</text>
      </svg>
    </div>
  );
}

/* ---------- Depth of Book ---------- */
export function DepthBook({ quote }: { quote: Quote }) {
  const maxSize = Math.max(...quote.bids.map((b) => b.size), ...quote.asks.map((a) => a.size));
  return (
    <section className="border border-border bg-surface">
      <div className="px-3 h-8 flex items-center border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
        Depth · {quote.symbol}
      </div>
      <div className="grid grid-cols-[1fr_1fr] text-xs">
        <div className="border-r border-border">
          <div className="grid grid-cols-2 px-2 py-1 text-[10px] text-muted-foreground uppercase">
            <span>Bid</span><span className="text-right">Size</span>
          </div>
          {quote.bids.map((b, i) => (
            <div key={i} className="relative px-2 py-1 grid grid-cols-2">
              <div className="absolute inset-y-0 right-0 bg-up/15" style={{ width: `${(b.size / maxSize) * 100}%` }} />
              <span className="num text-up relative">{b.price.toFixed(2)}</span>
              <span className="num text-right text-muted-foreground relative">{fmtInt(b.size)}</span>
            </div>
          ))}
        </div>
        <div>
          <div className="grid grid-cols-2 px-2 py-1 text-[10px] text-muted-foreground uppercase">
            <span>Ask</span><span className="text-right">Size</span>
          </div>
          {quote.asks.map((a, i) => (
            <div key={i} className="relative px-2 py-1 grid grid-cols-2">
              <div className="absolute inset-y-0 left-0 bg-down/15" style={{ width: `${(a.size / maxSize) * 100}%` }} />
              <span className="num text-down relative">{a.price.toFixed(2)}</span>
              <span className="num text-right text-muted-foreground relative">{fmtInt(a.size)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-border px-3 py-1.5 flex justify-between text-[10px] text-muted-foreground uppercase">
        <span>Spread</span>
        <span className="num text-foreground">{(quote.asks[0].price - quote.bids[0].price).toFixed(2)}</span>
      </div>
    </section>
  );
}

/* ---------- Order Entry (with slippage preview + stops) ---------- */
function projectFill(book: { price: number; size: number }[], qty: number) {
  let remaining = qty, cost = 0, filled = 0;
  for (const lvl of book) {
    const take = Math.min(remaining, lvl.size);
    cost += take * lvl.price;
    filled += take;
    remaining -= take;
    if (remaining <= 0) break;
  }
  if (remaining > 0) {
    const last = book[book.length - 1];
    cost += remaining * last.price * 1.002;
    filled += remaining;
  }
  return { avgPrice: cost / filled, filled };
}

export function OrderEntry({
  quote, position, netWorth, config,
  onSubmit,
}: {
  quote: Quote;
  position?: Position;
  netWorth: number;
  config: Config;
  onSubmit: (side: "BUY" | "SELL", qty: number, stopLoss?: number, takeProfit?: number) => OrderResult;
}) {
  const [qty, setQty] = useState(10);
  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [useStops, setUseStops] = useState(false);
  const [stopLoss, setStopLoss] = useState<string>("");
  const [takeProfit, setTakeProfit] = useState<string>("");
  const [msg, setMsg] = useState<{ text: string; tone: "up" | "down" | "muted" } | null>(null);

  const book = side === "BUY" ? quote.asks : quote.bids;
  const top = book[0].price;
  const proj = projectFill(book, qty);
  const slip = ((proj.avgPrice - top) / top) * 10000 * (side === "BUY" ? 1 : -1);
  const notional = proj.avgPrice * qty;
  const commission = notional * (config.commissionBps / 10000);
  const cap = netWorth * config.positionCapPct;
  const overCap = !config.proMode && notional > cap;
  const isShortOpen = side === "SELL" && (!position || position.qty < qty);

  const submit = () => {
    const sl = useStops && stopLoss ? parseFloat(stopLoss) : undefined;
    const tp = useStops && takeProfit ? parseFloat(takeProfit) : undefined;
    const r = onSubmit(side, qty, sl, tp);
    if (r.ok) {
      setMsg({
        text: `${side} ${r.fill.qty} ${r.fill.symbol} @ ${r.fill.price.toFixed(2)} · slip ${r.fill.slippageBps.toFixed(1)}bps · fee $${r.fill.commission.toFixed(2)}`,
        tone: side === "BUY" ? "up" : "down",
      });
    } else {
      setMsg({ text: `Rejected: ${r.reason}`, tone: "muted" });
    }
    setTimeout(() => setMsg(null), 4000);
  };

  return (
    <section className="border border-border bg-surface">
      <div className="px-3 h-8 flex items-center justify-between border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>Order · Market</span>
        <div className="flex">
          {(["BUY", "SELL"] as const).map((s) => (
            <button key={s} onClick={() => setSide(s)}
              className={`px-2 py-0.5 border ${
                side === s
                  ? (s === "BUY" ? "border-up text-up" : "border-down text-down")
                  : "border-border text-muted-foreground"
              }`}>{s}</button>
          ))}
        </div>
      </div>
      <div className="p-3 space-y-2">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="border border-border px-2 py-1.5">
            <div className="text-[10px] text-muted-foreground uppercase">Bid</div>
            <div className="num text-up">{quote.bids[0].price.toFixed(2)}</div>
          </div>
          <div className="border border-border px-2 py-1.5">
            <div className="text-[10px] text-muted-foreground uppercase">Ask</div>
            <div className="num text-down">{quote.asks[0].price.toFixed(2)}</div>
          </div>
        </div>
        <label className="block">
          <div className="text-[10px] text-muted-foreground uppercase mb-1">Quantity</div>
          <input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(Math.max(1, parseInt(e.target.value || "0", 10) || 0))}
            className="num w-full bg-background border border-border focus:border-alert outline-none px-2 py-1.5 text-sm"
          />
        </label>
        <div className="space-y-0.5 text-[10px] num">
          <Row label="Est. Avg Fill" value={proj.avgPrice.toFixed(2)} />
          <Row label="Slippage" value={`${slip >= 0 ? "+" : ""}${slip.toFixed(1)} bps`}
            tone={Math.abs(slip) > 10 ? "down" : "muted"} />
          <Row label="Notional" value={`$${fmtUsd(notional)}`} />
          <Row label="Commission" value={`$${fmtUsd(commission)}`} />
          {isShortOpen && <Row label="Borrow needed" value={`${qty} sh · ${quote.borrowable} avail`}
            tone={quote.borrowable < qty ? "down" : "muted"} />}
          {overCap && (
            <div className="text-alert text-[10px] uppercase tracking-wider pt-1">
              ▲ over {(config.positionCapPct * 100).toFixed(0)}% cap (${fmtUsd(cap)}) — Pro Mode to override
            </div>
          )}
        </div>
        <div className="border-t border-border pt-2 space-y-1">
          <label className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground cursor-pointer">
            <input type="checkbox" checked={useStops} onChange={(e) => setUseStops(e.target.checked)}
              className="accent-alert" />
            Attach Stop / Target
          </label>
          {useStops && (
            <div className="grid grid-cols-2 gap-2">
              <input type="number" step="0.01" placeholder="Stop loss" value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                className="num w-full bg-background border border-border focus:border-down outline-none px-2 py-1 text-xs" />
              <input type="number" step="0.01" placeholder="Take profit" value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                className="num w-full bg-background border border-border focus:border-up outline-none px-2 py-1 text-xs" />
            </div>
          )}
        </div>
        <button
          onClick={submit}
          className={`w-full py-2 text-sm tracking-wider font-semibold border ${
            side === "BUY"
              ? "bg-up/15 hover:bg-up/25 border-up/50 text-up"
              : "bg-down/15 hover:bg-down/25 border-down/50 text-down"
          }`}
        >
          {side === "BUY" ? "BUY" : (position && position.qty > 0 ? "SELL" : "SELL / SHORT")}
        </button>
        {msg && (
          <div className={`text-[11px] num pt-1 ${
            msg.tone === "up" ? "text-up" : msg.tone === "down" ? "text-down" : "text-muted-foreground"
          }`}>▸ {msg.text}</div>
        )}
      </div>
    </section>
  );
}

function Row({ label, value, tone = "muted" }: { label: string; value: string; tone?: "up" | "down" | "muted" }) {
  const cls = tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-muted-foreground";
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground uppercase tracking-wider">{label}</span>
      <span className={cls}>{value}</span>
    </div>
  );
}

/* ---------- Positions (long + short) ---------- */
export function Positions({
  positions, quotes,
}: { positions: Record<string, Position>; quotes: Record<string, Quote> }) {
  const rows = Object.values(positions);
  return (
    <section className="flex flex-col border border-border bg-surface min-h-0">
      <div className="px-3 h-8 flex items-center border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
        Positions · {rows.length}
      </div>
      <div className="overflow-auto flex-1">
        {rows.length === 0 ? (
          <div className="p-4 text-xs text-muted-foreground">No open positions. Place an order to begin.</div>
        ) : (
          <table className="w-full text-xs">
            <thead className="text-[10px] uppercase text-muted-foreground border-b border-border">
              <tr>
                <th className="text-left px-3 py-1.5 font-normal">Sym</th>
                <th className="text-right px-2 font-normal">Side</th>
                <th className="text-right px-2 font-normal">Qty</th>
                <th className="text-right px-2 font-normal">Avg</th>
                <th className="text-right px-2 font-normal">Last</th>
                <th className="text-right px-3 font-normal">P/L</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const q = quotes[p.symbol];
                const mid = midOf(q);
                const isShort = p.qty < 0;
                const absQty = Math.abs(p.qty);
                const pl = isShort ? (p.avgCost - mid) * absQty : (mid - p.avgCost) * absQty;
                const plPct = isShort ? (p.avgCost - mid) / p.avgCost : (mid - p.avgCost) / p.avgCost;
                return (
                  <tr key={p.symbol} className="border-b border-border/40">
                    <td className="px-3 py-1.5 font-semibold">{p.symbol}</td>
                    <td className={`text-right px-2 num text-[10px] uppercase ${isShort ? "text-down" : "text-up"}`}>
                      {isShort ? "SHORT" : "LONG"}
                    </td>
                    <td className="text-right px-2 num">{absQty}</td>
                    <td className="text-right px-2 num text-muted-foreground">{p.avgCost.toFixed(2)}</td>
                    <td className="text-right px-2"><PriceCell value={mid} /></td>
                    <td className={`text-right px-3 num ${pl >= 0 ? "text-up" : "text-down"}`}>
                      {fmtSigned(pl)} <span className="text-[10px] opacity-70">({fmtPct(plPct)})</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

/* ---------- Stops panel ---------- */
export function StopsPanel({
  stops, quotes, onCancel,
}: { stops: StopOrder[]; quotes: Record<string, Quote>; onCancel: (id: string) => void }) {
  return (
    <section className="flex flex-col border border-border bg-surface min-h-0">
      <div className="px-3 h-8 flex items-center border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
        Stop / Target Orders · {stops.length}
      </div>
      <div className="overflow-auto flex-1">
        {stops.length === 0 ? (
          <div className="p-3 text-xs text-muted-foreground">No working stops or targets.</div>
        ) : (
          <table className="w-full text-xs">
            <tbody>
              {stops.map((s) => {
                const q = quotes[s.symbol];
                const mid = q ? midOf(q) : 0;
                const dist = ((s.trigger - mid) / mid) * 100;
                return (
                  <tr key={s.id} className="border-b border-border/40">
                    <td className="px-3 py-1.5 font-semibold">{s.symbol}</td>
                    <td className="px-2 text-[10px] uppercase tracking-wider text-muted-foreground">{s.kind === "STOP_LOSS" ? "STOP" : "TGT"}</td>
                    <td className={`px-2 num text-[11px] ${s.side === "SELL" ? "text-down" : "text-up"}`}>{s.side} {s.qty}</td>
                    <td className="px-2 num text-right">{s.trigger.toFixed(2)}</td>
                    <td className="px-2 num text-right text-muted-foreground text-[10px]">{dist >= 0 ? "+" : ""}{dist.toFixed(2)}%</td>
                    <td className="px-2 text-right">
                      <button onClick={() => onCancel(s.id)} className="text-[10px] uppercase text-muted-foreground hover:text-down">X</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

/* ---------- Fills (with slippage) ---------- */
export function FillsTape({ fills, mounted }: { fills: Fill[]; mounted: boolean }) {
  return (
    <section className="flex flex-col border border-border bg-surface min-h-0">
      <div className="px-3 h-8 flex items-center border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
        Fills · {fills.length}
      </div>
      <div className="overflow-auto flex-1">
        {fills.length === 0 ? (
          <div className="p-3 text-xs text-muted-foreground">No fills yet.</div>
        ) : (
          fills.slice(0, 30).map((f) => (
            <div key={f.id} className="px-3 py-1 text-[11px] flex justify-between border-b border-border/30 num gap-2">
              <span className={f.side === "BUY" ? "text-up" : "text-down"}>{f.side}</span>
              <span className="font-semibold">{f.symbol}</span>
              <span>{f.qty}</span>
              <span>@ {f.price.toFixed(2)}</span>
              <span className={`text-[10px] ${Math.abs(f.slippageBps) > 10 ? "text-down" : "text-muted-foreground"}`}>
                slip {f.slippageBps >= 0 ? "+" : ""}{f.slippageBps.toFixed(1)}bp
              </span>
              <span className="text-muted-foreground text-[10px]">${f.commission.toFixed(2)}</span>
              <span className="text-muted-foreground text-[10px]" suppressHydrationWarning>
                {mounted ? new Date(f.time).toLocaleTimeString("en-US", { hour12: false }) : "--:--:--"}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

/* ---------- News feed ---------- */
export function NewsFeed({ news, mounted }: { news: NewsItem[]; mounted: boolean }) {
  return (
    <section className="flex flex-col border border-border bg-surface min-h-0">
      <div className="px-3 h-8 flex items-center justify-between border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>News Wire</span>
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-alert animate-pulse" />
          LIVE
        </span>
      </div>
      <div className="overflow-auto flex-1">
        {news.map((n) => (
          <div key={n.id} className="px-3 py-2 border-b border-border/40 text-xs">
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground num">
              <span suppressHydrationWarning>{mounted ? new Date(n.time).toLocaleTimeString("en-US", { hour12: false }) : "--:--:--"}</span>
              {n.tone === "alert" && <span className="text-alert uppercase">BREAKING</span>}
              {n.symbol && <span className="text-foreground font-semibold">{n.symbol}</span>}
            </div>
            <div className={`mt-0.5 leading-snug ${
              n.tone === "up" ? "text-up" : n.tone === "down" ? "text-down" : n.tone === "alert" ? "text-alert" : "text-foreground"
            }`}>
              {n.headline}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
