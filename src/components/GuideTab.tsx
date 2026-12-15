import { useState } from "react";
import { Icon, type IconName } from "./ui";

interface GuideSection {
  id: string;
  icon: IconName;
  title: string;
  intro: string;
  points: { q: string; a: string }[];
}

const SECTIONS: GuideSection[] = [
  {
    id: "start",
    icon: "layout",
    title: "Getting started",
    intro:
      "Shiftline is organized around cost centers. Every cost center is its own fully separate workspace with its own team, schedule, holidays, and history. Switch between cost centers any time using the department selector at the top of the sidebar.",
    points: [
      {
        q: "Who can make changes?",
        a: "Owners and admins can edit everything. View-only members can browse the schedule and use the AI Assistant, but cannot change shifts, the roster, or publish.",
      },
      {
        q: "Where do I start with a new cost center?",
        a: "Go to the Team tab, import your roster (or add members by hand), create assignment groups, and apply the standard holidays. Then build coverage in the Staffing Matrix.",
      },
    ],
  },
  {
    id: "team",
    icon: "team",
    title: "Team tab",
    intro:
      "The Team tab is your roster and the foundation for everything else — the matrix, the schedule, and especially the AI Assistant all read from it.",
    points: [
      {
        q: "Assignment groups",
        a: "Groups organize staff by job duty (e.g. Transporters, Call Center). Each group has its own hours of operation and its own coverage plan in the Staffing Matrix.",
      },
      {
        q: "Import roster",
        a: "Upload a spreadsheet of staff to create members in bulk. Existing members are matched and updated rather than duplicated.",
      },
      {
        q: "Member details that matter",
        a: "Each member has expected weekly hours, daily break, overtime threshold, hourly rate, and a free-text Notes field. Put availability and restrictions in Notes — for example \"can't work Tuesdays\", \"nights preferred\", \"in training until March\".",
      },
      {
        q: "Why Notes are important",
        a: "The AI Assistant reads member Notes when analyzing the schedule and making recommendations. If a restriction isn't written there, the assistant can't account for it — so keep Notes current and specific.",
      },
      {
        q: "Company holidays",
        a: "Click dates on the calendar to mark or unmark holidays, and rename any holiday in the list. The \"Apply standard holidays\" button adds the standard US federal holidays for a chosen year in one click; holidays already defined are skipped, so it's safe to run again.",
      },
      {
        q: "Pay differentials",
        a: "Differentials are automatic pay boosts applied in the Staffing Matrix whenever a scheduled shift matches: on a company holiday (pick which holiday and amount), during a time frame (\"by shift\", e.g. 18:00–22:00 evenings), or on chosen weekdays (\"by day\", e.g. weekends). Each can be a flat $/hr add-on or a percent of the employee's rate, and each has its own on/off toggle. For one-off cases, use the per-shift premium pay option in the matrix — it takes precedence over automatic differentials.",
      },
    ],
  },
  {
    id: "matrix",
    icon: "sliders",
    title: "Staffing matrix",
    intro:
      "The Staffing Matrix is where schedules are built. Each row is a team member, each column a date, and each cell a shift. It shows coverage against your volume plan so you can see gaps before publishing.",
    points: [
      {
        q: "Volume plan",
        a: "The volume plan sets expected workload by hour for a group (staff needed per hour, or auto-filled from imported volume data). The matrix compares scheduled staff against it to highlight understaffed and overstaffed hours.",
      },
      {
        q: "FTE budget",
        a: "Set a budgeted FTE number per group and the matrix compares actual scheduled FTE against it, so you can see if you're over or under budget before publishing.",
      },
      {
        q: "Templates",
        a: "Save a stretch of schedule (current view, 7/14/30 days, or a custom range) as a named template, then apply it to any future period. Templates are ideal for repeating patterns like every-other-weekend rotations. Admins can save, apply, and delete templates.",
      },
      {
        q: "Draft vs published",
        a: "Edits stay as drafts until you publish. Publishing takes a snapshot everyone sees on the Employee Schedule; the Change History records it and you can revert to the last published state.",
      },
      {
        q: "Premium pay & training status",
        a: "A shift can carry a premium pay type and amount (e.g. charge, on-call). Members marked In Training are excluded from coverage counts until switched to Productive.",
      },
      {
        q: "Labor spend & differentials",
        a: "The Labor Spend figure includes overtime, per-shift premium pay, and any automatic pay differentials defined on the Team tab. When a differential adds cost, the card shows the extra amount so you can see what the differentials are contributing.",
      },
    ],
  },
  {
    id: "schedule",
    icon: "calendar",
    title: "Employee schedule",
    intro:
      "The Employee Schedule tab is the clean, printable view of the last published schedule — what you hand to staff or post on the floor.",
    points: [
      {
        q: "What appears here",
        a: "Only published shifts appear. Draft edits in the matrix stay hidden until published. Holidays appear as shaded columns with their names.",
      },
      {
        q: "Printing & sharing",
        a: "Use the print button for a paper/PDF copy. The date range selector (bi-weekly, monthly, custom) matches the Staffing Matrix controls.",
      },
    ],
  },
  {
    id: "assistant",
    icon: "sparkles",
    title: "AI assistant",
    intro:
      "The AI Assistant can analyze your schedule, find coverage gaps, estimate labor cost, flag overtime risk, and propose changes. Nothing is ever modified without your explicit approval.",
    points: [
      {
        q: "What it reads",
        a: "It builds context from the active cost center's roster (including member Notes and status), assignment groups, the volume plans, holidays, and the shifts in the selected two-week window. It only sees the cost center you have open.",
      },
      {
        q: "How to get accurate answers",
        a: "Keep the Team tab complete: correct hours and overtime thresholds, current Notes with availability and restrictions (\"can't work Tuesdays\"), and an up-to-date volume plan. The richer that data, the better the analysis.",
      },
      {
        q: "Proposals",
        a: "When the assistant suggests a change, it arrives as a proposal you approve or decline. Approved changes appear in the Staffing Matrix as draft edits — still unpublished.",
      },
      {
        q: "If answers look stale",
        a: "Use \"Refresh data\" after editing the schedule, and check that the date range in the header matches the period you're asking about.",
      },
    ],
  },
  {
    id: "faq",
    icon: "lightbulb",
    title: "FAQ & troubleshooting",
    intro: "Quick answers to the most common questions.",
    points: [
      {
        q: "My edits disappeared from the Employee Schedule",
        a: "They're most likely still drafts. Publish from the Staffing Matrix to make them appear.",
      },
      {
        q: "A new cost center looks empty",
        a: "That's expected — each cost center starts fresh. Import your roster, create groups, apply standard holidays, then build the schedule. Data cannot be moved between cost centers automatically.",
      },
      {
        q: "The assistant doesn't know about a constraint",
        a: "Add it to the relevant member's Notes (or the volume plan / holiday calendar), then refresh the assistant's data and ask again.",
      },
      {
        q: "I published by mistake",
        a: "Open Change History and revert to the previous published snapshot.",
      },
      {
        q: "Inviting coworkers",
        a: "Use People & access in the user menu (bottom-left) to send invite links. Invited people get view or admin access depending on what you grant.",
      },
    ],
  },
];

export default function GuideTab() {
  const [openId, setOpenId] = useState<string>("team");

  return (
    <div className="page narrow-page guide-page">
      <section className="page-heading">
        <div>
          <div className="title-row"><h1>Guide</h1></div>
          <p>How Every Part Of Shiftline Works — And How To Get The Best Results.</p>
        </div>
      </section>

      <div className="guide-intro-card">
        <div className="guide-intro-icon"><Icon name="sparkles" size={18} /></div>
        <p>
          <strong>Tip for the best AI recommendations:</strong> the assistant reads your Team tab
          data — including each member's Notes field. Record availability and restrictions there
          (for example, <em>"can't work Tuesdays"</em>), keep overtime thresholds and expected hours
          accurate, and maintain your volume plan.
        </p>
      </div>

      <div className="guide-nav">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            className={openId === s.id ? "guide-nav-btn active" : "guide-nav-btn"}
            onClick={() => setOpenId(openId === s.id ? "" : s.id)}
          >
            <Icon name={s.icon} size={14} /> {s.title}
          </button>
        ))}
      </div>

      {SECTIONS.filter((s) => s.id === openId).map((s) => (
        <section className="guide-section" key={s.id}>
          <div className="guide-section-head">
            <Icon name={s.icon} size={16} />
            <h2>{s.title}</h2>
          </div>
          <p className="guide-section-intro">{s.intro}</p>
          <div className="guide-items">
            {s.points.map((p) => (
              <div className="guide-item" key={p.q}>
                <strong>{p.q}</strong>
                <p>{p.a}</p>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
