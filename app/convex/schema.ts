import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  events: defineTable({
    name: v.string(),
    city: v.string(),
    date: v.string(),
    audience: v.string(),
    budget: v.number(),
    headcount: v.number(),
    status: v.string()
  }),
  participants: defineTable({
    eventId: v.string(),
    name: v.string(),
    email: v.string(),
    skills: v.array(v.string()),
    interests: v.array(v.string()),
    checkedIn: v.boolean(),
    lookingForTeam: v.boolean(),
    preferredApis: v.array(v.string())
  }).index("by_event", ["eventId"]),
  teams: defineTable({
    eventId: v.string(),
    name: v.string(),
    members: v.array(v.string()),
    idea: v.string(),
    repoUrl: v.optional(v.string()),
    liveUrl: v.optional(v.string()),
    selectedTracks: v.array(v.string()),
    demoReadinessScore: v.number()
  }).index("by_event", ["eventId"]),
  sponsorTracks: defineTable({
    sponsor: v.string(),
    name: v.string(),
    criteria: v.string(),
    prize: v.string(),
    requiredEvidence: v.array(v.string()),
    keywords: v.array(v.string())
  }),
  approvalRequests: defineTable({
    eventId: v.string(),
    actionType: v.string(),
    title: v.string(),
    proposedPayload: v.string(),
    reasoning: v.string(),
    sources: v.array(v.string()),
    riskLevel: v.string(),
    status: v.string(),
    requestedByAgent: v.string(),
    approvedByHuman: v.optional(v.string()),
    executedAt: v.optional(v.string()),
    auditLog: v.array(v.string())
  }).index("by_event", ["eventId"]),
  qnaMessages: defineTable({
    eventId: v.string(),
    role: v.string(),
    content: v.string(),
    createdAt: v.number()
  }).index("by_event", ["eventId"])
});
