import { useMemo } from "react";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { ArenaFeed } from "./components/ArenaFeed";
import { Header } from "./components/Header";
import { StudioCard } from "./components/StudioCard";

interface AppProps {
  isConvexConfigured: boolean;
}

export default function App({ isConvexConfigured }: AppProps) {
  const pitches = useQuery(
    api.pitches.list,
    isConvexConfigured ? {} : "skip",
  );

  const stats = useMemo(() => {
    if (!pitches || pitches.length === 0) {
      return { totalPitches: 0, highestScore: null, avgWpm: null };
    }
    const scored = pitches.filter(
      (p) => p.status === "done" && typeof p.pitchScore === "number",
    );
    const highestScore =
      scored.length > 0
        ? Math.max(...scored.map((p) => p.pitchScore as number))
        : null;

    const withWpm = pitches.filter(
      (p) => p.status === "done" && typeof p.wpm === "number" && p.wpm > 0,
    );
    const avgWpm =
      withWpm.length > 0
        ? Math.round(
            withWpm.reduce((sum, p) => sum + (p.wpm as number), 0) /
              withWpm.length,
          )
        : null;

    return {
      totalPitches: pitches.length,
      highestScore,
      avgWpm,
    };
  }, [pitches]);

  return (
    <div className="relative min-h-screen bg-grid-subtle">
      <Header
        totalPitches={stats.totalPitches}
        highestScore={stats.highestScore}
        avgWpm={stats.avgWpm}
        isConnected={isConvexConfigured}
      />

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        {!isConvexConfigured && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 sm:text-sm">
            <strong className="font-semibold text-amber-100">
              Setup required:
            </strong>{" "}
            Replace the placeholder{" "}
            <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-amber-300">
              VITE_CONVEX_URL
            </code>{" "}
            in <code className="font-mono text-white">.env.local</code> with
            your provisioned Convex Cloud URL, then run{" "}
            <code className="font-mono text-white">npx convex dev</code>.
          </div>
        )}

        <StudioCard isConfigured={isConvexConfigured} />
        <ArenaFeed pitches={pitches} isConfigured={isConvexConfigured} />
      </main>

      <footer className="border-t border-white/[0.06] py-6 text-center text-xs text-slate-500">
        <p>
          <span className="font-semibold text-slate-400">PitchRoast 30</span> —
          Real-time startup pitch arena built with React, Vite, Tailwind CSS,
          Convex File Storage &amp; AssemblyAI.
        </p>
      </footer>
    </div>
  );
}
