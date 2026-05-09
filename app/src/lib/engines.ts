import {
  ApprovalRequest,
  GeneratedPlan,
  JudgePacket,
  Participant,
  ReadinessResult,
  SponsorRecommendation,
  SponsorTrack,
  Team,
  ToneMode
} from "@/types/domain";
import { event, tracks } from "@/lib/seed";
import { EventBrief } from "@/types/workflow";

export function generatePlan(): GeneratedPlan {
  return {
    concept: "A 7-hour AI engineer hackathon where teams build practical event, developer, and sponsor API workflows for real users.",
    positioning:
      "For builders who want to ship useful AI systems under pressure, with sponsor APIs treated as product capabilities instead of prize stickers.",
    checklist: [
      "Lock venue, AV, Wi-Fi, power strips, and accessibility route",
      "Confirm catering windows, dietary labels, water, coffee, trash flow, and volunteers",
      "Publish Eventbrite copy, sponsor tracks, rules, and submission form",
      "Prepare team formation, mentor office hours, demo order, and judge packets",
      "Run approval checks before sending emails, announcements, or vendor requests"
    ],
    runOfShow: [
      "09:00 check-in and breakfast",
      "10:00 kickoff and sponsor track briefings",
      "11:00 team formation closes",
      "13:00 lunch and mentor routing",
      "15:30 sponsor office hours",
      "17:00 submissions due",
      "18:00 demos and judging"
    ],
    venueRequirements: [
      "Capacity for 300 builders plus sponsor and judge seating",
      "Reliable high-density Wi-Fi and visible backup network instructions",
      "Table power, extension cords, AV adapters, mics, projector or LED wall",
      "Accessible entrance, quiet room, clear food path, and check-in queue space"
    ],
    cateringPlan: [
      "Lunch for 300 with vegetarian, halal, vegan, and allergen-aware labels",
      "Continuous water and coffee stations",
      "Afternoon snack reset before sponsor office hours",
      "Demo-time finger food that does not disrupt judging"
    ],
    logisticsChecklist: [
      "Badges, lanyards, wristbands, signage, Wi-Fi cards",
      "Power strips, extension cords, chargers, AV adapters",
      "Cups, plates, napkins, dietary labels, cleaning and trash bags",
      "First-aid kit, emergency contacts, lost-and-found, volunteer supplies"
    ],
    lumaCopy:
      "Join 300 AI builders in Singapore for a focused 7-hour hackathon. Register on Eventbrite, bring a laptop, pick a sponsor API, form a team, and ship a working demo by 17:00.",
    emailTimeline: [
      "Confirmation: immediately after signup",
      "One-week reminder: agenda, rules, and sponsor tracks",
      "One-day reminder: arrival, Wi-Fi, food, what to bring",
      "Morning-of: check-in and team formation",
      "Deadline reminder: 90 and 30 minutes before submissions",
      "Post-event: winners, sponsor recap, follow-up links"
    ]
  };
}

export function planApprovals(plan: GeneratedPlan): ApprovalRequest[] {
  return [
    makeApproval("venue_recommendation", "Approve venue shortlist", plan.venueRequirements.join("\n"), "medium"),
    makeApproval("catering_plan", "Approve catering and logistics plan", plan.cateringPlan.join("\n"), "medium"),
    makeApproval("eventbrite_copy", "Approve public Eventbrite copy", plan.lumaCopy, "low"),
    makeApproval("email_campaign", "Approve participant email timeline", plan.emailTimeline.join("\n"), "low"),
    makeApproval("announcement", "Approve kickoff announcement", "Welcome builders. Ship one focused demo before 17:00.", "low")
  ];
}

function makeApproval(actionType: string, title: string, proposedPayload: string, riskLevel: ApprovalRequest["riskLevel"]): ApprovalRequest {
  return {
    id: `${actionType}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    actionType,
    title,
    proposedPayload,
    reasoning: "Prepared by 67labs from event state. Human approval is required before any external action.",
    sources: ["Seed event profile", "Implementation plan fallback adapter"],
    riskLevel,
    status: "needs_approval",
    requestedByAgent: "67labs Planner",
    auditLog: ["Drafted in mock-safe mode"]
  };
}

export function parseAttendeeCsv(csv: string): Participant[] {
  const lines = csv.trim().split(/\r?\n/);
  const rows = lines.slice(1);
  return rows
    .map((row, index) => {
      const [name, email, skills = "", interests = "", checkedIn = "false", lookingForTeam = "true", preferredApis = ""] = row
        .split(",")
        .map((value) => value.trim());
      if (!name || !email) {
        return null;
      }
      return {
        id: `import-${Date.now()}-${index}`,
        name,
        email,
        skills: splitList(skills),
        interests: splitList(interests),
        checkedIn: checkedIn.toLowerCase() === "true",
        lookingForTeam: lookingForTeam.toLowerCase() !== "false",
        preferredApis: splitList(preferredApis)
      };
    })
    .filter((participant): participant is Participant => participant !== null);
}

function splitList(value: string): string[] {
  return value
    .split(/[;,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function recommendTracks(idea: string, selectedApis: string[] = [], sourceTracks: SponsorTrack[] = tracks): SponsorRecommendation[] {
  const haystack = `${idea} ${selectedApis.join(" ")}`.toLowerCase();
  return sourceTracks
    .map((track) => {
      const keywordHits = track.keywords.filter((keyword) => haystack.includes(keyword.toLowerCase())).length;
      const apiHit =
        selectedApis.some((api) => track.sponsor.toLowerCase().includes(api.toLowerCase()) || track.name.toLowerCase().includes(api.toLowerCase())) ||
        haystack.includes(track.id);
      const fit = Math.min(98, 45 + keywordHits * 13 + (apiHit ? 20 : 0));
      const forced = fit < 58 || selectedApis.length > 4;
      return {
        trackId: track.id,
        trackName: track.name,
        sponsor: track.sponsor,
        fit,
        why: `${track.sponsor} fits because this idea can show ${track.criteria.toLowerCase()}`,
        qualifyingFeature: `Ship visible evidence: ${track.requiredEvidence[0]}.`,
        warning: forced ? "This may feel forced unless the feature is central to the demo." : undefined
      };
    })
    .sort((a, b) => b.fit - a.fit)
    .slice(0, 4);
}

export function scoreReadiness(team: Team, tone: ToneMode): ReadinessResult {
  const hasRepo = Boolean(team.repoUrl);
  const hasLive = Boolean(team.liveUrl);
  const tooManyTracks = team.selectedTracks.length > 4;
  const ideaWords = team.idea.split(/\s+/).length;
  const scopePenalty = tooManyTracks ? 24 : ideaWords > 28 ? 12 : 0;
  const base = 42 + (hasRepo ? 16 : 0) + (hasLive ? 18 : 0) + Math.min(team.selectedTracks.length, 3) * 7;
  const score = Math.max(12, Math.min(96, base - scopePenalty));
  const checklist = [
    hasRepo ? "Repo link present" : "Add a repo link",
    hasLive ? "Live demo present" : "Add live link or recording fallback",
    tooManyTracks ? "Reduce sponsor tracks to the strongest two" : "Sponsor track count is believable",
    score > 70 ? "Demo path is likely clear" : "Write a 60-second demo script"
  ];
  const cuts = tooManyTracks
    ? ["Cut secondary sponsor tracks", "Keep one user path", "Replace nonessential automations with screenshots"]
    : ["Cut polish work until core path is stable", "Prepare fallback screenshots"];
  const warningByTone = {
    Professional: `${team.name} should focus on one complete workflow before adding more integrations.`,
    Friendly: `${team.name} is close. Pick the clearest demo path and save extra ideas for the recap.`,
    "Scope Goblin": `${team.name} selected ${team.selectedTracks.length} tracks. Credibility warning. Feed the demo, not the feature pile.`
  };

  return {
    score,
    checklist,
    cuts,
    nextAction: hasLive ? "Practice the demo path twice." : "Create a live link or two-minute recording fallback.",
    warning: warningByTone[tone],
    evidence: [
      hasRepo ? `Repo evidence: ${team.repoUrl}` : "Repo evidence missing",
      hasLive ? `Live evidence: ${team.liveUrl}` : "Live evidence missing",
      "Mock repo inspection: package/env/API usage checklist prepared"
    ]
  };
}

export function generateJudgePacket(team: Team): JudgePacket {
  const recs = recommendTracks(team.idea, team.selectedTracks).slice(0, 3);
  return {
    id: `packet-${team.id}`,
    submissionId: `submission-${team.id}`,
    projectName: team.name,
    oneLine: `${team.name} helps hackathon teams ship a clearer demo by focusing ${team.idea.toLowerCase()}`,
    helps: "Hackathon organisers, judges, sponsors, and teams who need a faster path from messy project state to demo-ready evidence.",
    does: team.idea,
    apiUsage: recs.map((rec) => `${rec.sponsor}: ${rec.qualifyingFeature}`),
    demoPath: team.liveUrl
      ? `Open ${team.liveUrl}, run the primary workflow, then show repo/API evidence.`
      : "Use local demo or recording fallback, then show repo/API evidence.",
    risks: [
      team.selectedTracks.length > 4 ? "Too many sponsor tracks may dilute judging story." : "Track scope is manageable.",
      team.repoUrl ? "Repo link available for verification." : "Repo link missing."
    ],
    questions: [
      "What is the single user outcome this demo proves?",
      "Which API is central rather than decorative?",
      "What fails gracefully if external services are unavailable?"
    ]
  };
}

export function answerCherry(question: string, eventBrief?: EventBrief | null, plan?: GeneratedPlan | null): string {
  const q = question.toLowerCase();
  const name = eventBrief?.name ?? event.name;
  const city = eventBrief?.city ?? event.city;
  const dateTime = eventBrief?.dateTime ?? "the published event date";
  const schedule = plan?.runOfShow ?? [];
  const submissionLine = schedule.find((item) => /submit|deadline|final/i.test(item));
  const demoLine = schedule.find((item) => /demo|present|closing/i.test(item)) ?? schedule.find((item) => /judg/i.test(item));
  const foodLine = schedule.find((item) => /lunch|food|cater|break/i.test(item)) ?? plan?.cateringPlan?.[0];
  if (q.includes("submit")) {
    return submissionLine
      ? `${submissionLine}. Include the required links, owner names, and a short summary before the listed deadline.`
      : `Use the ${name} submission or intake form once the organiser adds it. Include owner names, links, and a short summary.`;
  }
  if (q.includes("demo") || q.includes("demos")) {
    return demoLine
      ? `${demoLine}. Keep the presentation tight and make the primary outcome visible quickly.`
      : `The ${name} presentation window is not locked yet. Ask the organiser to add it to the run-of-show.`;
  }
  if (q.includes("food") || q.includes("lunch") || q.includes("coffee") || q.includes("halal") || q.includes("cater")) {
    return foodLine
      ? `${foodLine}. The organiser should keep dietary labels and vendor escalation details visible.`
      : "Food details are not locked yet. Ask the organiser to add catering timing, dietary labels, and vendor contact details.";
  }
  if (q.includes("track") || q.includes("api")) {
    const sponsors = eventBrief?.sponsors?.length ? eventBrief.sponsors.join(", ") : "the configured sponsor or partner list";
    return `Pick the sponsor or partner track where the capability is central to the participant workflow. Current options: ${sponsors}.`;
  }
  if (q.includes("team") || q.includes("teammate")) {
    return "Use the participant list and team matching panel to find complementary skills. Agree on one shared outcome before adding extra scope.";
  }
  if (q.includes("where") || q.includes("location") || q.includes("venue")) {
    const venue = plan?.venueRecommendation;
    return venue ? `${name} is planned for ${city}. Venue recommendation: ${venue}.` : `${name} is planned for ${city}. Check the Eventbrite page or organiser desk for room-specific instructions.`;
  }
  if (q.includes("when") || q.includes("date")) {
    return `${name} is planned for ${dateTime}. Use the live run-of-show for exact arrival and program times.`;
  }
  return "I do not have that detail in event state yet. Ask an organiser to add it to schedule, logistics, FAQ, sponsor notes, or the event brief so Cherry can answer it reliably.";
}
