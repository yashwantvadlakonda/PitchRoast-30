import { useState } from "react";
import { useMutation } from "convex/react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Flame,
  Gauge,
  MessageSquareQuote,
  RefreshCw,
  Tag,
  ThumbsUp,
  User,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import {
  formatTimeAgo,
  getScoreTheme,
  getSentimentTheme,
  getWpmStatus,
  splitTranscriptByFillers,
} from "../lib/format";

interface PitchCardProps {
  pitch: Doc<"pitches">;
  rank?: number;
}

export function PitchCard({ pitch, rank }: PitchCardProps) {
  const upvote = useMutation(api.pitches.upvote);
  const retryPitch = useMutation(api.pitches.retryPitch);

  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [isUpvoting, setIsUpvoting] = useState(false);
  const [hasUpvotedLocal, setHasUpvotedLocal] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const handleUpvote = async () => {
    if (isUpvoting) return;
    try {
      setIsUpvoting(true);
      setHasUpvotedLocal(true);
      await upvote({ pitchId: pitch._id });
    } catch {
      setHasUpvotedLocal(false);
    } finally {
      setIsUpvoting(false);
    }
  };

  const handleRetry = async () => {
    if (isRetrying) return;
    try {
      setIsRetrying(true);
      await retryPitch({ pitchId: pitch._id });
    } finally {
      setIsRetrying(false);
    }
  };

  const score = pitch.pitchScore ?? 0;
  const scoreTheme = getScoreTheme(score);
  const sentimentTheme = pitch.sentimentSummary
    ? getSentimentTheme(pitch.sentimentSummary)
    : null;
  const wpmStatus = pitch.wpm !== undefined ? getWpmStatus(pitch.wpm) : null;
  const transcriptSegments = pitch.transcript
    ? splitTranscriptByFillers(pitch.transcript)
    : [];

  const rankStyle =
    rank === 1
      ? "border-amber-400/50 bg-amber-400/15 text-amber-300"
      : rank === 2
        ? "border-slate-300/40 bg-slate-300/10 text-slate-200"
        : rank === 3
          ? "border-orange-500/40 bg-orange-500/10 text-orange-300"
          : "border-white/10 bg-arena-850 text-slate-400";

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-arena-900/85 p-5 shadow-[0_12px_40px_rgba(0,0,0,0.4)] transition duration-200 hover:border-white/[0.15] animate-fade-in-up sm:p-6">
      {/* Subtle top-right score tint for completed pitches */}
      {pitch.status === "done" && (
        <div
          className={`pointer-events-none absolute right-0 top-0 h-32 w-56 rounded-bl-full bg-gradient-to-bl ${scoreTheme.glowClass} opacity-60`}
        />
      )}

      {/* Header row */}
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {rank !== undefined && pitch.status === "done" && (
              <span
                className={`inline-flex h-6 min-w-[28px] items-center justify-center rounded-md border px-1.5 font-mono text-xs font-bold ${rankStyle}`}
              >
                #{rank}
              </span>
            )}
            <h3 className="truncate text-lg font-bold tracking-tight text-white sm:text-xl">
              {pitch.startupName}
            </h3>
            <span className="text-xs text-slate-500">•</span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-300">
              <User className="h-3.5 w-3.5 text-slate-500" />
              {pitch.founderName}
            </span>
            <span className="text-[11px] text-slate-500">
              {formatTimeAgo(pitch.createdAt)}
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            {pitch.tagline}
          </p>
        </div>

        {/* Right: Score badge (done) or Status badge (roasting/error) */}
        <div className="flex shrink-0 items-center gap-3">
          {pitch.status === "done" && pitch.pitchScore !== undefined && (
            <div
              className={`flex flex-col items-center rounded-2xl border px-4 py-2 ${scoreTheme.badgeClass}`}
            >
              <span className="font-mono text-2xl font-extrabold leading-none">
                {pitch.pitchScore}
              </span>
              <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider opacity-85">
                {scoreTheme.label}
              </span>
            </div>
          )}

          {pitch.status === "roasting" && (
            <div className="inline-flex items-center gap-2 rounded-full border border-ember-500/35 bg-ember-500/10 px-3.5 py-1.5 text-xs font-semibold text-ember-300">
              <Flame className="h-3.5 w-3.5 animate-pulse" />
              Roasting...
            </div>
          )}

          {pitch.status === "error" && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Error
            </div>
          )}
        </div>
      </div>

      {/* State: ROASTING */}
      {pitch.status === "roasting" && (
        <div className="mt-5 rounded-xl border border-ember-500/20 bg-arena-950/70 p-4">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-ember-200">
            <span>
              AssemblyAI is counting your &apos;ums&apos; and judging your
              pacing...
            </span>
            <span className="shrink-0 font-mono text-[11px] text-slate-400">
              live
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-arena-800">
            <div className="shimmer-bar h-full w-full rounded-full" />
          </div>
        </div>
      )}

      {/* State: ERROR */}
      {pitch.status === "error" && (
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-rose-500/25 bg-rose-500/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs leading-relaxed text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>
              {pitch.error ||
                "Something went wrong while roasting this pitch. Please try again."}
            </span>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            disabled={isRetrying}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/25 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRetrying ? "animate-spin" : ""}`}
            />
            {isRetrying ? "Retrying..." : "Retry"}
          </button>
        </div>
      )}

      {/* Audio player (available for roasting/error/done if URL is resolved) */}
      {pitch.audioUrl && (
        <div className="mt-4">
          <audio
            controls
            preload="metadata"
            src={pitch.audioUrl}
            className="h-9 w-full rounded-lg"
          />
        </div>
      )}

      {/* State: DONE */}
      {pitch.status === "done" && (
        <div className="mt-4 space-y-4">
          {/* Metric Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {pitch.wpm !== undefined && wpmStatus && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-arena-950/90 px-3 py-1 text-xs font-medium text-slate-200">
                <Gauge className="h-3.5 w-3.5 text-sky-400" />
                <span className="font-mono font-semibold">{pitch.wpm}</span> WPM
                <span className={`text-[11px] ${wpmStatus.className}`}>
                  ({wpmStatus.note})
                </span>
              </span>
            )}

            {pitch.fillerCount !== undefined && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                  pitch.fillerCount === 0
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : pitch.fillerCount <= 2
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                      : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                }`}
              >
                <span className="font-mono font-semibold">
                  {pitch.fillerCount}
                </span>{" "}
                {pitch.fillerCount === 1 ? "filler word" : "filler words"}
              </span>
            )}

            {sentimentTheme && (
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider ${sentimentTheme.className}`}
              >
                {sentimentTheme.label}
              </span>
            )}
          </div>

          {/* VC Roast Verdict Box */}
          {pitch.roastVerdict && (
            <div className="relative rounded-xl border border-ember-500/25 bg-gradient-to-br from-ember-500/[0.09] via-arena-950/90 to-rose-500/[0.06] p-4">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-ember-400">
                <MessageSquareQuote className="h-3.5 w-3.5" />
                VC Roast Verdict
              </div>
              <p className="text-sm leading-relaxed text-slate-100">
                &ldquo;{pitch.roastVerdict}&rdquo;
              </p>
            </div>
          )}

          {/* Key Phrases */}
          {pitch.keyPhrases && pitch.keyPhrases.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                <Tag className="h-3 w-3" />
                Key Phrases
              </span>
              {pitch.keyPhrases.map((phrase, idx) => (
                <span
                  key={`${phrase}-${idx}`}
                  className="rounded-md border border-white/[0.08] bg-arena-850 px-2.5 py-0.5 text-xs text-slate-300"
                >
                  {phrase}
                </span>
              ))}
            </div>
          )}

          {/* Bottom bar: Expandable transcript + Upvote button */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5">
            <button
              type="button"
              onClick={() => setTranscriptOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.05] hover:text-white"
            >
              {transcriptOpen ? (
                <ChevronUp className="h-3.5 w-3.5 text-ember-400" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              )}
              {transcriptOpen ? "Hide Transcript" : "View Full Transcript"}
              {pitch.fillerCount ? (
                <span className="ml-1 rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                  {pitch.fillerCount} highlighted
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={handleUpvote}
              disabled={isUpvoting}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                hasUpvotedLocal
                  ? "border-ember-500/50 bg-ember-500/15 text-ember-300"
                  : "border-white/[0.1] bg-arena-850 text-slate-200 hover:border-ember-500/40 hover:text-ember-300"
              }`}
            >
              <ThumbsUp
                className={`h-3.5 w-3.5 ${hasUpvotedLocal ? "fill-current" : ""}`}
              />
              <span className="font-mono">{pitch.votes}</span>
              <span className="hidden sm:inline">Upvote</span>
            </button>
          </div>

          {/* Expandable Full Transcript with filler words highlighted in red */}
          {transcriptOpen && (
            <div className="rounded-xl border border-white/[0.07] bg-arena-950/90 p-4 text-sm leading-relaxed text-slate-300">
              {transcriptSegments.length > 0 ? (
                <p>
                  {transcriptSegments.map((segment, index) =>
                    segment.isFiller ? (
                      <mark
                        key={index}
                        className="mx-0.5 rounded bg-rose-500/25 px-1 py-0.5 font-semibold text-rose-300 ring-1 ring-rose-500/35"
                        title="Filler word detected"
                      >
                        {segment.text}
                      </mark>
                    ) : (
                      <span key={index}>{segment.text}</span>
                    ),
                  )}
                </p>
              ) : (
                <p className="italic text-slate-500">
                  No transcript text available for this clip.
                </p>
              )}
              {pitch.fillerCount !== undefined && pitch.fillerCount > 0 && (
                <p className="mt-3 text-[11px] text-slate-500">
                  Highlighted words show detected fillers:{" "}
                  <span className="text-rose-300">
                    um, uh, like, basically, actually, you know
                  </span>
                  .
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Allow upvoting even while roasting/error? Keep upvote visible on roasting only if desired, or keep clean. */}
      {pitch.status !== "done" && (
        <div className="mt-4 flex items-center justify-end border-t border-white/[0.06] pt-3">
          <button
            type="button"
            onClick={handleUpvote}
            disabled={isUpvoting}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-arena-850 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-ember-500/40 hover:text-ember-300 active:scale-95"
          >
            <ThumbsUp className="h-3.5 w-3.5" />
            <span className="font-mono">{pitch.votes}</span>
          </button>
        </div>
      )}
    </article>
  );
}
