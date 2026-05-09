export type ApprovalStatus =
  | "drafted"
  | "needs_approval"
  | "approved"
  | "executed"
  | "rejected"
  | "failed";

export type RiskLevel = "low" | "medium" | "high" | "critical";
export type ToneMode = "Professional" | "Friendly" | "Scope Goblin";

export type Event = {
  id: string;
  name: string;
  city: string;
  date: string;
  audience: string;
  budget: number;
  headcount: number;
  status: "planning" | "live" | "wrap";
};

export type Venue = {
  id: string;
  name: string;
  capacity: number;
  cost: number;
  wifi: string;
  power: string;
  accessibility: string;
  cateringPolicy: string;
  av: string;
  score: number;
};

export type CateringPlan = {
  id: string;
  vendor: string;
  cost: number;
  meals: string[];
  dietary: string[];
  logistics: string[];
  score: number;
};

export type Participant = {
  id: string;
  name: string;
  email: string;
  skills: string[];
  interests: string[];
  checkedIn: boolean;
  lookingForTeam: boolean;
  preferredApis: string[];
};

export type Team = {
  id: string;
  name: string;
  members: string[];
  idea: string;
  repoUrl?: string;
  liveUrl?: string;
  selectedTracks: string[];
  demoReadinessScore: number;
};

export type SponsorTrack = {
  id: string;
  sponsor: string;
  name: string;
  criteria: string;
  prize: string;
  requiredEvidence: string[];
  keywords: string[];
};

export type ScheduleItem = {
  id: string;
  time: string;
  title: string;
  owner: string;
  reminder: string;
};

export type Announcement = {
  id: string;
  audience: string;
  tone: ToneMode;
  channel: string;
  draft: string;
  status: ApprovalStatus;
};

export type EmailDraft = {
  id: string;
  type: string;
  segment: string;
  subject: string;
  body: string;
  status: ApprovalStatus;
};

export type Submission = {
  id: string;
  teamId: string;
  projectName: string;
  summary: string;
  repoUrl?: string;
  liveUrl?: string;
  selectedTracks: string[];
};

export type JudgePacket = {
  id: string;
  submissionId: string;
  projectName: string;
  oneLine: string;
  helps: string;
  does: string;
  apiUsage: string[];
  demoPath: string;
  risks: string[];
  questions: string[];
};

export type RiskSignal = {
  id: string;
  teamId?: string;
  title: string;
  detail: string;
  level: RiskLevel;
};

export type ApprovalRequest = {
  id: string;
  actionType: string;
  title: string;
  proposedPayload: string;
  reasoning: string;
  sources: string[];
  riskLevel: RiskLevel;
  status: ApprovalStatus;
  requestedByAgent: string;
  approvedByHuman?: string;
  executedAt?: string;
  auditLog: string[];
};

export type GeneratedPlan = {
  concept: string;
  positioning: string;
  checklist: string[];
  runOfShow: string[];
  venueRecommendation?: string;
  venueRequirements: string[];
  cateringRecommendation?: string;
  cateringPlan: string[];
  logisticsChecklist: string[];
  lumaCopy: string;
  emailTimeline: string[];
};

export type SponsorRecommendation = {
  trackId: string;
  trackName: string;
  sponsor: string;
  fit: number;
  why: string;
  qualifyingFeature: string;
  warning?: string;
};

export type ReadinessResult = {
  score: number;
  checklist: string[];
  cuts: string[];
  nextAction: string;
  warning: string;
  evidence: string[];
};
