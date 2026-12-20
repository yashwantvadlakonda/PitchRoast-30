import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const sentimentValidator = v.union(
  v.literal("POSITIVE"),
  v.literal("NEUTRAL"),
  v.literal("NEGATIVE"),
);

export const statusValidator = v.union(
  v.literal("roasting"),
  v.literal("done"),
  v.literal("error"),
);

export default defineSchema({
  pitches: defineTable({
    founderName: v.string(),
    startupName: v.string(),
    tagline: v.string(),
    storageId: v.id("_storage"),
    audioUrl: v.optional(v.string()),
    transcript: v.optional(v.string()),
    pitchScore: v.optional(v.number()),
    wpm: v.optional(v.number()),
    fillerCount: v.optional(v.number()),
    fillerWords: v.optional(v.array(v.string())),
    sentimentSummary: v.optional(sentimentValidator),
    keyPhrases: v.optional(v.array(v.string())),
    roastVerdict: v.optional(v.string()),
    status: statusValidator,
    error: v.optional(v.string()),
    votes: v.number(),
    createdAt: v.number(),
  })
    .index("by_createdAt", ["createdAt"])
    .index("by_score", ["pitchScore"]),
});
