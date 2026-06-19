import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMarket, useMarketSession } from "@/lib/market";
import {
  TerminalHeader, TickerTape, EarningsStrip, Watchlist, Chart, DepthBook,
  OrderEntry, Positions, StopsPanel, FillsTape, NewsFeed,
} from "@/components/terminal";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vantage Floor — Trading Terminal" },
      { name: "description", content: "A trading simulator built like a real terminal." },
      { property: "og:title", content: "Vantage Floor — Trading Terminal" },
      { property: "og:description", content: "A trading simulator built like a real terminal." },
    ],
  }),
  component: VantageFloor,
});

function useTickSound(enabled: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  useEffect(() => {
    if (!enabled) return;
    if (!ctxRef.current && typeof window !== "undefined" && "AudioContext" in window) {
      ctxRef.current = new AudioContext();
    }
  }, [enabled]);
  return (kind: "fill" | "alert") => {
    if (!enabled) return;
    const ctx = ctxRef.current;
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = kind === "fill" ? "square" : "triangle";
    o.frequency.value = kind === "fill" ? 880 : 520;
    g.gain.value = 0.04;
    o.connect(g).connect(ctx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
    o.stop(ctx.currentTime + 0.13);
  };
}

function VantageFloor() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-background text-muted-foreground text-xs uppercase tracking-widest">
        <span className="num">▌ booting vantage floor terminal…</span>
      </div>
    );
  }
  return <VantageFloorApp />;
}

function VantageFloorApp() {
  const mounted = true;

  const { state, submitOrder, cancelStop, toggleProMode } = useMarket();
  const session = useMarketSession();
  const [selected, setSelected] = useState("NVDA");
  const [soundOn, setSoundOn] = useState(false);
  const playSound = useTickSound(soundOn);

  const quote = state.quotes[selected];
  const position = state.positions[selected];
  const totalPL = state.netWorth - state.startCash;

  const lastNewsRef = useRef<string | null>(null);
  useEffect(() => {
    const head = state.news[0];
    if (head && head.id !== lastNewsRef.current) {
      lastNewsRef.current = head.id;
      if (head.tone === "alert") playSound("alert");
    }
  }, [state.news, playSound]);

  const handleOrder = (side: "BUY" | "SELL", qty: number, sl?: number, tp?: number) => {
    const r = submitOrder({ symbol: selected, side, qty, stopLoss: sl, takeProfit: tp });
    if (r.ok) playSound("fill");
    return r;
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-background text-foreground overflow-hidden">
      <TerminalHeader
        isOpen={session.isOpen}
        countdown={session.countdown}
        countdownLabel={session.countdownLabel}
        etTime={session.etTime}
        weekday={session.weekday}
        mounted={session.mounted}
        netWorth={state.netWorth}
        cash={state.cash}
        dayPL={totalPL}
        regime={state.regime}
        config={state.config}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onToggleProMode={toggleProMode}
      />
      <TickerTape quotes={state.quotes} />
      <EarningsStrip earnings={state.earnings} mounted={mounted} />

      <main className="flex-1 grid grid-cols-[260px_minmax(0,1fr)_320px] gap-1 p-1 min-h-0">
        {/* Left */}
        <div className="flex flex-col gap-1 min-h-0">
          <Watchlist quotes={state.quotes} selected={selected} onSelect={setSelected} />
        </div>

        {/* Middle */}
        <div className="grid grid-rows-[minmax(0,1fr)_auto] gap-1 min-h-0">
          <Chart quote={quote} />
          <div className="grid grid-cols-[1fr_320px] gap-1">
            <DepthBook quote={quote} />
            <OrderEntry
              quote={quote}
              position={position}
              netWorth={state.netWorth}
              config={state.config}
              onSubmit={handleOrder}
            />
          </div>
        </div>

        {/* Right */}
        <div className="grid grid-rows-[1fr_1fr_1fr_1fr] gap-1 min-h-0">
          <Positions positions={state.positions} quotes={state.quotes} />
          <StopsPanel stops={state.stops} quotes={state.quotes} onCancel={cancelStop} />
          <FillsTape fills={state.fills} mounted={mounted} />
          <NewsFeed news={state.news} mounted={mounted} />
        </div>
      </main>

      <footer className="border-t border-border bg-surface h-6 flex items-center px-3 text-[10px] text-muted-foreground uppercase tracking-widest">
        <span>Synthetic feed · single-player · {Object.keys(state.quotes).length} symbols · commission {(state.config.commissionBps / 100).toFixed(2)}% · borrow {(state.config.borrowRateAnnual * 100).toFixed(1)}%/yr</span>
        <span className="ml-auto num">VF/0.2.0</span>
      </footer>
    </div>
  );
}
