export type Sentiment = "POSITIVE" | "NEUTRAL" | "NEGATIVE";

export interface ScoreTheme {
  label: string;
  badgeClass: string;
  ringClass: string;
  textClass: string;
  glowClass: string;
}

export function getScoreTheme(score: number): ScoreTheme {
  if (score >= 80) {
    return {
      label: "Term Sheet Ready",
      badgeClass:
        "bg-emerald-500/15 border-emerald-400/40 text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.18)]",
      ringClass: "stroke-emerald-400",
      textClass: "text-emerald-300",
      glowClass: "from-emerald-500/15 to-transparent",
    };
  }
  if (score >= 55) {
    return {
      label: "Send the Deck",
      badgeClass:
        "bg-amber-500/15 border-amber-400/40 text-amber-300 shadow-[0_0_24px_rgba(245,158,11,0.16)]",
      ringClass: "stroke-amber-400",
      textClass: "text-amber-300",
      glowClass: "from-amber-500/15 to-transparent",
    };
  }
  return {
    label: "Back to Stealth",
    badgeClass:
      "bg-rose-500/15 border-rose-400/40 text-rose-300 shadow-[0_0_24px_rgba(244,63,94,0.18)]",
    ringClass: "stroke-rose-400",
    textClass: "text-rose-300",
    glowClass: "from-rose-500/15 to-transparent",
  };
}

export function getSentimentTheme(sentiment: Sentiment): {
  label: string;
  className: string;
} {
  switch (sentiment) {
    case "POSITIVE":
      return {
        label: "Positive",
        className: "bg-emerald-500/10 border-emerald-500/30 text-emerald-300",
      };
    case "NEGATIVE":
      return {
        label: "Negative",
        className: "bg-rose-500/10 border-rose-500/30 text-rose-300",
      };
    default:
      return {
        label: "Neutral",
        className: "bg-slate-500/15 border-slate-400/25 text-slate-300",
      };
  }
}

export function getWpmStatus(wpm: number): {
  note: string;
  className: string;
} {
  if (wpm >= 125 && wpm <= 165) {
    return {
      note: "Ideal",
      className: "text-emerald-300",
    };
  }
  if (wpm > 165) {
    return {
      note: "Fast",
      className: "text-amber-300",
    };
  }
  return {
    note: "Slow",
    className: "text-amber-300",
  };
}

export function formatTimeAgo(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 10) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, "0")}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const FILLER_HIGHLIGHT_REGEX =
  /(\byou know\b|\bbasically\b|\bactually\b|\blike\b|\bum\b|\buh\b)/gi;

export interface TranscriptSegment {
  text: string;
  isFiller: boolean;
}

export function splitTranscriptByFillers(transcript: string): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  let lastIndex = 0;
  const regex = new RegExp(FILLER_HIGHLIGHT_REGEX.source, "gi");
  let match: RegExpExecArray | null;

  while ((match = regex.exec(transcript)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        text: transcript.slice(lastIndex, match.index),
        isFiller: false,
      });
    }
    segments.push({
      text: match[0],
      isFiller: true,
    });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < transcript.length) {
    segments.push({
      text: transcript.slice(lastIndex),
      isFiller: false,
    });
  }

  return segments;
}
