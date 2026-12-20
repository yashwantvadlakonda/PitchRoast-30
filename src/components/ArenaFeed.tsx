import { useMemo, useState } from "react";
import { Clock, Flame, Loader2, Trophy } from "lucide-react";
import type { Doc } from "../../convex/_generated/dataModel";
import { PitchCard } from "./PitchCard";

type SortMode = "top" | "newest";

interface ArenaFeedProps {
  pitches: Doc<"pitches">[] | undefined;
  isConfigured: boolean;
}

export function ArenaFeed({ pitches, isConfigured }: ArenaFeedProps) {
  const [sortMode, setSortMode] = useState<SortMode>("top");

  const sortedPitches = useMemo(() => {
    if (!pitches) return [];
    const copy = [...pitches];
    if (sortMode === "top") {
      copy.sort((a, b) => {
        const aDone = a.status === "done" ? 1 : 0;
        const bDone = b.status === "done" ? 1 : 0;
        if (aDone !== bDone) return bDone - aDone;
        const scoreDiff = (b.pitchScore ?? -1) - (a.pitchScore ?? -1);
        if (scoreDiff !== 0) return scoreDiff;
        if (b.votes !== a.votes) return b.votes - a.votes;
        return b.createdAt - a.createdAt;
      });
    } else {
      copy.sort((a, b) => b.createdAt - a.createdAt);
    }
    return copy;
  }, [pitches, sortMode]);

  return (
    <section className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-white sm:text-xl">
            <Flame className="h-5 w-5 text-ember-400" />
            Live Arena Leaderboard
          </h2>
          <p className="text-xs text-slate-400">
            Real-time feed updates automatically as AssemblyAI finishes roasting
            each pitch.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/[0.08] bg-arena-900 p-1">
          <button
            type="button"
            onClick={() => setSortMode("top")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              sortMode === "top"
                ? "bg-gradient-to-r from-ember-500 to-rose-600 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            Top Scored
          </button>
          <button
            type="button"
            onClick={() => setSortMode("newest")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              sortMode === "newest"
                ? "bg-gradient-to-r from-ember-500 to-rose-600 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Newest
          </button>
        </div>
      </div>

      {/* States */}
      {!isConfigured ? (
        <div className="rounded-2xl border border-dashed border-amber-500/30 bg-amber-500/[0.04] px-6 py-12 text-center">
          <Flame className="mx-auto h-9 w-9 text-amber-400/80" />
          <h3 className="mt-3 text-base font-bold text-white">
            Connect your Convex Cloud deployment
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            Update <code className="text-amber-300">VITE_CONVEX_URL</code> in{" "}
            <code className="text-slate-200">.env.local</code>, run{" "}
            <code className="text-slate-200">npx convex dev</code>, and add{" "}
            <code className="text-slate-200">ASSEMBLYAI_API_KEY</code> in the
            Convex Dashboard to activate live pitches.
          </p>
        </div>
      ) : pitches === undefined ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-arena-900/50 py-14 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin text-ember-400" />
          <p className="mt-3 text-sm">Syncing live pitches from Convex...</p>
        </div>
      ) : sortedPitches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/[0.12] bg-arena-900/40 px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ember-500/10 text-ember-400">
            <Flame className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-bold text-white">
            The arena is quiet—too quiet.
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">
            Be the first founder to step up to the 30-second mic and claim the
            #1 spot on the leaderboard.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedPitches.map((pitch, index) => (
            <PitchCard
              key={pitch._id}
              pitch={pitch}
              rank={sortMode === "top" ? index + 1 : undefined}
            />
          ))}
        </div>
      )}
    </section>
  );
}
