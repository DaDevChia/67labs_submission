import {
  ApprovalRequest,
  CateringPlan,
  EmailDraft,
  Event,
  Participant,
  RiskSignal,
  ScheduleItem,
  SponsorTrack,
  Submission,
  Team,
  Venue
} from "@/types/domain";

export const event: Event = {
  id: "event-ai-eng-sg",
  name: "AI Engineer Hackathon Singapore",
  city: "Singapore",
  date: "2026-05-10T09:00:00+08:00",
  audience: "300 AI builders, founders, designers, and sponsor API hackers",
  budget: 28000,
  headcount: 300,
  status: "planning"
};

export const venues: Venue[] = [
  {
    id: "venue-foundry",
    name: "The Foundry Hall",
    capacity: 340,
    cost: 11800,
    wifi: "Dedicated event SSID, 1Gbps uplink",
    power: "Table power drops plus 80 extension strips",
    accessibility: "Step-free entry, lift access, quiet room",
    cateringPolicy: "External catering allowed with loading bay slot",
    av: "Stage, two roaming mics, projector, confidence monitor",
    score: 91
  },
  {
    id: "venue-arcade",
    name: "Arcade Campus Studio",
    capacity: 260,
    cost: 7600,
    wifi: "Shared building Wi-Fi",
    power: "Wall power only, needs rental strips",
    accessibility: "Lift access, narrow check-in corridor",
    cateringPolicy: "Approved vendor list only",
    av: "LED wall and stage lighting",
    score: 76
  }
];

export const cateringPlans: CateringPlan[] = [
  {
    id: "catering-bento",
    vendor: "BentoOps Kitchen",
    cost: 7200,
    meals: ["Lunch bentos", "Afternoon snacks", "Coffee refill", "Demo-time finger food"],
    dietary: ["Vegetarian", "Halal", "Vegan", "Gluten-aware labels"],
    logistics: ["Dietary labels", "Water station", "Coffee urns", "Trash sorting", "Napkins and cutlery"],
    score: 88
  },
  {
    id: "catering-market",
    vendor: "Market Table Collective",
    cost: 9400,
    meals: ["Food hall vouchers", "Snack wall", "Bubble tea run", "Late demo desserts"],
    dietary: ["Vegetarian", "Halal stalls", "Allergen notes by stall"],
    logistics: ["Voucher desk", "Queue steward", "Dietary signage", "Sponsor snack table"],
    score: 82
  }
];

export const participants: Participant[] = [
  ["Ari Tan", "ari@example.com", "frontend,design", "voice agents,event tools", true, false, "OpenAI,ElevenLabs"],
  ["Maya Lee", "maya@example.com", "backend,convex", "team ops,realtime", true, true, "Convex,Smithery"],
  ["Noah Singh", "noah@example.com", "ml,search", "sponsor docs,rag", true, true, "Exa,OpenAI"],
  ["Jules Wong", "jules@example.com", "product,copy", "participant comms", false, true, "OpenAI,Resend"],
  ["Priya Raman", "priya@example.com", "fullstack", "judging,analytics", true, false, "Cursor SDK,Daytona"],
  ["Kenji Lim", "kenji@example.com", "mobile,voice", "multilingual support", true, true, "Gemini,ElevenLabs"],
  ["Sara Chen", "sara@example.com", "design,media", "badges,recaps", true, true, "Fal,GPT Image"],
  ["Diego Santos", "diego@example.com", "backend,agents", "connector workflows", false, true, "Smithery,Manus"],
  ["Lina Park", "lina@example.com", "data,ops", "check-in,logistics", true, false, "Convex,Exa"],
  ["Omar Aziz", "omar@example.com", "frontend", "dashboards", true, true, "Vercel,OpenAI"],
  ["Tessa Ng", "tessa@example.com", "pm,community", "team matching", false, true, "OpenAI"],
  ["Victor Ho", "victor@example.com", "infra", "deployment", true, false, "Cloudflare,Daytona"]
].map(([name, email, skills, interests, checkedIn, lookingForTeam, preferredApis], index) => ({
  id: `p-${index + 1}`,
  name: String(name),
  email: String(email),
  skills: String(skills).split(","),
  interests: String(interests).split(","),
  checkedIn: Boolean(checkedIn),
  lookingForTeam: Boolean(lookingForTeam),
  preferredApis: String(preferredApis).split(",")
}));

export const teams: Team[] = [
  {
    id: "team-1",
    name: "Cherry Pit Crew",
    members: ["Ari Tan", "Kenji Lim", "Jules Wong"],
    idea: "A multilingual help desk that answers event questions and voices deadline announcements.",
    repoUrl: "https://github.com/example/cherry-pit-crew",
    liveUrl: "https://cherry.example.com",
    selectedTracks: ["openai-realtime", "elevenlabs", "convex"],
    demoReadinessScore: 82
  },
  {
    id: "team-2",
    name: "Sponsor Compass",
    members: ["Noah Singh", "Maya Lee"],
    idea: "Search sponsor docs and route projects to the best prize tracks with evidence.",
    repoUrl: "https://github.com/example/sponsor-compass",
    selectedTracks: ["exa", "openai", "convex"],
    demoReadinessScore: 73
  },
  {
    id: "team-3",
    name: "Scope Volcano",
    members: ["Tessa Ng", "Diego Santos"],
    idea: "An app that plans events, makes media, books vendors, writes code, runs judging, and launches a social network.",
    selectedTracks: ["openai", "gemini-media", "fal", "smithery", "cursor", "daytona", "cloudflare"],
    demoReadinessScore: 34
  },
  {
    id: "team-4",
    name: "JudgeBrief",
    members: ["Priya Raman", "Lina Park"],
    idea: "Turns messy submissions into clean judging packets with API evidence.",
    repoUrl: "https://github.com/example/judgebrief",
    selectedTracks: ["cursor", "openai", "daytona"],
    demoReadinessScore: 68
  },
  {
    id: "team-5",
    name: "BadgeForge",
    members: ["Sara Chen", "Omar Aziz"],
    idea: "Generates team badges, project thumbnails, and recap visuals for hackathon organisers.",
    liveUrl: "https://badgeforge.example.com",
    selectedTracks: ["fal", "gpt-image", "vercel"],
    demoReadinessScore: 79
  }
];

export const tracks: SponsorTrack[] = [
  {
    id: "openai",
    sponsor: "OpenAI / Codex",
    name: "Best use of GPT-5.5 & Codex",
    criteria: "Use OpenAI reasoning or Codex meaningfully in the core workflow.",
    prize: "Sponsor track prize",
    requiredEvidence: ["Prompt or agent workflow", "Model output visible in UX", "Human review path"],
    keywords: ["reasoning", "agent", "judge", "copy", "planner", "chat", "rubric"]
  },
  {
    id: "openai-realtime",
    sponsor: "OpenAI",
    name: "Best use of GPT Realtime / Translate",
    criteria: "Realtime voice or multilingual participant support.",
    prize: "Sponsor track prize",
    requiredEvidence: ["Voice or translation demo", "Live event context", "Fallback text path"],
    keywords: ["voice", "translate", "multilingual", "chat", "announcement"]
  },
  {
    id: "gpt-image",
    sponsor: "OpenAI",
    name: "Best use of GPT Image 2",
    criteria: "Generated visual assets that support the event workflow.",
    prize: "Sponsor track prize",
    requiredEvidence: ["Generated image", "Event-specific prompt", "Reusable asset"],
    keywords: ["image", "badge", "thumbnail", "poster", "visual", "media"]
  },
  {
    id: "gemini-media",
    sponsor: "Gemini",
    name: "Best Gen Media Track",
    criteria: "Use Gemini media generation for event or team assets.",
    prize: "Sponsor track prize",
    requiredEvidence: ["Generated media", "Project-specific asset", "Prompt history"],
    keywords: ["gemini", "media", "video", "image", "voice"]
  },
  {
    id: "convex",
    sponsor: "Convex",
    name: "Realtime Event State",
    criteria: "Realtime backend for teams, schedules, Q&A, and approvals.",
    prize: "$500 gift cards for top teams",
    requiredEvidence: ["Schema", "Realtime updates", "Server functions"],
    keywords: ["realtime", "database", "state", "dashboard", "schedule", "approval"]
  },
  {
    id: "exa",
    sponsor: "Exa",
    name: "Most creative use of Exa",
    criteria: "AI-native search for venue, sponsor docs, originality, or evidence.",
    prize: "reMarkable tablet",
    requiredEvidence: ["Search query", "Source links", "Grounded summary"],
    keywords: ["search", "docs", "research", "source", "venue", "originality", "sponsor"]
  },
  {
    id: "smithery",
    sponsor: "Smithery",
    name: "Connector Workflow Automation",
    criteria: "Use connectors to prepare or execute multi-step workflows.",
    prize: "$1,000 credits",
    requiredEvidence: ["Connector list", "Workflow steps", "Approval before execution"],
    keywords: ["connector", "email", "calendar", "docs", "workflow", "automation"]
  },
  {
    id: "elevenlabs",
    sponsor: "ElevenLabs",
    name: "Voice Announcements",
    criteria: "Narrated announcements or participant support voice.",
    prize: "Creator credits",
    requiredEvidence: ["Audio output", "Script", "Event-state trigger"],
    keywords: ["voice", "audio", "announcement", "mc", "narration"]
  },
  {
    id: "fal",
    sponsor: "Fal",
    name: "Generated Event Media",
    criteria: "Fast generated image/video/audio assets for hackathon ops.",
    prize: "$1,000 Fal credits",
    requiredEvidence: ["Generation call", "Prompt", "Rendered asset"],
    keywords: ["image", "video", "badge", "thumbnail", "mascot", "media"]
  },
  {
    id: "cursor",
    sponsor: "Cursor SDK",
    name: "Developer Workflow Checks",
    criteria: "Developer tooling or repo inspection using Cursor SDK.",
    prize: "Cursor Ultra",
    requiredEvidence: ["Repo inspection", "Findings", "Developer action"],
    keywords: ["repo", "code", "sdk", "inspection", "developer", "api evidence"]
  },
  {
    id: "daytona",
    sponsor: "Daytona",
    name: "Reproducible Judging Environments",
    criteria: "Use workspaces to verify or run projects consistently.",
    prize: "Daytona credits",
    requiredEvidence: ["Workspace link", "Run instructions", "Verification result"],
    keywords: ["workspace", "environment", "judging", "reproducible", "repo"]
  }
];

export const schedule: ScheduleItem[] = [
  { id: "s-1", time: "09:00", title: "Check-in opens", owner: "Ops", reminder: "Welcome and Wi-Fi cards ready" },
  { id: "s-2", time: "10:00", title: "Kickoff and sponsor briefings", owner: "MC", reminder: "Announce tracks and judging rubric" },
  { id: "s-3", time: "11:00", title: "Team formation closes", owner: "Community", reminder: "Route solo builders to open teams" },
  { id: "s-4", time: "13:00", title: "Lunch arrives", owner: "Logistics", reminder: "Dietary labels and queue flow" },
  { id: "s-5", time: "15:30", title: "Sponsor office hours", owner: "Sponsors", reminder: "Push sponsor recommender" },
  { id: "s-6", time: "17:00", title: "Submission deadline", owner: "Judging", reminder: "Freeze scope, upload repo/live link" },
  { id: "s-7", time: "18:00", title: "Demos start", owner: "MC", reminder: "Judge packets ready" }
];

export const submissions: Submission[] = [
  {
    id: "sub-1",
    teamId: "team-1",
    projectName: "Cherry Live",
    summary: "Voice and text Q&A bot for hackathon participants using live event state.",
    repoUrl: "https://github.com/example/cherry-pit-crew",
    liveUrl: "https://cherry.example.com",
    selectedTracks: ["openai-realtime", "elevenlabs", "convex"]
  },
  {
    id: "sub-2",
    teamId: "team-2",
    projectName: "Sponsor Compass",
    summary: "Evidence-backed sponsor track recommender using search and realtime team data.",
    repoUrl: "https://github.com/example/sponsor-compass",
    selectedTracks: ["exa", "openai", "convex"]
  },
  {
    id: "sub-3",
    teamId: "team-3",
    projectName: "Everything App",
    summary: "A universal event operating system with media, judging, booking, social, and code agents.",
    selectedTracks: ["openai", "gemini-media", "fal", "smithery", "cursor", "daytona", "convex"]
  }
];

export const riskSignals: RiskSignal[] = [
  {
    id: "risk-1",
    teamId: "team-3",
    title: "Scope overload",
    detail: "Seven sponsor tracks selected and no live link. Recommend cutting to one demoable workflow.",
    level: "critical"
  },
  {
    id: "risk-2",
    teamId: "team-4",
    title: "Repo evidence missing",
    detail: "JudgeBrief has a repo but no live link. Prepare recording fallback.",
    level: "medium"
  }
];

export const emailDrafts: EmailDraft[] = [
  {
    id: "email-1",
    type: "participant reminder",
    segment: "participants",
    subject: "Tomorrow: AI Engineer Hackathon Singapore",
    body: "Bring your laptop, charger, and one project idea. Check-in opens at 09:00.",
    status: "needs_approval"
  }
];

export const approvals: ApprovalRequest[] = [
  {
    id: "approval-1",
    actionType: "email_draft",
    title: "Send one-day participant reminder",
    proposedPayload: "Participant reminder email to all confirmed attendees.",
    reasoning: "Participants need arrival time, Wi-Fi, food, and submission expectations before event day.",
    sources: ["Seed event schedule", "Participant segment"],
    riskLevel: "low",
    status: "needs_approval",
    requestedByAgent: "67labs Planner",
    auditLog: ["Drafted by seeded workflow"]
  }
];

export const attendeeCsv = `name,email,skills,interests,checkedIn,lookingForTeam,preferredApis
Rae Koh,rae@example.com,frontend;design,media;badges,true,true,Fal;GPT Image
Samir Patel,samir@example.com,backend;agents,workflow;email,false,true,Smithery;OpenAI
Elena Garcia,elena@example.com,ml;search,sponsor docs;venues,true,true,Exa;OpenAI`;
