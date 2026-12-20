import { v } from "convex/values";
import {
  internalAction,
  internalMutation,
  mutation,
  query,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { sentimentValidator } from "./schema";

declare const process: { env: Record<string, string | undefined> };

const ASSEMBLYAI_BASE_URL = "https://api.assemblyai.com/v2/transcript";
const POLL_INTERVAL_MS = 2500;
const POLL_TIMEOUT_MS = 60_000;

const SINGLE_WORD_FILLERS = ["um", "uh", "like", "basically", "actually"] as const;
const MULTI_WORD_FILLERS = ["you know"] as const;

type Sentiment = "POSITIVE" | "NEUTRAL" | "NEGATIVE";

interface AssemblyAISentimentResult {
  sentiment: Sentiment;
  confidence: number;
  text: string;
}

interface AssemblyAIHighlightResult {
  text: string;
  count: number;
  rank: number;
}

interface AssemblyAITranscriptResponse {
  id: string;
  status: "queued" | "processing" | "completed" | "error";
  text?: string | null;
  audio_duration?: number | null;
  error?: string | null;
  sentiment_analysis_results?: AssemblyAISentimentResult[] | null;
  auto_highlights_result?: {
    status: string;
    results?: AssemblyAIHighlightResult[] | null;
  } | null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractFillers(transcript: string): {
  fillerWords: string[];
  fillerCount: number;
} {
  const lower = transcript.toLowerCase();
  const counts = new Map<string, number>();

  for (const phrase of MULTI_WORD_FILLERS) {
    const regex = new RegExp(`\\b${phrase}\\b`, "gi");
    const matches = lower.match(regex);
    if (matches && matches.length > 0) {
      counts.set(phrase, matches.length);
    }
  }

  for (const word of SINGLE_WORD_FILLERS) {
    const regex = new RegExp(`\\b${word}\\b`, "gi");
    const matches = lower.match(regex);
    if (matches && matches.length > 0) {
      counts.set(word, matches.length);
    }
  }

  let fillerCount = 0;
  const fillerWords: string[] = [];
  for (const [term, count] of counts.entries()) {
    fillerCount += count;
    for (let i = 0; i < count; i++) {
      fillerWords.push(term);
    }
  }

  return { fillerWords, fillerCount };
}

function computeSentiment(
  results: AssemblyAISentimentResult[] | null | undefined,
): { summary: Sentiment; positiveConfidence: number } {
  if (!results || results.length === 0) {
    return { summary: "NEUTRAL", positiveConfidence: 0.5 };
  }

  const weighted: Record<Sentiment, number> = {
    POSITIVE: 0,
    NEUTRAL: 0,
    NEGATIVE: 0,
  };
  let totalWeight = 0;

  for (const item of results) {
    const weight = Math.max(0.1, item.confidence ?? 0.5);
    if (item.sentiment in weighted) {
      weighted[item.sentiment] += weight;
      totalWeight += weight;
    }
  }

  let summary: Sentiment = "NEUTRAL";
  let best = -1;
  for (const key of ["POSITIVE", "NEUTRAL", "NEGATIVE"] as const) {
    if (weighted[key] > best) {
      best = weighted[key];
      summary = key;
    }
  }

  const positiveConfidence = totalWeight > 0 ? weighted.POSITIVE / totalWeight : 0.5;
  return { summary, positiveConfidence };
}

function extractKeyPhrases(
  highlights: AssemblyAIHighlightResult[] | null | undefined,
): string[] {
  if (!highlights || highlights.length === 0) {
    return [];
  }
  const seen = new Set<string>();
  const sorted = [...highlights].sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0));
  const phrases: string[] = [];

  for (const item of sorted) {
    const cleaned = item.text.trim();
    const key = cleaned.toLowerCase();
    if (!cleaned || seen.has(key)) continue;
    seen.add(key);
    phrases.push(cleaned);
    if (phrases.length >= 5) break;
  }

  return phrases;
}

function computePitchScore(params: {
  wordCount: number;
  wpm: number;
  fillerCount: number;
  sentimentSummary: Sentiment;
  positiveConfidence: number;
  durationSec: number;
}): number {
  const {
    wordCount,
    wpm,
    fillerCount,
    sentimentSummary,
    positiveConfidence,
    durationSec,
  } = params;

  if (wordCount === 0) {
    return 15;
  }

  // 1. Filler discipline (up to 30 pts)
  const fillerRatio = fillerCount / Math.max(1, wordCount);
  const fillerScore = Math.max(
    0,
    Math.min(30, 30 - fillerCount * 3.5 - fillerRatio * 90),
  );

  // 2. Pacing score (up to 30 pts, ideal 125-165 WPM)
  let pacingScore = 30;
  if (wpm < 125) {
    pacingScore = Math.max(4, 30 - (125 - wpm) * 0.45);
  } else if (wpm > 165) {
    pacingScore = Math.max(4, 30 - (wpm - 165) * 0.4);
  }

  // 3. Sentiment & conviction (up to 25 pts)
  let sentimentScore = 14 + positiveConfidence * 11;
  if (sentimentSummary === "POSITIVE") {
    sentimentScore = 17 + positiveConfidence * 8;
  } else if (sentimentSummary === "NEGATIVE") {
    sentimentScore = Math.max(4, 10 - (1 - positiveConfidence) * 4);
  }

  // 4. Punchy 30-second structure (up to 15 pts)
  let lengthScore = 15;
  if (wordCount < 25) {
    lengthScore = Math.max(3, (wordCount / 25) * 10);
  } else if (durationSec > 38) {
    lengthScore = Math.max(6, 15 - (durationSec - 38) * 0.5);
  } else if (durationSec < 12) {
    lengthScore = Math.max(5, 15 - (12 - durationSec) * 0.9);
  }

  return Math.round(
    Math.max(0, Math.min(100, fillerScore + pacingScore + sentimentScore + lengthScore)),
  );
}

function generateRoastVerdict(params: {
  startupName: string;
  pitchScore: number;
  wpm: number;
  fillerCount: number;
  sentimentSummary: Sentiment;
  wordCount: number;
}): string {
  const { startupName, pitchScore, wpm, fillerCount, sentimentSummary, wordCount } =
    params;

  if (wordCount < 10) {
    return `${startupName} just pitched us ${wordCount} words of dramatic silence—even stealth-mode founders say more than that. Bring a real hook, state the pain, and fill those 30 seconds before demo day eats you alive.`;
  }

  let opener: string;
  if (pitchScore >= 85) {
    opener = `Okay, ${startupName} actually woke up the partnership—a ${pitchScore}/100 delivery doesn't happen by accident in a 30-second gauntlet.`;
  } else if (pitchScore >= 70) {
    opener = `${startupName} landed a respectable ${pitchScore}/100, which buys you a polite "send me the deck" instead of an instant pass.`;
  } else if (pitchScore >= 55) {
    opener = `${startupName} scraped together a ${pitchScore}/100—there's a pulse here, sure, but half the room already checked Slack mid-pitch.`;
  } else {
    opener = `Rough outing for ${startupName} at ${pitchScore}/100: that pitch sounded like an unwritten slide deck falling down a stairwell.`;
  }

  const pacingNote =
    wpm > 180
      ? `At ${wpm} WPM you're auctioning cattle, not pitching Series A`
      : wpm > 165
        ? `At ${wpm} WPM you're rushing the punchline a hair`
        : wpm < 100
          ? `At ${wpm} WPM a sloth could interrupt with a follow-up question`
          : wpm < 125
            ? `At ${wpm} WPM you're dragging slightly—tighten the beat`
            : `Your ${wpm} WPM cadence actually hits the sweet spot`;

  const fillerNote =
    fillerCount === 0
      ? "with zero filler crutches—seriously rare discipline"
      : fillerCount <= 2
        ? `with only ${fillerCount} filler ${fillerCount === 1 ? "word" : "words"}, easy enough to polish out`
        : fillerCount <= 5
          ? `and ${fillerCount} filler words actively taxing investor patience`
          : `and a painful ${fillerCount} filler words turning your conviction into mush`;

  const sentimentTail =
    sentimentSummary === "NEGATIVE"
      ? "—also swap the doom-and-gloom tone for why you win."
      : sentimentSummary === "POSITIVE"
        ? "—keep that conviction, just sharpen the closing ask."
        : "—inject more spark so it feels like a movement, not a memo.";

  return `${opener} ${pacingNote}, ${fillerNote}${sentimentTail}`;
}

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const list = query({
  args: {},
  handler: async (ctx) => {
    const pitches = await ctx.db
      .query("pitches")
      .withIndex("by_createdAt")
      .order("desc")
      .take(30);

    return await Promise.all(
      pitches.map(async (pitch) => {
        const audioUrl = await ctx.storage.getUrl(pitch.storageId);
        return {
          ...pitch,
          audioUrl: audioUrl ?? pitch.audioUrl ?? undefined,
        };
      }),
    );
  },
});

export const submitPitch = mutation({
  args: {
    founderName: v.string(),
    startupName: v.string(),
    tagline: v.string(),
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    const founderName = args.founderName.trim();
    const startupName = args.startupName.trim();
    const tagline = args.tagline.trim();

    if (!founderName || !startupName || !tagline) {
      throw new Error("Founder name, startup name, and tagline are required.");
    }

    const audioUrl = await ctx.storage.getUrl(args.storageId);

    const pitchId = await ctx.db.insert("pitches", {
      founderName,
      startupName,
      tagline,
      storageId: args.storageId,
      audioUrl: audioUrl ?? undefined,
      status: "roasting",
      votes: 0,
      createdAt: Date.now(),
    });

    await ctx.scheduler.runAfter(0, internal.pitches.analyzeWithAssemblyAI, {
      pitchId,
      storageId: args.storageId,
      startupName,
    });

    return pitchId;
  },
});

export const retryPitch = mutation({
  args: {
    pitchId: v.id("pitches"),
  },
  handler: async (ctx, args) => {
    const pitch = await ctx.db.get(args.pitchId);
    if (!pitch) {
      throw new Error("Pitch not found.");
    }

    await ctx.db.patch(args.pitchId, {
      status: "roasting",
      error: undefined,
    });

    await ctx.scheduler.runAfter(0, internal.pitches.analyzeWithAssemblyAI, {
      pitchId: args.pitchId,
      storageId: pitch.storageId,
      startupName: pitch.startupName,
    });
  },
});

export const upvote = mutation({
  args: {
    pitchId: v.id("pitches"),
  },
  handler: async (ctx, args) => {
    const pitch = await ctx.db.get(args.pitchId);
    if (!pitch) {
      throw new Error("Pitch not found.");
    }
    await ctx.db.patch(args.pitchId, {
      votes: pitch.votes + 1,
    });
    return pitch.votes + 1;
  },
});

export const saveResult = internalMutation({
  args: {
    pitchId: v.id("pitches"),
    audioUrl: v.optional(v.string()),
    transcript: v.string(),
    pitchScore: v.number(),
    wpm: v.number(),
    fillerCount: v.number(),
    fillerWords: v.array(v.string()),
    sentimentSummary: sentimentValidator,
    keyPhrases: v.array(v.string()),
    roastVerdict: v.string(),
  },
  handler: async (ctx, args) => {
    const { pitchId, ...fields } = args;
    await ctx.db.patch(pitchId, {
      ...fields,
      status: "done",
      error: undefined,
    });
  },
});

export const saveError = internalMutation({
  args: {
    pitchId: v.id("pitches"),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.pitchId, {
      status: "error",
      error: args.error,
    });
  },
});

export const analyzeWithAssemblyAI = internalAction({
  args: {
    pitchId: v.id("pitches"),
    storageId: v.id("_storage"),
    startupName: v.string(),
  },
  handler: async (ctx, args) => {
    try {
      const apiKey = process.env.ASSEMBLYAI_API_KEY;
      if (!apiKey) {
        await ctx.runMutation(internal.pitches.saveError, {
          pitchId: args.pitchId,
          error:
            "Missing ASSEMBLYAI_API_KEY in Convex Dashboard Environment Variables. Add it and click Retry.",
        });
        return;
      }

      const audioUrl = await ctx.storage.getUrl(args.storageId);
      if (!audioUrl) {
        await ctx.runMutation(internal.pitches.saveError, {
          pitchId: args.pitchId,
          error: "Could not resolve a public URL for the uploaded audio file.",
        });
        return;
      }

      // 1. Kick off AssemblyAI transcription job
      const createRes = await fetch(ASSEMBLYAI_BASE_URL, {
        method: "POST",
        headers: {
          Authorization: apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          audio_url: audioUrl,
          disfluencies: true,
          sentiment_analysis: true,
          auto_highlights: true,
        }),
      });

      if (!createRes.ok) {
        const bodyText = await createRes.text().catch(() => "");
        throw new Error(
          `AssemblyAI submission failed (${createRes.status}): ${bodyText || createRes.statusText}`,
        );
      }

      const created = (await createRes.json()) as AssemblyAITranscriptResponse;
      if (!created.id) {
        throw new Error("AssemblyAI did not return a transcript ID.");
      }

      // 2. Poll every 2.5s up to 60s
      const deadline = Date.now() + POLL_TIMEOUT_MS;
      let transcriptData: AssemblyAITranscriptResponse = created;

      while (
        transcriptData.status !== "completed" &&
        transcriptData.status !== "error"
      ) {
        if (Date.now() >= deadline) {
          throw new Error(
            "AssemblyAI transcription timed out after 60 seconds. Please retry.",
          );
        }

        await sleep(POLL_INTERVAL_MS);

        const pollRes = await fetch(`${ASSEMBLYAI_BASE_URL}/${created.id}`, {
          method: "GET",
          headers: {
            Authorization: apiKey,
          },
        });

        if (!pollRes.ok) {
          const errText = await pollRes.text().catch(() => "");
          throw new Error(
            `AssemblyAI polling failed (${pollRes.status}): ${errText || pollRes.statusText}`,
          );
        }

        transcriptData = (await pollRes.json()) as AssemblyAITranscriptResponse;
      }

      if (transcriptData.status === "error") {
        throw new Error(
          transcriptData.error || "AssemblyAI failed to transcribe this audio clip.",
        );
      }

      // 3. Compute metrics
      const transcript = (transcriptData.text ?? "").trim();
      const words = transcript ? transcript.split(/\s+/).filter(Boolean) : [];
      const wordCount = words.length;
      const durationSec = Math.max(1, transcriptData.audio_duration ?? 30);
      const wpm = Math.round(wordCount / (durationSec / 60));

      const { fillerWords, fillerCount } = extractFillers(transcript);
      const { summary: sentimentSummary, positiveConfidence } = computeSentiment(
        transcriptData.sentiment_analysis_results,
      );
      const keyPhrases = extractKeyPhrases(
        transcriptData.auto_highlights_result?.results,
      );

      const pitchScore = computePitchScore({
        wordCount,
        wpm,
        fillerCount,
        sentimentSummary,
        positiveConfidence,
        durationSec,
      });

      const roastVerdict = generateRoastVerdict({
        startupName: args.startupName,
        pitchScore,
        wpm,
        fillerCount,
        sentimentSummary,
        wordCount,
      });

      // 4. Persist results
      await ctx.runMutation(internal.pitches.saveResult, {
        pitchId: args.pitchId,
        audioUrl,
        transcript: transcript || "(No speech detected in audio clip.)",
        pitchScore,
        wpm,
        fillerCount,
        fillerWords,
        sentimentSummary,
        keyPhrases,
        roastVerdict,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unexpected error during pitch analysis.";
      await ctx.runMutation(internal.pitches.saveError, {
        pitchId: args.pitchId,
        error: message,
      });
    }
  },
});
