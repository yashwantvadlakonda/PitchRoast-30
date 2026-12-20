import { Flame, Gauge, Trophy, Radio } from "lucide-react";

interface HeaderProps {
  totalPitches: number;
  highestScore: number | null;
  avgWpm: number | null;
  isConnected: boolean;
}

export function Header({
  totalPitches,
  highestScore,
  avgWpm,
  isConnected,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-arena-950/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        {/* Brand */}
        <div className="flex items-center gap-3.5">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-ember-500 via-orange-500 to-rose-600 shadow-[0_0_28px_rgba(249,115,22,0.45)]">
            <Flame className="h-6 w-6 text-white animate-flame-flicker" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                PitchRoast{" "}
                <span className="bg-gradient-to-r from-ember-400 to-rose-400 bg-clip-text text-transparent font-mono">
                  30
                </span>
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                  isConnected
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isConnected
                      ? "bg-emerald-400 animate-pulse"
                      : "bg-amber-400"
                  }`}
                />
                {isConnected ? "Live Arena" : "Setup Needed"}
              </span>
            </div>
            <p className="text-xs text-slate-400 sm:text-sm">
              30-second startup pitch gauntlet powered by{" "}
              <span className="text-slate-200 font-medium">Convex</span> &amp;{" "}
              <span className="text-slate-200 font-medium">AssemblyAI</span>
            </p>
          </div>
        </div>

        {/* Live Arena Stats */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <StatPill
            icon={<Radio className="h-3.5 w-3.5 text-ember-400" />}
            label="Total Pitches"
            value={String(totalPitches)}
          />
          <StatPill
            icon={<Trophy className="h-3.5 w-3.5 text-emerald-400" />}
            label="Highest Score"
            value={highestScore !== null ? `${highestScore}` : "—"}
            suffix={highestScore !== null ? "/100" : undefined}
          />
          <StatPill
            icon={<Gauge className="h-3.5 w-3.5 text-sky-400" />}
            label="Avg WPM"
            value={avgWpm !== null ? `${avgWpm}` : "—"}
          />
        </div>
      </div>
    </header>
  );
}

interface StatPillProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  suffix?: string;
}

function StatPill({ icon, label, value, suffix }: StatPillProps) {
  return (
    <div className="flex flex-col rounded-xl border border-white/[0.07] bg-arena-900/80 px-3 py-2 sm:min-w-[118px] sm:px-3.5">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-0.5 flex items-baseline gap-0.5 font-mono text-base font-bold text-white sm:text-lg">
        <span>{value}</span>
        {suffix && (
          <span className="text-[11px] font-normal text-slate-500">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}
