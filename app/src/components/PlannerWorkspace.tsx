// @ts-nocheck
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { answerCherry, generateJudgePacket, parseAttendeeCsv, recommendTracks, scoreReadiness } from "@/lib/engines";
import { parseEventIntake } from "@/lib/intake";
import {
  attendeeCsv,
  cateringPlans,
  participants,
  riskSignals,
  schedule,
  submissions,
  teams,
  tracks,
  venues
} from "@/lib/seed";

// ── Node graph ────────────────────────────────────────────────────────────
const PREREQ_NODES = [
  { id: 'brief',      level: 0, label: 'Event brief locked',       agent: 'mc',       baseStatus: 'done',     deps: [] },
  { id: 'venue',      level: 1, label: 'Venue confirmed',          agent: 'mc',       baseStatus: 'action',   deps: ['brief'],
    action: { l: 'Open venue shortlist', h: 'https://www.google.com/search?q=event+venue' } },
  { id: 'eb-copy',    level: 1, label: 'Eventbrite copy approved', agent: 'mc',       baseStatus: 'approval', deps: ['brief'],     approvalKey: 'eventbrite' },
  { id: 'catering',   level: 1, label: 'Catering confirmed',       agent: 'catering', baseStatus: 'action',   deps: ['brief'],
    action: { l: 'Open vendor shortlist', h: 'https://www.google.com/search?q=event+catering' } },
  { id: 'spon-docs',  level: 1, label: 'Sponsor briefs in',        agent: 'sponsor',  baseStatus: 'done',     deps: ['brief'] },
  { id: 'schedule',   level: 1, label: 'Run-of-show locked',       agent: 'mc',       baseStatus: 'done',     deps: ['brief'] },
  { id: 'eb-live',    level: 2, label: 'Eventbrite live',          agent: 'mc',       baseStatus: 'blocked',  deps: ['eb-copy', 'venue'] },
  { id: 'spon-oh',    level: 2, label: 'Sponsor office hrs set',   agent: 'sponsor',  baseStatus: 'action',   deps: ['spon-docs'],
    action: { l: 'Book slots', h: 'https://docs.google.com/forms' } },
  { id: 'j-packet',   level: 2, label: 'Judging packet sent',      agent: 'mc',       baseStatus: 'action',   deps: ['schedule', 'spon-docs'],
    action: { l: 'Open doc', h: 'https://docs.google.com' } },
  { id: 'att-list',   level: 3, label: 'Attendee list confirmed',  agent: 'mc',       baseStatus: 'blocked',  deps: ['eb-live'] },
  { id: 'cherry-live',level: 3, label: 'Cherry helpdesk ready',    agent: 'cherry',   baseStatus: 'blocked',  deps: ['eb-live'] },
  { id: 'email-app',  level: 4, label: 'Email campaign approved',  agent: 'mc',       baseStatus: 'approval', deps: ['att-list'],   approvalKey: 'emails' },
  { id: 'demo-aud',   level: 4, label: 'Demo audit run',           agent: 'scope',    baseStatus: 'blocked',  deps: ['att-list', 'schedule'], approvalKey: 'scope' },
  { id: 'day-of',     level: 5, label: 'Event day ready',          agent: 'mc',       baseStatus: 'blocked',  deps: ['email-app', 'cherry-live', 'demo-aud', 'j-packet', 'catering'] },
];

const COL_LABELS = ['Foundation', 'Launch prep', 'Logistics', 'Audience', 'Campaign', 'Ship ✦'];
const LEVELS = Array.from({ length: 6 }, (_, i) => PREREQ_NODES.filter(n => n.level === i));
const GLYPHS  = { mc: '◐', cherry: '🍒', scope: '👹', catering: '🍱', sponsor: '◆' };

// ── Status engine ─────────────────────────────────────────────────────────
function computeStatuses(localDone, externalApprovals) {
  const done = new Set();
  PREREQ_NODES.forEach(n => { if (n.baseStatus === 'done') done.add(n.id); });
  PREREQ_NODES.forEach(n => { if (n.approvalKey && externalApprovals[n.approvalKey]) done.add(n.id); });
  Object.entries(localDone).forEach(([k, v]) => { if (v) done.add(k); });

  const result = {};
  PREREQ_NODES.forEach(n => {
    if (done.has(n.id)) { result[n.id] = 'done'; return; }
    const depsOk = n.deps.every(d => done.has(d));
    if (!depsOk) { result[n.id] = 'blocked'; return; }
    result[n.id] = n.baseStatus === 'approval' ? 'approval'
                 : n.baseStatus === 'action'   ? 'action'
                 : 'ready';
  });
  return result;
}

// ── Component ─────────────────────────────────────────────────────────────
function PrereqCard({ emailApproved, scopeAcked }) {
  const [localDone, setLocalDone] = useState({});
  const nodeRefs   = useRef({});
  const containerRef = useRef(null);
  const svgRef     = useRef(null);
  const [paths, setPaths] = useState([]);

  const externalApprovals = useMemo(() => ({
    emails: emailApproved,
    scope:  scopeAcked,
  }), [emailApproved, scopeAcked]);

  const statuses = useMemo(() => computeStatuses(localDone, externalApprovals), [localDone, externalApprovals]);

  const doneCount   = Object.values(statuses).filter(s => s === 'done').length;
  const actionCount = Object.values(statuses).filter(s => s === 'action' || s === 'approval').length;
  const progress    = Math.round((doneCount / PREREQ_NODES.length) * 100);

  const markDone = (id) => setLocalDone(d => ({ ...d, [id]: true }));

  // Draw SVG edges after every render
  useEffect(() => {
    const container = containerRef.current;
    const svg = svgRef.current;
    if (!container || !svg) return;

    const cr = container.getBoundingClientRect();
    const newPaths = [];

    PREREQ_NODES.forEach(n => {
      n.deps.forEach(depId => {
        const fromEl = nodeRefs.current[depId];
        const toEl   = nodeRefs.current[n.id];
        if (!fromEl || !toEl) return;

        const fr = fromEl.getBoundingClientRect();
        const tr = toEl.getBoundingClientRect();

        const x1 = fr.right  - cr.left + container.scrollLeft;
        const y1 = fr.top    + fr.height / 2 - cr.top + container.scrollTop;
        const x2 = tr.left   - cr.left + container.scrollLeft;
        const y2 = tr.top    + tr.height / 2 - cr.top + container.scrollTop;
        const cx = (x1 + x2) / 2;

        newPaths.push({
          key:   `${depId}-${n.id}`,
          d:     `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`,
          fromDone: statuses[depId] === 'done',
          toStatus: statuses[n.id],
        });
      });
    });

    setPaths(newPaths);
    svg.setAttribute('width',  container.scrollWidth);
    svg.setAttribute('height', container.scrollHeight);
  });

  const STATUS_CHIP  = { done: 'chip-mint', action: 'chip-gold', approval: 'chip-cherry', blocked: 'chip-ink', ready: 'chip-iris' };
  const STATUS_LABEL = { done: 'Done ✓', action: 'Action needed', approval: 'Needs approval', blocked: 'Blocked', ready: 'Ready' };

  return (
    <ArtifactShell
      icon="⊛"
      agent="mc"
      title="Prerequisite tree"
      sub={`${doneCount} / ${PREREQ_NODES.length} complete · ${actionCount > 0 ? `${actionCount} need you now` : 'all clear'}`}
      wide
    >
      {/* Scrollable DAG viewport */}
      <div className="prereq-wrap" ref={containerRef}>
        <svg ref={svgRef} className="prereq-svg" aria-hidden="true">
          {paths.map(p => (
            <path
              key={p.key} d={p.d}
              className={[
                'prereq-edge',
                p.fromDone ? 'from-done' : '',
                `to-${p.toStatus}`,
              ].join(' ')}
            />
          ))}
        </svg>

        <div className="prereq-levels">
          {LEVELS.map((levelNodes, li) => (
            <div className="prereq-col" key={li}>
              <div className="prereq-col-label">{COL_LABELS[li]}</div>
              {levelNodes.map(n => {
                const st = statuses[n.id];
                return (
                  <div
                    key={n.id}
                    ref={el => { if (el) nodeRefs.current[n.id] = el; }}
                    className={`prereq-node st-${st} enter`}
                  >
                    <div className="prereq-node-head">
                      <span className="prereq-glyph" aria-hidden="true">{GLYPHS[n.agent]}</span>
                      <span className="prereq-label">{n.label}</span>
                    </div>
                    <div className="prereq-node-foot">
                      <span className={`chip ${STATUS_CHIP[st]}`}>{STATUS_LABEL[st]}</span>
                      {(st === 'action' || st === 'ready') && n.action && (
                        <div className="prereq-actions">
                          <a className="link-pill xs" href={n.action.h} target="_blank" rel="noopener noreferrer">{n.action.l} ↗</a>
                          <button className="prereq-btn" onClick={() => markDone(n.id)}>Mark done</button>
                        </div>
                      )}
                      {(st === 'action' || st === 'ready') && !n.action && (
                        <div className="prereq-actions">
                          <button className="prereq-btn" onClick={() => markDone(n.id)}>Mark done</button>
                        </div>
                      )}
                      {st === 'approval' && (
                        <div className="prereq-actions">
                          <button className="prereq-btn approve" onClick={() => markDone(n.id)}>Approve ✓</button>
                        </div>
                      )}
                      {st === 'blocked' && n.deps.length > 0 && (
                        <div className="prereq-blocking">
                          waiting on {n.deps.filter(d => statuses[d] !== 'done').join(', ')}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Footer: legend + progress */}
      <div className="prereq-footer">
        <div className="prereq-legend">
          {[['done','Completed'],['action','Action needed'],['approval','Needs approval'],['blocked','Blocked']].map(([s,l]) => (
            <span key={s} className="prereq-leg">
              <span className={`prereq-leg-dot st-${s}`} aria-hidden="true" />
              {l}
            </span>
          ))}
        </div>
        <div className="prereq-progress">
          <div className="prereq-prog-bar">
            <div className="prereq-prog-fill" style={{ width: `${progress}%` }} />
          </div>
          <span className="prereq-prog-label">{progress}% ready</span>
        </div>
      </div>
    </ArtifactShell>
  );
}

/* =========================================================================
   AGENTS — identity + avatar primitives
   ========================================================================= */
const AGENTS = {
  mc:       { id: 'mc',       name: 'MC Agent',       role: 'Orchestrator',           hue: 'ink',    glyph: '◐',
              apis: ['GPT-5.5', 'Convex'],            tag: 'Routes tasks · keeps run-of-show coherent' },
  cherry:   { id: 'cherry',   name: 'Cherry',         role: 'Live audience Q&A',      hue: 'cherry', glyph: '🍒',
              apis: ['GPT Realtime 2', 'ElevenLabs'], tag: 'Voice + chat · 1.4s avg latency' },
  scope:    { id: 'scope',    name: 'Scope Goblin',   role: 'Demo readiness',         hue: 'gold',   glyph: '👹',
              apis: ['Codex', 'Cursor SDK'],          tag: 'Reads repos · pings live URLs' },
  catering: { id: 'catering', name: 'Catering Bot',   role: 'Logistics + vendors',    hue: 'mint',   glyph: '🍱',
              apis: ['Exa', 'GPT-5.5'],               tag: 'Search-grounded vendor research' },
  sponsor:  { id: 'sponsor',  name: 'Sponsor Reco',   role: 'Track matching',         hue: 'iris',   glyph: '◆',
              apis: ['Exa', 'Smithery'],              tag: 'Routes teams to winnable tracks' },
};

function AgentChip({ id, status, compact, showApis }) {
  const a = AGENTS[id];
  const dot = {
    idle:    'bg-ink-300',
    working: 'bg-gold-700 animate-pulse',
    ready:   'bg-mint-700',
    waiting: 'bg-cherry-700 animate-pulse',
  }[status || 'idle'];
  return (
    <div className={`agent-chip hue-${a.hue} ${compact ? 'compact' : ''}`}>
      <span className="agent-glyph" aria-hidden>{a.glyph}</span>
      <span className="agent-meta">
        <span className="agent-name">{a.name}</span>
        {!compact && <span className="agent-role">{a.role}</span>}
      </span>
      {showApis && (
        <span className="agent-apis">
          {a.apis.map(api => <span className="api-pill" key={api}>{api}</span>)}
        </span>
      )}
      <span className={`agent-dot ${dot}`} />
    </div>
  );
}

function ApiPill({ name }) { return <span className="api-pill">{name}</span>; }

/* =========================================================================
   DEMO SCRIPT — the choreographed sequence the page plays
   Each event: { t (sec), type, ...payload }
   ========================================================================= */
const DEMO_PROMPT = "Plan a 300-person AI hackathon in Singapore next weekend with sponsor APIs and a Cherry-style audience Q&A.";

const SCRIPT = [
  // 0–2s: MC plans the workflow, parses brief
  { t: 0.1, type: 'agent-status', id: 'mc',       status: 'working' },
  { t: 0.2, type: 'stream', agent: 'mc',       text: 'Decomposing brief into 5 parallel agent jobs.', meta: 'GPT-5.5 · planner mode · 12 sub-tasks' },
  { t: 0.6, type: 'artifact', kind: 'orchestration' },
  { t: 1.0, type: 'stream', agent: 'mc',       text: 'Routing tasks to specialists. State pinned to Convex.' },
  { t: 1.6, type: 'artifact', kind: 'brief' },
  { t: 1.8, type: 'stream', agent: 'mc',       text: 'Locked event identity.',                       cite: ['brief'] },

  // 2–6s: schedule + sponsor + catering wake up in parallel
  { t: 2.0, type: 'agent-status', id: 'sponsor',  status: 'working' },
  { t: 2.1, type: 'agent-status', id: 'catering', status: 'working' },
  { t: 2.4, type: 'stream', agent: 'mc',       text: 'Drafting run-of-show — 24h template.' },
  { t: 3.0, type: 'artifact', kind: 'schedule' },
  { t: 3.4, type: 'artifact', kind: 'prep' },
  { t: 4.0, type: 'artifact', kind: 'prereq' },
  { t: 4.2, type: 'artifact', kind: 'participants' },
  { t: 3.6, type: 'stream', agent: 'sponsor',  text: 'Matching teams → sponsor tracks via Exa search…', meta: '5 tracks · 12 teams · grounded in sponsor docs', cite: ['openai.com/codex', 'elevenlabs.io', 'convex.dev'] },
  { t: 4.0, type: 'stream', agent: 'catering', text: 'Researching halal-friendly catering in SG…',   meta: 'Exa search · 8 vendors scanned · 3 shortlisted', cite: ['enjoyca.terung.sg', 'sgcatering.co', 'plusplus.sg'] },
  { t: 4.6, type: 'artifact', kind: 'sponsors' },
  { t: 5.4, type: 'artifact', kind: 'catering' },

  // 6–10s: Eventbrite + emails — first approval gate
  { t: 6.0, type: 'agent-status', id: 'mc', status: 'waiting' },
  { t: 6.2, type: 'stream', agent: 'mc',       text: 'Eventbrite copy + 3-email campaign drafted.', meta: 'GPT-5.5 long-form · GPT Image 2 hero · awaiting approval' },
  { t: 6.4, type: 'artifact', kind: 'eventbrite' },
  { t: 7.2, type: 'artifact', kind: 'emails' },

  // 10–14s: Cherry wakes up live
  { t: 8.0, type: 'agent-status', id: 'cherry', status: 'working' },
  { t: 8.2, type: 'stream', agent: 'cherry', text: 'Indexing schedule, sponsors, FAQs into voice + chat answers.', meta: 'GPT Realtime 2 + ElevenLabs Turbo · 1.4s avg latency' },
  { t: 9.2, type: 'artifact', kind: 'cherry' },
  { t: 9.6, type: 'agent-status', id: 'cherry', status: 'ready' },
  { t: 9.8, type: 'stream', agent: 'cherry', text: 'Cherry is live. Answering as the event in 1.4s.' },

  // 14–18s: Scope Goblin reviews team submissions
  { t: 10.6, type: 'agent-status', id: 'scope', status: 'working' },
  { t: 10.8, type: 'stream', agent: 'scope', text: 'Auditing demo readiness for 12 teams…',         meta: 'Codex via Cursor SDK · reading repos · pinging live URLs · checking sponsor API usage' },
  { t: 12.0, type: 'artifact', kind: 'scope' },
  { t: 12.4, type: 'stream', agent: 'scope', text: '2 teams flagged: scope creep on Everything App, missing live demo on Sponsor Compass.' },

  // 18–22s: settle — ready state
  { t: 13.4, type: 'agent-status', id: 'mc',       status: 'ready' },
  { t: 13.6, type: 'agent-status', id: 'sponsor',  status: 'ready' },
  { t: 13.8, type: 'agent-status', id: 'catering', status: 'ready' },
  { t: 14.0, type: 'agent-status', id: 'scope',    status: 'ready' },
  { t: 14.2, type: 'stream', agent: 'mc', text: 'Plan ready. 2 things need you: email campaign + scope warning.' },
  { t: 14.4, type: 'artifact', kind: 'ship' },
];

const TOTAL = SCRIPT[SCRIPT.length - 1].t + 1.5;
const ALL_ARTIFACTS = [
  'orchestration',
  'brief',
  'prep',
  'prereq',
  'participants',
  'schedule',
  'sponsors',
  'catering',
  'eventbrite',
  'emails',
  'cherry',
  'scope',
  'ship'
];
const MOCK_PLAN = buildClientFallbackPlan(parseEventIntake(DEMO_PROMPT));

function buildClientFallbackPlan(brief) {
  const event = brief ?? parseEventIntake(DEMO_PROMPT);
  const city = event.city ?? "the target city";
  const count = event.attendeeCount ?? 300;
  return {
    concept: `${event.name} is a ${event.eventType.toLowerCase()} for ${event.audience} in ${city}.`,
    positioning: `A prompt-driven operating plan for ${count} attendees covering registration, venue, agenda, communications, partners, catering, and day-of support.`,
    runOfShow: [
      "09:00 check-in opens and helpdesk goes live",
      "10:00 welcome, agenda, sponsor and safety briefing",
      "11:00 participant routing, team or session formation, and mentor availability",
      "13:00 lunch and logistics reset",
      "15:30 sponsor, judge, mentor, or partner office hours",
      "17:00 submission, feedback, or final-content deadline",
      "18:00 demos, presentations, judging, or closing program"
    ],
    venueRecommendation: `Shortlist central ${city} venues sized for ${count} attendees`,
    venueRequirements: [
      `Capacity for ${count} attendees plus staff and partners`,
      "Reliable Wi-Fi, power, AV, accessibility, and support contacts",
      "Clear check-in queue, catering path, loading access, and emergency plan"
    ],
    cateringRecommendation: `Request quotes from ${city} caterers with dietary labels and delivery windows`,
    cateringPlan: [
      `Plan meals and snacks for ${count} attendees plus staff buffer`,
      "Collect dietary restrictions and label allergens",
      "Assign delivery, setup, queue, cleanup, and vendor escalation owners"
    ],
    logisticsChecklist: [
      "Badges, signage, Wi-Fi cards, room labels, and check-in devices",
      "Power strips, AV adapters, microphones, volunteer kits, first-aid, and emergency contacts",
      "Attendee CSV import, partner notes, review packets, communication approvals, and day-of runbook"
    ],
    lumaCopy: `${event.name} brings ${event.audience} together in ${city} on ${event.dateTime}.`,
    emailTimeline: [
      "Confirmation: registration details, arrival time, and what to bring",
      "One-week reminder: agenda, venue, sponsor or partner context, and prep links",
      "One-day reminder: check-in, food, Wi-Fi, schedule, and support contact",
      "Morning-of: doors, helpdesk, key deadlines, and location notes"
    ],
    checklist: []
  };
}

function uniq(items) {
  return Array.from(new Set(items.filter(Boolean)));
}

function fallbackComms(brief) {
  const name = brief?.name ?? "Event Operating Plan";
  const city = brief?.city ?? "the target city";
  const eventType = brief?.eventType ?? "event";
  return [
    {
      id: "fallback-participants",
      audience: "participants",
      channel: "email",
      subject: `${name}: arrival, team formation, and submission details`,
      body: `Check in early in ${city}, bring what you need for the ${eventType.toLowerCase()}, and watch for schedule, food, and support updates.`,
      approvalStatus: "needs_approval"
    },
    {
      id: "fallback-judges",
      audience: "judges",
      channel: "email",
      subject: `${name}: judging packet and demo flow`,
      body: "Review packets include participant summaries, sponsor or partner context, links, risks, and suggested questions.",
      approvalStatus: "needs_approval"
    },
    {
      id: "fallback-sponsors",
      audience: "sponsors",
      channel: "email",
      subject: `${name}: sponsor office hours and track reminders`,
      body: "Participants will be routed to relevant sponsor or partner moments with post-event recap notes.",
      approvalStatus: "needs_approval"
    }
  ];
}

function localSearch(query, state) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const rows = [
    ...ALL_ARTIFACTS.map((id) => ({ type: "artifact", title: id.replaceAll("-", " "), detail: "Live artifact card" })),
    ...(state.participantList ?? []).map((p) => ({ type: "participant", title: p.name, detail: `${p.skills.join(", ")} · ${p.preferredApis.join(", ")}` })),
    ...teams.map((team) => ({ type: "team", title: team.name, detail: team.idea })),
    ...tracks.map((track) => ({ type: "sponsor", title: track.name, detail: `${track.sponsor} · ${track.criteria}` })),
    ...schedule.map((item) => ({ type: "schedule", title: item.title, detail: `${item.time} · ${item.owner} · ${item.reminder}` })),
    ...(state.approvals ?? []).map((approval) => ({ type: "approval", title: approval.title, detail: approval.status })),
    ...(state.communicationPack?.drafts ?? []).map((draft) => ({ type: "communication", title: draft.subject, detail: `${draft.audience} · ${draft.body}` })),
    ...(state.agentTrace ?? []).map((step) => ({ type: "trace", title: step.tool, detail: step.summary }))
  ];
  return rows.filter((row) => `${row.title} ${row.detail} ${row.type}`.toLowerCase().includes(q)).slice(0, 8);
}

function scriptStreamEvent(event, brief) {
  if (event.type !== "stream") return event;
  const current = brief ?? parseEventIntake(DEMO_PROMPT);
  const count = current.attendeeCount ?? 300;
  const city = current.city ?? "the target city";
  const textByTime = {
    0.2: `Decomposing ${current.name} into parallel operations jobs.`,
    1.0: "Routing planning, registration, communications, logistics, audience support, and review tasks to specialists.",
    1.8: `Locked ${current.eventType.toLowerCase()} identity for ${city}.`,
    2.4: `Drafting run-of-show for ${count} attendees.`,
    3.6: "Matching sponsor or partner opportunities against available participant/project data.",
    4.0: `Researching catering and logistics options for ${city}.`,
    6.2: "Event page copy and approval-gated communications drafted.",
    8.2: "Indexing schedule, logistics, sponsor notes, and FAQs into audience answers.",
    9.8: "Audience helpdesk is live against the current event state.",
    10.8: "Auditing submitted teams or projects for readiness.",
    12.4: "Readiness audit complete. Flagged items are shown for human review.",
    14.2: "Plan ready. Remaining approval gates are shown in the workspace."
  };
  const metaByTime = {
    0.2: "Planner mode · provider-aware workflow",
    2.4: `${count} attendees · ${current.dateTime}`,
    3.6: "Sponsor/partner routing · live research when configured",
    4.0: "Exa search when configured · deterministic fallback otherwise",
    6.2: "OpenAI when configured · approval-gated drafts",
    8.2: "Event-state Q&A · voice/chat ready when providers are configured",
    10.8: "Repo/link checks when project submissions are available"
  };
  return {
    ...event,
    text: textByTime[event.t] ?? event.text,
    meta: metaByTime[event.t] ?? event.meta,
    cite: event.cite?.map((cite) => cite.replace("openai.com/codex", "provider docs").replace("enjoyca.terung.sg", "vendor research"))
  };
}

/* =========================================================================
   App
   ========================================================================= */
export default function PlannerWorkspace() {
  const [tick, setTick] = useState(0);          // seconds since play start (or final value if finished)
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const [organizerPrompt, setOrganizerPrompt] = useState(DEMO_PROMPT);
  const [activePrompt, setActivePrompt] = useState(DEMO_PROMPT);
  const [prompt, setPrompt] = useState('');
  const [agentStatus, setAgentStatus] = useState({
    cherry: 'idle', scope: 'idle', catering: 'idle', sponsor: 'idle', mc: 'idle',
  });
  const [stream, setStream] = useState([]);     // [{id, agent, text, meta, cite}]
  const [artifacts, setArtifacts] = useState([]); // [kind]
  const [emailApproved, setEmailApproved] = useState(false);
  const [scopeAcked, setScopeAcked] = useState(false);
  const [eventBrief, setEventBrief] = useState(null);
  const [plan, setPlan] = useState(MOCK_PLAN);
  const [eventbriteDraft, setEventbriteDraft] = useState(null);
  const [agentTrace, setAgentTrace] = useState([]);
  const [providerStatuses, setProviderStatuses] = useState([]);
  const [communicationPack, setCommunicationPack] = useState(null);
  const [approvedDraftIds, setApprovedDraftIds] = useState([]);
  const [eventbriteEventId, setEventbriteEventId] = useState("");
  const [eventbriteCheck, setEventbriteCheck] = useState(null);
  const [participantList, setParticipantList] = useState(participants);
  const [csvInput, setCsvInput] = useState(attendeeCsv);
  const [globalQuery, setGlobalQuery] = useState("");
  const [researchResult, setResearchResult] = useState(null);
  const [researchMode, setResearchMode] = useState("idle");
  const [toast, setToast] = useState("");

  const startedAtRef = useRef(null);
  const rafRef = useRef(null);

  // playback
  useEffect(() => {
    if (!playing) return;
    startedAtRef.current = performance.now();
    const tickFn = () => {
      const elapsed = (performance.now() - startedAtRef.current) / 1000;
      setTick(elapsed);
      if (elapsed >= TOTAL) {
        setPlaying(false);
        setFinished(true);
        setTick(TOTAL);
        return;
      }
      rafRef.current = requestAnimationFrame(tickFn);
    };
    rafRef.current = requestAnimationFrame(tickFn);
    return () => cancelAnimationFrame(rafRef.current);
  }, [playing]);

  // typewriter for the prompt
  useEffect(() => {
    if (!playing && tick === 0) return;
    const cps = 38; // chars per second
    const target = Math.min(activePrompt.length, Math.floor(tick * cps));
    setPrompt(activePrompt.slice(0, target));
  }, [tick, playing, activePrompt]);

  // apply script events as time advances
  const lastAppliedRef = useRef(-1);
  useEffect(() => {
    let i = lastAppliedRef.current + 1;
    while (i < SCRIPT.length && SCRIPT[i].t <= tick) {
      const ev = SCRIPT[i];
      if (ev.type === 'agent-status') {
        setAgentStatus(s => ({ ...s, [ev.id]: ev.status }));
      } else if (ev.type === 'stream') {
        setStream(s => [...s, { id: i, ...scriptStreamEvent(ev, eventBrief) }]);
      } else if (ev.type === 'artifact') {
        setArtifacts(a => a.includes(ev.kind) ? a : [...a, ev.kind]);
      }
      i++;
    }
    lastAppliedRef.current = i - 1;
  }, [tick, eventBrief]);

  const start = () => {
    if (playing) return;
    const nextPrompt = organizerPrompt.trim() || DEMO_PROMPT;
    reset(false);
    setOrganizerPrompt(nextPrompt);
    setActivePrompt(nextPrompt);
    const nextBrief = parseEventIntake(nextPrompt);
    setEventBrief(nextBrief);
    setPlan(buildClientFallbackPlan(nextBrief));
    setPrompt(nextPrompt);
    setToast("Building live operating plan...");
    setPlaying(true);
    void runTechnicalWorkflows(nextBrief);
  };
  const reset = (clearStarted = true) => {
    cancelAnimationFrame(rafRef.current);
    lastAppliedRef.current = -1;
    setTick(0);
    setPlaying(false);
    setFinished(false);
    setPrompt('');
    setStream([]);
    setArtifacts([]);
    setEmailApproved(false);
    setScopeAcked(false);
    setEventBrief(null);
    setPlan(MOCK_PLAN);
    setEventbriteDraft(null);
    setAgentTrace([]);
    setProviderStatuses([]);
    setCommunicationPack(null);
    setApprovedDraftIds([]);
    setEventbriteEventId("");
    setEventbriteCheck(null);
    setParticipantList(participants);
    setCsvInput(attendeeCsv);
    setGlobalQuery("");
    setResearchResult(null);
    setResearchMode("idle");
    setToast("");
    setAgentStatus({ cherry: 'idle', scope: 'idle', catering: 'idle', sponsor: 'idle', mc: 'idle' });
  };

  async function runTechnicalWorkflows(brief) {
    try {
      const providersResponse = await fetch("/api/providers");
      const providersData = await providersResponse.json();
      if (providersData.ok) setProviderStatuses(providersData.providers);
    } catch {
      setProviderStatuses([]);
    }

    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: "event_plan", eventBrief: brief })
      });
      const data = await response.json();
      if (data.ok) {
        const result = data.result;
        setAgentTrace(result.trace ?? []);
        setPlan(result.plan ?? buildClientFallbackPlan(brief));
        setEventbriteDraft(result.eventbrite ?? null);
        setStream((current) => [
          ...current,
          ...((result.trace ?? []).map((step, index) => ({
            id: `agent-${index}`,
            agent: step.tool.includes("exa") ? "sponsor" : step.tool.includes("eventbrite") ? "mc" : "mc",
            text: step.summary,
            meta: `${step.tool} · ${step.status}`,
            cite: step.sources
          })))
        ]);
      }
    } catch (error) {
      setStream((current) => [
        ...current,
        { id: "agent-error", agent: "mc", text: `Agent workflow failed: ${error instanceof Error ? error.message : "Unknown error"}`, meta: "error" }
      ]);
    }

    try {
      const commsResponse = await fetch("/api/communications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventBrief: brief })
      });
      const commsData = await commsResponse.json();
      if (commsData.ok) setCommunicationPack(commsData.result);
    } catch {
      setCommunicationPack({ mode: "mock", model: "fallback", drafts: fallbackComms(brief), trace: [] });
    }
  }

  async function runEventbriteCheck() {
    try {
      const response = await fetch("/api/eventbrite/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId: eventbriteEventId })
      });
      const data = await response.json();
      if (data.ok) {
        setEventbriteCheck(data.result);
        setToast(`Eventbrite check: ${data.result.mode}`);
      }
    } catch {
      setEventbriteCheck({
        mode: "error",
        configured: false,
        attendeePreview: [],
        trace: [{ tool: "eventbrite.client", status: "error", summary: "Client could not reach /api/eventbrite/check." }]
      });
    }
  }

  async function runResearch(query = globalQuery) {
    const clean = query.trim();
    if (!clean) return;
    setGlobalQuery(clean);
    setResearchMode("running");
    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: clean, eventBrief })
      });
      const data = await response.json();
      if (data.ok) {
        setResearchResult(data.result);
        setResearchMode(data.result.mode);
        setToast(`Research complete: ${data.result.mode}`);
      } else {
        setResearchMode("error");
      }
    } catch {
      setResearchMode("error");
      setResearchResult({
        mode: "mock",
        query: clean,
        results: [
          {
            title: "Seeded research fallback",
            url: "https://docs.exa.ai",
            summary: "The research API is unavailable, so local event state and seeded sponsor/catering data remain active."
          }
        ],
        trace: [{ tool: "research.fetch", status: "error", summary: "Client could not reach /api/research." }]
      });
    }
  }

  function importAttendees() {
    const imported = parseAttendeeCsv(csvInput);
    setParticipantList((current) => {
      const existing = new Set(current.map((p) => p.email.toLowerCase()));
      return [...current, ...imported.filter((p) => !existing.has(p.email.toLowerCase()))];
    });
  }

  // counts derived
  const pendingCount = (!emailApproved ? 1 : 0) + (!scopeAcked && artifacts.includes('scope') ? 1 : 0);
  const phase = !playing && tick === 0 ? 'idle' : finished ? 'ready' : 'running';
  const searchResults = localSearch(globalQuery, {
    participantList,
    communicationPack,
    approvals: [
      { title: "Approve public Eventbrite copy", status: emailApproved ? "approved" : "needs_approval" },
      { title: "Acknowledge demo readiness flags", status: scopeAcked ? "approved" : "needs_approval" }
    ],
    agentTrace
  });

  return (
    <div className="page">
      <Topbar phase={phase} pending={pendingCount} onRun={start} onReset={reset} playing={playing} providerStatuses={providerStatuses} eventBrief={eventBrief} />

      <main className="shell">
        {/* HERO COMMAND ===================================================== */}
        <section className="hero">
          <div className="hero-inner">
            <div className="hero-eyebrow">
              <span className="dot dot-cherry" />
              <span>67labs · live operations console</span>
            </div>
            <h1 className="hero-title">
              One prompt. Five agents. <span className="title-cherry">Event, shipped.</span>
            </h1>
            <p className="hero-sub">
              Tell 67labs the event in plain English. The agents plan, draft, route sponsors, brief judges, and answer the audience — in parallel, in front of you.
            </p>

            <div className={`prompt-card ${phase}`}>
              <div className="prompt-row">
                <span className="prompt-prefix">▸</span>
                <div className="prompt-text">
                  {phase === "idle" ? (
                    <textarea
                      aria-label="Event planning prompt"
                      className="prompt-input"
                      value={organizerPrompt}
                      onChange={(event) => setOrganizerPrompt(event.target.value)}
                      placeholder="Plan a 300-person event in Singapore..."
                      rows={3}
                    />
                  ) : (
                    <>
                      {prompt || <span className="prompt-placeholder">{activePrompt}</span>}
                      {playing && prompt.length < activePrompt.length && <span className="caret" />}
                    </>
                  )}
                </div>
              </div>
              <div className="prompt-foot">
                <div className="agent-strip">
                  {Object.keys(AGENTS).map(id => (
                    <AgentChip key={id} id={id} status={agentStatus[id]} compact />
                  ))}
                </div>
                {phase === 'idle' ? (
                  <button className="btn btn-primary" onClick={start}>
                    <span className="btn-glyph">▶</span> Run plan
                  </button>
                ) : phase === 'running' ? (
                  <button className="btn btn-ghost" onClick={() => reset()}>Cancel</button>
                ) : (
                  <button className="btn btn-ghost" onClick={() => reset()}>Run again</button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* CONSOLE — single column ============================================ */}
        <section className={`console ${phase}`}>
          <section className="canvas-col">
            <div className="col-head">
              <h2>Live artifacts</h2>
              <span className="col-meta">{artifacts.length} produced · click any link to start working</span>
            </div>

            <div className="canvas">
              {artifacts.length === 0 && (
                <div className="canvas-empty">
                  <div className="canvas-empty-grid">
                    {['Workflow graph','Event brief','Prep timeline','Participants','Run-of-show','Eventbrite','Emails','Audience Q&A','Sponsors / partners','Catering','Readiness audit'].map(s => (
                      <div className="ghost-card" key={s}>{s}</div>
                    ))}
                  </div>
                  <p className="canvas-empty-msg">Cards land here as agents finish their work. Each card has live links so you can start working immediately.</p>
                </div>
              )}

              {artifacts.includes('orchestration') && <OrchestrationCard status={agentStatus} />}
              {globalQuery ? <SearchPanel query={globalQuery} localResults={searchResults} researchResult={researchResult} researchMode={researchMode} onResearch={() => runResearch()} /> : null}
              {artifacts.includes('brief')      && <BriefCard eventBrief={eventBrief} onChange={setEventBrief} />}
              {artifacts.includes('prep')       && <PrepTimelineCard eventBrief={eventBrief} plan={plan} communicationPack={communicationPack} />}
              {artifacts.includes('prereq')     && <PrereqCard emailApproved={emailApproved} scopeAcked={scopeAcked} />}
              {artifacts.includes('participants') && <ParticipantsCard participantList={participantList} csvInput={csvInput} onCsvInput={setCsvInput} onImport={importAttendees} />}
              {artifacts.includes('schedule')   && <ScheduleCard plan={plan} />}
              {artifacts.includes('sponsors')   && <SponsorCard eventBrief={eventBrief} onResearch={runResearch} />}
              {artifacts.includes('catering')   && <CateringCard eventBrief={eventBrief} plan={plan} researchResult={researchResult} onResearch={runResearch} />}
              {artifacts.includes('eventbrite') && <EventbriteCard eventBrief={eventBrief} plan={plan} eventbriteDraft={eventbriteDraft} eventbriteEventId={eventbriteEventId} onSetEventbriteEventId={setEventbriteEventId} eventbriteCheck={eventbriteCheck} onRunEventbriteCheck={runEventbriteCheck} />}
              {artifacts.includes('emails')     && <EmailsCard eventBrief={eventBrief} communicationPack={communicationPack} approvedDraftIds={approvedDraftIds} onApprove={(ids) => { setApprovedDraftIds(uniq([...approvedDraftIds, ...ids])); setEmailApproved(true); }} />}
              {artifacts.includes('cherry')     && <CherryCard eventBrief={eventBrief} plan={plan} />}
              {artifacts.includes('scope')      && <ScopeCard acked={scopeAcked} onAck={() => setScopeAcked(true)} />}
              {artifacts.includes('ship')       && <ShipCard pending={pendingCount} plan={plan} participantCount={participantList.length} />}
            </div>
          </section>
        </section>
      </main>

      {toast ? <div className="toast" role="status">{toast}</div> : null}
      <Dock phase={phase} status={agentStatus} pending={pendingCount} query={globalQuery} onQuery={setGlobalQuery} onSearch={() => runResearch()} />
    </div>
  );
}

/* =========================================================================
   Topbar + Dock
   ========================================================================= */
function Topbar({ phase, pending, onRun, onReset, playing, providerStatuses, eventBrief }) {
  const liveCount = providerStatuses.filter((provider) => provider.mode === "live").length;
  const tagBrief = eventBrief ?? parseEventIntake(DEMO_PROMPT);
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark">67</span>
        <span className="brand-stack">
          <span className="brand-name">67labs</span>
          <span className="brand-sub">Event OS</span>
        </span>
      </div>
      <div className="topbar-mid">
          <span className="event-tag">
            <span className="dot dot-cherry" />
            {tagBrief.name} · {tagBrief.city} · {tagBrief.dateTime}
          </span>
      </div>
      <div className="topbar-right">
        <span className={`phase-pill phase-${phase}`}>
          <span className="phase-dot" />
          {phase === 'idle' ? 'Ready to plan' : phase === 'running' ? 'Agents working' : 'Plan ready'}
        </span>
        <span className="phase-pill">
          <span className="phase-dot" />
          {providerStatuses.length ? `${liveCount}/${providerStatuses.length} live` : "Providers pending"}
        </span>
        {phase === 'idle' && <button className="btn btn-primary" onClick={onRun}>Run plan</button>}
        {phase !== 'idle' && <button className="btn btn-ghost" onClick={onReset}>Reset</button>}
      </div>
    </header>
  );
}

function Dock({ phase, status, pending, query, onQuery, onSearch }) {
  const summary = (() => {
    const working = Object.values(status).filter(s => s === 'working' || s === 'waiting').length;
    if (phase === 'idle') return 'All agents idle. Waiting for a brief.';
    if (working > 0) return `${working} agent${working === 1 ? '' : 's'} working in parallel`;
    return 'Agents on standby — plan is ready';
  })();
  return (
    <footer className="dock">
      <div className="dock-left">
        <span className="dock-label">Agents</span>
        <span className="dock-summary">{summary}</span>
      </div>
      <div className="dock-mid">
        {Object.keys(AGENTS).map(id => <AgentChip key={id} id={id} status={status[id]} compact />)}
      </div>
      <div className="dock-right">
        {pending > 0 ? (
          <span className="pending-pill">
            <span className="pending-dot" />
            {pending} need{pending === 1 ? 's' : ''} you
          </span>
        ) : phase === 'ready' ? (
          <span className="pending-pill ok">
            <span className="pending-dot ok" />
            All clear
          </span>
        ) : (
          <span className="pending-pill quiet">
            <span className="pending-dot quiet" />
            No approvals waiting
          </span>
        )}
        <form
          className="dock-search"
          onSubmit={(event) => {
            event.preventDefault();
            onSearch();
          }}
        >
          <input className="dock-input" placeholder="Search artifacts, teams, attendees, web…" value={query} onChange={(event) => onQuery(event.target.value)} />
          <button className="btn btn-secondary" type="submit">Search</button>
        </form>
      </div>
    </footer>
  );
}

/* =========================================================================
   Stream items
   ========================================================================= */
function StreamItem({ event }) {
  const a = AGENTS[event.agent];
  return (
    <div className={`stream-item enter hue-${a.hue}`}>
      <div className="stream-rail">
        <span className="stream-glyph" aria-hidden>{a.glyph}</span>
      </div>
      <div className="stream-body">
        <div className="stream-head">
          <span className="stream-agent">{a.name}</span>
          <span className="stream-role">{a.role}</span>
          <span className="stream-time">just now</span>
        </div>
        <div className="stream-text">{event.text}</div>
        {event.meta && <div className="stream-meta">{event.meta}</div>}
        {event.cite && (
          <div className="stream-cites">
            {event.cite.map(c => <span className="cite" key={c}>↳ {c}</span>)}
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================================================
   Artifact cards — materialize as agents finish
   ========================================================================= */
function ArtifactShell({ icon, agent, title, sub, status, children, accent, wide }) {
  return (
    <article className={`art enter ${wide ? 'art-wide' : ''} ${accent ? `accent-${accent}` : ''}`}>
      <header className="art-head">
        <span className="art-icon" aria-hidden>{icon}</span>
        <div className="art-titles">
          <h3>{title}</h3>
          {sub && <p>{sub}</p>}
        </div>
        <div className="art-meta">
          {agent && <AgentChip id={agent} status="ready" compact />}
          {status && <span className={`chip chip-${status.tone}`}>{status.label}</span>}
        </div>
      </header>
      <div className="art-body">{children}</div>
    </article>
  );
}

function SearchPanel({ query, localResults, researchResult, researchMode, onResearch }) {
  return (
    <ArtifactShell icon="⌕" agent="sponsor" title={`Search: ${query}`} sub="Local app state plus Exa-backed research when available" wide>
      <div className="search-grid">
        <div>
          <h4 className="mini-title">Local results</h4>
          <div className="result-list">
            {localResults.length ? localResults.map((result, index) => (
              <div className="result-row" key={`${result.type}-${result.title}-${index}`}>
                <span className="chip chip-ink">{result.type}</span>
                <strong>{result.title}</strong>
                <span>{result.detail}</span>
              </div>
            )) : <p className="canvas-empty-msg">No local matches yet.</p>}
          </div>
        </div>
        <div>
          <div className="mini-head">
            <h4 className="mini-title">Grounded research</h4>
            <button className="btn btn-secondary" onClick={onResearch} type="button">{researchMode === "running" ? "Searching..." : "Run web research"}</button>
          </div>
          <div className="result-list">
            {researchResult?.results?.length ? researchResult.results.map((result, index) => (
              <a className="result-row link-row" href={result.url} target="_blank" rel="noopener noreferrer" key={`${result.url}-${index}`}>
                <span className={`chip ${researchResult.mode === "live" ? "chip-mint" : "chip-gold"}`}>{researchResult.mode}</span>
                <strong>{result.title}</strong>
                <span>{result.summary}</span>
              </a>
            )) : <p className="canvas-empty-msg">Run research to search venues, sponsors, catering, docs, and event ops sources.</p>}
          </div>
        </div>
      </div>
    </ArtifactShell>
  );
}

function BriefCard({ eventBrief, onChange }) {
  const brief = eventBrief ?? parseEventIntake(DEMO_PROMPT);
  const update = (key, value) => onChange({ ...brief, [key]: key === "attendeeCount" ? Number(value) || 0 : value });
  return (
    <ArtifactShell icon="◐" agent="mc" title="Event brief" sub="Parsed from your prompt" status={{ tone: 'mint', label: 'Locked' }}>
      <div className="kv-grid">
        <EditableKV k="Name" v={brief.name} onChange={(value) => update("name", value)} />
        <EditableKV k="Type" v={brief.eventType} onChange={(value) => update("eventType", value)} />
        <EditableKV k="City" v={brief.city} onChange={(value) => update("city", value)} />
        <EditableKV k="Audience" v={brief.audience} onChange={(value) => update("audience", value)} />
        <EditableKV k="Date" v={brief.dateTime} onChange={(value) => update("dateTime", value)} />
        <EditableKV k="Budget" v={brief.budget} onChange={(value) => update("budget", value)} muted />
      </div>
      {brief.missing?.length ? <p className="missing-note">Missing: {brief.missing.join(", ")}. The agents can continue with placeholders.</p> : null}
    </ArtifactShell>
  );
}

function ScheduleCard({ plan }) {
  const items = (plan?.runOfShow?.length ? plan.runOfShow : schedule.map((item) => `${item.time} ${item.title}`)).map((item, index) => {
    const match = item.match(/^(\d{1,2}:\d{2})\s+(.+)$/);
    return { t: match?.[1] ?? schedule[index]?.time ?? `${9 + index}:00`, who: schedule[index]?.owner?.toUpperCase() ?? "MC", what: match?.[2] ?? item };
  });
  return (
    <ArtifactShell icon="▦" agent="mc" title="Run-of-show" sub={`${items.length} blocks · generated from the current brief`} wide>
      <div className="schedule">
        {items.map((s, i) => (
          <div className="sched-row enter" key={i} style={{ animationDelay: `${i*60}ms` }}>
            <span className="sched-time">{s.t}</span>
            <span className="sched-who">{s.who}</span>
            <span className="sched-what">{s.what}</span>
            <span className="sched-bar"><span className="sched-bar-fill" style={{ width: `${30 + (i*7)%55}%` }} /></span>
          </div>
        ))}
      </div>
    </ArtifactShell>
  );
}

function ParticipantsCard({ participantList, csvInput, onCsvInput, onImport }) {
  const [filter, setFilter] = useState("");
  const visible = participantList.filter((participant) =>
    `${participant.name} ${participant.email} ${participant.skills.join(" ")} ${participant.preferredApis.join(" ")}`
      .toLowerCase()
      .includes(filter.toLowerCase())
  );
  return (
    <ArtifactShell icon="☷" agent="mc" title="Participants" sub={`${participantList.length} attendees · searchable CSV import`} wide>
      <div className="participants-grid">
        <div>
          <textarea className="raw-csv" value={csvInput} onChange={(event) => onCsvInput(event.target.value)} />
          <div className="approve-row">
            <button className="btn btn-primary" onClick={onImport} type="button">Import attendees</button>
            <span className="canvas-empty-msg">Duplicates are skipped by email.</span>
          </div>
        </div>
        <div>
          <input className="search-input" placeholder="Search attendees, skills, APIs..." value={filter} onChange={(event) => setFilter(event.target.value)} />
          <div className="participant-list">
            {visible.slice(0, 8).map((participant) => (
              <div className="participant-row" key={participant.id}>
                <strong>{participant.name}</strong>
                <span>{participant.skills.join(", ") || "Missing skills"}</span>
                <span className={participant.lookingForTeam ? "chip chip-gold" : "chip chip-mint"}>{participant.lookingForTeam ? "Looking" : "Placed"}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ArtifactShell>
  );
}

function SponsorCard({ eventBrief, onResearch }) {
  const seededFallback = !eventBrief?.sourcePrompt?.toLowerCase().includes("hackathon");
  const sourceTeams = seededFallback
    ? [{
        id: "prompt-project",
        name: eventBrief?.name ?? "Current event",
        idea: eventBrief?.sourcePrompt ?? "Organizer prompt",
        selectedTracks: eventBrief?.sponsors ?? []
      }]
    : teams.slice(0, 5);
  const sponsorRows = sourceTeams.flatMap((team) =>
    recommendTracks(team.idea, team.selectedTracks).slice(0, 2).map((rec) => ({
      name: rec.sponsor,
      prize: tracks.find((track) => track.id === rec.trackId)?.prize ?? "Sponsor prize",
      fit: rec.fit / 100,
      team: team.name,
      track: rec.trackName,
      docs: "https://docs.exa.ai",
      signup: "https://dashboard.exa.ai"
    }))
  );
  return (
    <ArtifactShell icon="◆" agent="sponsor" title="Sponsor / partner matching" sub={seededFallback ? "Current brief routed against configured sponsor tracks" : "Imported/seeded teams routed to tracks they can win"} wide>
      <div className="approve-row">
        <button className="btn btn-secondary" onClick={() => onResearch(`${eventBrief?.city ?? ""} ${eventBrief?.eventType ?? "event"} sponsors partners ${eventBrief?.sponsors?.join(" ") ?? ""}`)} type="button">Research sponsor docs</button>
        {seededFallback ? <span className="chip chip-gold">brief-derived</span> : <span className="chip chip-gold">seed data fallback</span>}
      </div>
      <div className="sponsors">
        <div className="sponsor-head">
          <span>Sponsor</span><span>Prize-winning track</span><span>Best-fit team</span><span>Fit / prize</span>
        </div>
        {sponsorRows.map((s, i) => (
          <div className="sponsor-row enter" key={`${s.name}-${s.team}`} style={{ animationDelay: `${i*70}ms` }}>
            <a className="sponsor-name" href={s.docs} target="_blank" rel="noopener noreferrer">{s.name} <span className="ext">↗</span></a>
            <span className="sponsor-track">{s.track}</span>
            <span className="sponsor-team">{s.team}</span>
            <span className="sponsor-fit">
              <span className="fit-bar"><span className="fit-fill" style={{ width: `${s.fit*100}%` }} /></span>
              <span className="fit-num">{Math.round(s.fit*100)}</span>
              <span className="sponsor-prize">{s.prize}</span>
              <span className="sponsor-actions">
                <a className="link-pill xs" href={s.docs} target="_blank" rel="noopener noreferrer">Docs ↗</a>
                <a className="link-pill xs" href={s.signup} target="_blank" rel="noopener noreferrer">Get keys ↗</a>
              </span>
            </span>
          </div>
        ))}
      </div>
      <div className="art-foot">
        <span className="foot-label">Sponsor portal:</span>
        <a className="link-pill" href="https://aie-hackathon-slides.vercel.app/slides/1" target="_blank" rel="noopener noreferrer">All tracks + prizes ↗</a>
        <a className="link-pill" href="https://lu.ma" target="_blank" rel="noopener noreferrer">Sponsor lounge slot ↗</a>
        <a className="link-pill" href="https://docs.google.com/forms" target="_blank" rel="noopener noreferrer">Office hours signup ↗</a>
      </div>
    </ArtifactShell>
  );
}

function CateringCard({ eventBrief, plan, researchResult, onResearch }) {
  const city = eventBrief?.city ?? "the target city";
  const count = eventBrief?.attendeeCount ?? 300;
  const selectedVendor = plan?.cateringRecommendation ?? cateringPlans[0].vendor;
  const planVendor = {
    v: selectedVendor,
    meta: `${count} pax · dietary labels · quote required`,
    href: "https://www.google.com/search?q=" + encodeURIComponent(`${city} catering ${count} pax event`),
    phone: "",
    pick: true,
    links: [
      { label: "Search vendors", href: "https://www.google.com/search?q=" + encodeURIComponent(`${city} catering ${count} pax event`) },
      { label: "Email quote thread", href: `mailto:ops@67labs.dev?subject=${encodeURIComponent(`${selectedVendor} quote for ${eventBrief?.name ?? "event"}`)}` },
      { label: "Vendor sheet", href: "https://docs.google.com/spreadsheets" }
    ]
  };
  const seededVendors = cateringPlans.map((vendor) => ({
    v: vendor.vendor,
    meta: `seed fallback · ${vendor.dietary.slice(0, 3).join(" + ")} · SGD ${Math.round(vendor.cost / 300)}/pax`,
    href: "https://www.eventspace.sg",
    phone: vendor.id === "catering-bento" ? "+65 6543 1212" : "",
    pick: false,
    links: [
      { label: "Open vendor sheet", href: "https://docs.google.com/spreadsheets" },
      { label: "Email quote thread", href: `mailto:ops@67labs.dev?subject=${encodeURIComponent(`${vendor.vendor} quote for ${eventBrief?.name ?? "event"}`)}` },
      { label: "Confirm booking", href: "https://www.eventspace.sg" }
    ]
  }));
  const vendors = [
    planVendor,
    ...seededVendors
  ];
  const researchHits = researchResult?.results?.slice(0, 2) ?? [];
  return (
    <ArtifactShell icon="◍" agent="catering" title="Catering shortlist" sub={`${count} pax · ${city} · Exa-backed when configured`}>
      <div className="approve-row">
        <button className="btn btn-secondary" onClick={() => onResearch(`${city} catering ${count} pax ${eventBrief?.eventType ?? "event"} dietary coffee lunch`)} type="button">Research catering vendors</button>
        <span className="canvas-empty-msg">{plan?.cateringPlan?.[0] ?? "Lunch, snacks, water, coffee, and demo-time food are in scope."}</span>
      </div>
      <div className="vendor-grid">
        {vendors.map((x, i) => (
          <div className={`vendor enter ${x.pick ? 'pick' : ''}`} key={x.v} style={{ animationDelay: `${i*80}ms` }}>
            <div className="vendor-head">
              <a className="vendor-name" href={x.href} target="_blank" rel="noopener noreferrer">{x.v} <span className="ext">↗</span></a>
              {x.pick && <span className="chip chip-mint">Recommended</span>}
            </div>
            <div className="vendor-meta">{x.meta}</div>
            {x.phone && <div className="vendor-meta mono">{x.phone}</div>}
            <div className="vendor-links">
              {x.links.map(l => <a key={l.label} className="link-pill" href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a>)}
            </div>
          </div>
        ))}
      </div>
      {researchHits.length ? (
        <div className="research-strip">
          {researchHits.map((hit) => (
            <a className="link-pill" href={hit.url} target="_blank" rel="noopener noreferrer" key={hit.url}>{hit.title} ↗</a>
          ))}
        </div>
      ) : null}
      <div className="art-foot">
        <span className="foot-label">Other logistics:</span>
        <a className="link-pill" href="https://www.eventspace.sg" target="_blank" rel="noopener noreferrer">Venue · Eventspace SG ↗</a>
        <a className="link-pill" href="https://www.starhub.com/business/business-broadband.html" target="_blank" rel="noopener noreferrer">Wi-Fi · StarHub event ↗</a>
        <a className="link-pill" href="https://www.lalamove.com/en-sg/" target="_blank" rel="noopener noreferrer">Logistics · Lalamove ↗</a>
        <a className="link-pill" href="https://docs.google.com/spreadsheets" target="_blank" rel="noopener noreferrer">Vendor sheet ↗</a>
      </div>
    </ArtifactShell>
  );
}

function EventbriteCard({ eventBrief, plan, eventbriteDraft, eventbriteEventId, onSetEventbriteEventId, eventbriteCheck, onRunEventbriteCheck }) {
  const brief = eventBrief ?? parseEventIntake(DEMO_PROMPT);
  const draft = eventbriteDraft ?? {
    title: brief.name,
    summary: `${brief.name} is a free builder event in ${brief.city} for ${brief.attendeeCount} participants.`,
    description: plan?.lumaCopy ?? `${brief.name} brings ${brief.audience} together in ${brief.city}.`,
    ticketType: "Free RSVP",
    capacity: brief.attendeeCount,
    publishMode: "manual_review"
  };
  const checkTone = eventbriteCheck?.mode === "live" ? "mint" : eventbriteCheck?.mode === "error" ? "cherry" : "gold";
  return (
    <ArtifactShell
      icon="▤"
      agent="mc"
      title="Eventbrite copy"
      sub={draft.publishMode === "api_ready" ? "API credential detected · publish still approval-gated" : "Manual publish workflow · awaiting approval"}
      status={{ tone: draft.publishMode === "api_ready" ? 'mint' : 'gold', label: draft.publishMode === "api_ready" ? 'API ready' : 'Draft' }}
    >
      <div className="eb-preview">
        <div className="eb-hero">
          <div className="eb-hero-bg" />
          <div className="eb-hero-text">
            <span className="eb-tag">{brief.dateTime} · {brief.city} · {brief.eventType}</span>
            <h4>{draft.title}</h4>
            <p>{draft.summary}</p>
          </div>
        </div>
        <div className="eb-meta">
          <span>📍 {plan?.venueRecommendation ?? `Venue TBD (${brief.city})`}</span>
          <span>👥 {draft.capacity} capacity</span>
          <span>🎟 {draft.ticketType}</span>
        </div>
      </div>
      <div className="eb-copy-block">
        <p>{draft.description}</p>
      </div>
      <div className="api-check">
        <input
          className="search-input"
          placeholder="Optional Eventbrite event ID"
          value={eventbriteEventId}
          onChange={(event) => onSetEventbriteEventId(event.target.value)}
        />
        <button className="btn btn-secondary" type="button" onClick={onRunEventbriteCheck}>Check Eventbrite API</button>
        {eventbriteCheck ? <span className={`chip chip-${checkTone}`}>{eventbriteCheck.mode}</span> : null}
      </div>
      {eventbriteCheck ? (
        <div className="result-list compact-list">
          {eventbriteCheck.user ? (
            <div className="result-row">
              <span className="chip chip-ink">user</span>
              <strong>{eventbriteCheck.user.name ?? eventbriteCheck.user.email ?? "Eventbrite user"}</strong>
              <span>{eventbriteCheck.configured ? "Credential validated" : "Credential missing"}</span>
            </div>
          ) : null}
          {eventbriteCheck.attendeePreview?.map((attendee) => (
            <div className="result-row" key={`${attendee.email}-${attendee.status}`}>
              <span className="chip chip-mint">{attendee.status}</span>
              <strong>{attendee.name}</strong>
              <span>{attendee.email}</span>
            </div>
          ))}
          {eventbriteCheck.trace?.map((step) => (
            <div className="result-row" key={`${step.tool}-${step.summary}`}>
              <span className={`chip chip-${step.status === "live" ? "mint" : step.status === "error" ? "cherry" : "gold"}`}>{step.status}</span>
              <strong>{step.tool}</strong>
              <span>{step.summary}</span>
            </div>
          ))}
        </div>
      ) : null}
      <div className="art-foot">
        <a className="link-pill primary" href="https://eventbrite.com/manage/events" target="_blank" rel="noopener noreferrer">Open in Eventbrite ↗</a>
        <a className="link-pill" href="https://lu.ma/create" target="_blank" rel="noopener noreferrer">Mirror to Luma ↗</a>
        <a className="link-pill" href="https://forms.gle/new" target="_blank" rel="noopener noreferrer">Application form ↗</a>
        <a className="link-pill" href="https://discord.gg/" target="_blank" rel="noopener noreferrer">Discord invite ↗</a>
      </div>
    </ArtifactShell>
  );
}

function EmailsCard({ eventBrief, communicationPack, approvedDraftIds, onApprove }) {
  const drafts = communicationPack?.drafts?.length ? communicationPack.drafts : fallbackComms(eventBrief ?? parseEventIntake(DEMO_PROMPT));
  const approved = drafts.every((draft) => approvedDraftIds.includes(draft.id));
  return (
    <ArtifactShell
      icon="✉"
      agent="mc"
      title="Email campaign"
      sub={`${drafts.length} messages · ${communicationPack?.mode ?? "mock"} generation`}
      status={approved ? { tone: 'mint', label: 'Approved · scheduled' } : { tone: 'gold', label: 'Awaiting approval' }}
      accent={!approved ? 'pending' : null}
    >
      <ul className="emails">
        {drafts.map((draft, index) => {
          const isApproved = approvedDraftIds.includes(draft.id);
          return (
            <li key={draft.id}>
              <span className="email-when">{["T-7d", "T-1d", "T+0", "T+1d"][index] ?? `T+${index}`}</span>
              <span className="email-subj">
                <strong>{draft.subject}</strong>
                <span>{draft.audience} · {draft.body}</span>
              </span>
              <button className="link-pill xs" type="button" onClick={() => onApprove([draft.id])}>{isApproved ? "Approved" : "Approve"}</button>
            </li>
          );
        })}
      </ul>
      <div className="approve-row">
        {approved ? (
          <div className="approve-ack">
            <span className="ack-glyph">✓</span> Sending starts from the approved timeline. Audience replies stay routed through the event helpdesk.
          </div>
        ) : (
          <>
            <button className="btn btn-primary" onClick={() => onApprove(drafts.map((draft) => draft.id))}>Approve all {drafts.length}</button>
            <button className="btn btn-ghost" onClick={() => onApprove([drafts[0].id])}>Approve first</button>
            <button className="btn btn-ghost" type="button">Reject</button>
          </>
        )}
      </div>
    </ArtifactShell>
  );
}

function buildCherryConvo(eventBrief, plan) {
  return [
    { q: "Where is the event?", a: answerCherry("Where is the event?", eventBrief, plan) },
    { q: "When does the program start?", a: answerCherry("When does the program start?", eventBrief, plan) },
    { q: "What about food?", a: answerCherry("What about food?", eventBrief, plan) }
  ];
}

function CherryCard({ eventBrief, plan }) {
  const [messages, setMessages] = useState(() => buildCherryConvo(eventBrief, plan));
  const [question, setQuestion] = useState("Where do I submit?");
  useEffect(() => {
    setMessages(buildCherryConvo(eventBrief, plan));
  }, [eventBrief, plan]);
  const ask = (nextQuestion = question) => {
    const clean = nextQuestion.trim();
    if (!clean) return;
    setMessages((current) => [...current, { q: clean, a: answerCherry(clean, eventBrief, plan) }]);
    setQuestion("");
  };
  return (
    <ArtifactShell icon="🍒" agent="cherry" title="Audience Q&A — live" sub="Answers from the current event state; voice providers activate when configured" status={{ tone: 'mint', label: 'Live' }} wide>
      <div className="cherry-thread">
        {messages.map((m, i) => (
          <React.Fragment key={i}>
            <div className="cherry-msg q enter">
              <span className="msg-who">attendee</span>
              <span className="msg-bub">{m.q}</span>
            </div>
            <div className="cherry-msg a enter">
              <span className="msg-who">cherry</span>
              <span className="msg-bub">{m.a}</span>
            </div>
          </React.Fragment>
        ))}
      </div>
      <form
        className="cherry-ask"
        onSubmit={(event) => {
          event.preventDefault();
          ask();
        }}
      >
        <input className="search-input" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask Cherry a participant question..." />
        <button className="btn btn-primary" type="submit">Ask Cherry</button>
      </form>
      <div className="research-strip">
        {["Where is the event?", "What about food?", "When does the program start?"].map((suggestion) => (
          <button className="link-pill" type="button" key={suggestion} onClick={() => ask(suggestion)}>{suggestion}</button>
        ))}
      </div>
    </ArtifactShell>
  );
}

function ScopeCard({ acked, onAck }) {
  const auditRows = teams.slice(0, 3).map((team) => {
    const readiness = scoreReadiness(team, "Scope Goblin");
    const packet = generateJudgePacket(team);
    const tone = readiness.score >= 80 ? "mint" : readiness.score >= 60 ? "gold" : "cherry";
    const risk = riskSignals.find((signal) => signal.teamId === team.id);
    return { team, readiness, packet, tone, risk };
  });
  const flags = auditRows.filter((row) => row.tone !== "mint").length;
  return (
    <ArtifactShell
      icon="👹"
      agent="scope"
      title="Demo readiness audit"
      sub={`${teams.length} teams scanned · ${submissions.length} submissions indexed`}
      status={acked ? { tone: 'mint', label: 'Reviewed' } : { tone: flags ? 'cherry' : 'mint', label: `${flags} flags` }}
      accent={!acked ? 'pending' : null}
      wide
    >
      <div className="teams">
        {auditRows.map(({ team, readiness, packet, tone, risk }, i) => (
          <div className={`team-row enter accent-${tone}`} key={team.name} style={{ animationDelay: `${i*80}ms` }}>
            <div className="team-score">
              <span className="team-num">{readiness.score}</span>
              <span className="team-num-label">demoability</span>
            </div>
            <div className="team-body">
              <div className="team-name">{team.name}</div>
              <div className="team-note">{risk?.detail ?? readiness.warning}</div>
              <div className="team-note muted">{packet.questions[0]} · {readiness.nextAction}</div>
            </div>
            <div className="team-action">
              <span className={`chip chip-${tone}`}>
                {tone === 'mint' ? 'Ship it' : tone === 'gold' ? 'Watch' : 'Intervene'}
              </span>
            </div>
          </div>
        ))}
      </div>
      {!acked && (
        <div className="approve-row">
          <button className="btn btn-primary" onClick={onAck}>Acknowledge & message flagged teams</button>
          <button className="btn btn-ghost">Snooze 1h</button>
        </div>
      )}
    </ArtifactShell>
  );
}

function ShipCard({ pending, plan, participantCount }) {
  const sections = [
    plan?.concept,
    plan?.positioning,
    plan?.venueRequirements,
    plan?.cateringPlan,
    plan?.logisticsChecklist,
    plan?.lumaCopy,
    plan?.emailTimeline
  ].filter(Boolean).length;
  const scheduleBlocks = plan?.runOfShow?.length ?? schedule.length;
  return (
    <article className="art ship enter">
      <div className="ship-head">
        <span className="ship-glyph">✦</span>
        <div>
          <h3>Plan ready to ship</h3>
          <p>{pending > 0 ? `${pending} thing${pending===1?'':'s'} still need you. The rest is ready for provider-backed execution or documented fallback.` : 'All clear — event page, communications, audience helpdesk, and review workflow are armed.'}</p>
        </div>
      </div>
      <div className="ship-grid">
        <ShipStat n={String(sections)}   l="plan sections" />
        <ShipStat n={String(scheduleBlocks)}  l="schedule blocks" />
        <ShipStat n={String(participantCount)} l="attendees segmented" />
        <ShipStat n={String(tracks.length)}   l="sponsor tracks live" />
        <ShipStat n="3"   l="emails drafted" />
        <ShipStat n={String(teams.length)}  l="teams audited" />
      </div>
      <div className="ship-actions">
        <a className="btn btn-primary big" href="https://eventbrite.com/manage/events" target="_blank" rel="noopener noreferrer">Publish to Eventbrite ↗</a>
        <a className="btn btn-secondary big" href="https://cherry.67labs.dev" target="_blank" rel="noopener noreferrer">Open audience helpdesk ↗</a>
        <a className="btn btn-ghost" href="https://docs.google.com/document" target="_blank" rel="noopener noreferrer">Export plan ↗</a>
      </div>
    </article>
  );
}

function ShipStat({ n, l }) { return <div className="ship-stat"><span className="ship-num">{n}</span><span className="ship-lab">{l}</span></div>; }
function KV({ k, v, muted }) { return <div className={`kv ${muted ? 'muted' : ''}`}><span className="kv-k">{k}</span><span className="kv-v">{v}</span></div>; }
function EditableKV({ k, v, muted, onChange }) {
  return (
    <label className={`kv editable-kv ${muted ? 'muted' : ''}`}>
      <span className="kv-k">{k}</span>
      <input className="kv-input" value={v ?? ""} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

/* =========================================================================
   Orchestration — multi-agent workflow graph
   ========================================================================= */
function OrchestrationCard({ status }) {
  // Graph: MC at top, four specialists below, edges fade in by status.
  const specialists = ['cherry', 'scope', 'catering', 'sponsor'];
  const isLive = (id) => status[id] === 'working' || status[id] === 'ready' || status[id] === 'waiting';
  return (
    <ArtifactShell icon="⊹" agent="mc" title="Multi-agent workflow" sub="MC plans · specialists execute in parallel · state pinned to Convex" wide>
      <div className="orch">
        <svg className="orch-svg" viewBox="0 0 760 280" preserveAspectRatio="xMidYMid meet" aria-hidden>
          {/* edges from MC (380,46) to specialists at y=210 */}
          {specialists.map((id, i) => {
            const x = 100 + i * 180 + 40;
            const live = isLive(id);
            return (
              <g key={id} className={`edge ${live ? 'live' : ''} edge-${AGENTS[id].hue}`}>
                <path d={`M 380 64 C 380 130, ${x} 130, ${x} 192`} fill="none" />
                <circle className="edge-dot" r="3" cx={x} cy="192" />
              </g>
            );
          })}
        </svg>

        <div className="orch-mc">
          <AgentChip id="mc" status={status.mc} showApis />
          <span className="orch-mc-tag">Reads brief → emits 12 sub-tasks → routes by capability</span>
        </div>

        <div className="orch-row">
          {specialists.map(id => (
            <div key={id} className={`orch-node ${isLive(id) ? 'live' : ''}`}>
              <AgentChip id={id} status={status[id]} showApis />
              <p className="orch-tag">{AGENTS[id].tag}</p>
            </div>
          ))}
        </div>

        <div className="orch-legend">
          <span className="legend-item"><span className="legend-swatch ink" />Plan / route</span>
          <span className="legend-item"><span className="legend-swatch live" />Active edge</span>
          <span className="legend-item"><span className="legend-swatch idle" />Awaiting upstream</span>
          <span className="legend-spacer" />
          <span className="legend-item mono">state · Convex</span>
          <span className="legend-item mono">tools · Smithery</span>
        </div>
      </div>
    </ArtifactShell>
  );
}

/* =========================================================================
   Prep timeline — multi-week logistical preparation
   ========================================================================= */
function buildPrepItems(eventBrief, plan, communicationPack) {
  const brief = eventBrief ?? parseEventIntake(DEMO_PROMPT);
  const drafts = communicationPack?.drafts ?? fallbackComms(brief);
  const firstDraft = drafts[0];
  return [
    { when: 'T-14d', owner: 'mc', title: 'Registration page ready for review', meta: `${brief.name} · ${brief.city} · ${brief.dateTime}`,
      actions: [{l:'Open Eventbrite',h:'https://eventbrite.com/manage/events'},{l:'Mirror to Luma',h:'https://lu.ma/create'}] },
    { when: 'T-10d', owner: 'sponsor', title: 'Sponsors and partner moments mapped', meta: `${brief.sponsors?.slice(0, 4).join(' · ') || 'Partner list pending'} · live research when configured`,
      actions: [{l:'Research sponsors',h:'https://docs.exa.ai'},{l:'Partner sheet',h:'https://docs.google.com/spreadsheets'}] },
    { when: 'T-7d', owner: 'mc', title: firstDraft?.subject ?? 'Audience communication drafted', meta: `${drafts.length} approval-gated drafts · ${communicationPack?.mode ?? 'fallback'} mode` },
    { when: 'T-7d', owner: 'catering', title: 'Catering shortlist prepared', meta: plan?.cateringRecommendation ?? `Quotes needed in ${brief.city}`,
      actions: [{l:'Vendor search',h:'https://www.google.com/search?q=' + encodeURIComponent(`${brief.city} event catering`)},{l:'Vendor sheet',h:'https://docs.google.com/spreadsheets'}] },
    { when: 'T-3d', owner: 'mc', title: 'Reviewer packet and runbook prepared', meta: plan?.logisticsChecklist?.[0] ?? 'Review questions, links, owners, and risks attached',
      actions: [{l:'Review sheet',h:'https://docs.google.com/spreadsheets'},{l:'Runbook',h:'https://docs.google.com/document'}] },
    { when: 'T-1d', owner: 'mc', title: 'Final reminder and support notes queued', meta: plan?.emailTimeline?.[2] ?? 'Check-in, food, Wi-Fi, schedule, and helpdesk notes' },
    { when: 'T+0', owner: 'cherry', title: 'Audience helpdesk goes live', meta: 'Answers from current event state; voice/chat providers activate when configured',
      actions: [{l:'Helpdesk URL',h:'https://cherry.67labs.dev'},{l:'Print QR pack',h:'https://www.qrcode-monkey.com'}] },
    { when: 'T+0', owner: 'scope', title: 'Readiness audit before final program block', meta: 'Project links, owner coverage, scope warnings, and fallback evidence',
      actions: [{l:'Submission table',h:'https://docs.google.com/spreadsheets'},{l:'Run audit',h:'https://github.com'}] },
    { when: 'T+1d', owner: 'sponsor', title: 'Partner recap and follow-up', meta: 'Evidence, attendance, credits, intros, and thank-you communications',
      actions: [{l:'Recap ledger',h:'https://docs.google.com/spreadsheets'},{l:'Thank-you email',h:'https://resend.com/emails'}] },
  ];
}

function PrepTimelineCard({ eventBrief, plan, communicationPack }) {
  const items = buildPrepItems(eventBrief, plan, communicationPack);
  return (
    <ArtifactShell icon="◷" agent="mc" title="Event prep timeline" sub="14 days of logistics · who runs what · which API powers it" wide>
      <div className="prep">
        <div className="prep-axis" aria-hidden />
        {items.map((p, i) => {
          const a = AGENTS[p.owner];
          return (
            <div className={`prep-row enter hue-${a.hue}`} key={i} style={{ animationDelay: `${i*40}ms` }}>
              <span className="prep-when">{p.when}</span>
              <span className="prep-marker"><span className="prep-dot" /></span>
              <div className="prep-body">
                <div className="prep-head">
                  <span className="prep-glyph" aria-hidden>{a.glyph}</span>
                  <span className="prep-title">{p.title}</span>
                  <span className="prep-owner">{a.name}</span>
                </div>
                <div className="prep-meta">{p.meta}</div>
                {p.actions && (<div className="prep-actions">{p.actions.map(a => <a key={a.l} className="link-pill xs" href={a.h} target="_blank" rel="noopener noreferrer">{a.l} ↗</a>)}</div>)}
              </div>
            </div>
          );
        })}
      </div>
    </ArtifactShell>
  );
}
