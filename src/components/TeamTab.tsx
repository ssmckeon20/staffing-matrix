import { useEffect, useState, useCallback, useMemo } from "react";
import type { AssignmentGroup, TeamMember, CompanyHoliday, PayDifferential, DifferentialTrigger, DifferentialAmountType } from "../lib/types";
import * as data from "../lib/data";
import { useAuth } from "../lib/auth";
import { Icon, Button, Modal, ConfirmBanner, type IconName } from "./ui";
import { GROUP_COLORS, GROUP_COLOR_HEX, compactShift, inputToShiftTime, timeToInput, hoursLabel, formatDateISO } from "../lib/helpers";
import { detectHolidayName } from "../lib/holidayDetect";
import { standardHolidaysForYear } from "../lib/standardHolidays";
import { differentialLabel } from "../lib/differentials";
import ImportRosterModal from "./ImportRosterModal";

export default function TeamTab() {
  const { canEdit, activeSite } = useAuth();
  const siteId = activeSite?.id ?? "";
  const [groups, setGroups] = useState<AssignmentGroup[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingGroup, setEditingGroup] = useState<AssignmentGroup | null>(null);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupStart, setNewGroupStart] = useState("06:00");
  const [newGroupEnd, setNewGroupEnd] = useState("22:00");
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState<AssignmentGroup | null>(null);
  const [addingMember, setAddingMember] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [editingMemberOriginalGroup, setEditingMemberOriginalGroup] = useState<string>("");
  const [memberSearch, setMemberSearch] = useState("");
  const [confirmRemoveMember, setConfirmRemoveMember] = useState(false);
  const [pendingGroupChange, setPendingGroupChange] = useState<{ member: TeamMember; targetGroupId: string; targetGroupName: string; sourceGroupName: string; action: "member" | "group" } | null>(null);
  const [memberToAddId, setMemberToAddId] = useState("");
  const [error, setError] = useState("");
  const [showImportRoster, setShowImportRoster] = useState(false);

  // Holidays calendar state
  const [holidays, setHolidays] = useState<CompanyHoliday[]>([]);
  const [calMonth, setCalMonth] = useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });
  const [renamingHoliday, setRenamingHoliday] = useState<CompanyHoliday | null>(null);

  // Standard holidays applier state
  const [showStdHolidays, setShowStdHolidays] = useState(false);
  const [stdYear, setStdYear] = useState(new Date().getFullYear());
  const [stdBusy, setStdBusy] = useState(false);
  const [stdError, setStdError] = useState("");
  const [stdSuccess, setStdSuccess] = useState("");

  // Pay differentials state
  const [differentials, setDifferentials] = useState<PayDifferential[]>([]);
  const [showDiffModal, setShowDiffModal] = useState(false);
  const [editingDiff, setEditingDiff] = useState<PayDifferential | null>(null);
  const [confirmDeleteDiff, setConfirmDeleteDiff] = useState<PayDifferential | null>(null);
  const [diffName, setDiffName] = useState("");
  const [diffTrigger, setDiffTrigger] = useState<DifferentialTrigger>("holiday");
  const [diffAmountType, setDiffAmountType] = useState<DifferentialAmountType>("base_plus");
  const [diffAmount, setDiffAmount] = useState(2);
  const [diffHolidayDate, setDiffHolidayDate] = useState("");
  const [diffStartTime, setDiffStartTime] = useState("18:00");
  const [diffEndTime, setDiffEndTime] = useState("22:00");
  const [diffDays, setDiffDays] = useState<Set<number>>(new Set());
  const [diffError, setDiffError] = useState("");
  const [diffBusy, setDiffBusy] = useState(false);

  // Collapsible management sections (groups / holidays / differentials)
  const [openGroups, setOpenGroups] = useState(true);
  const [openHolidays, setOpenHolidays] = useState(true);
  const [openDiffs, setOpenDiffs] = useState(true);

  // Add member form state
  const [mName, setMName] = useState("");
  const [mEmployeeId, setMEmployeeId] = useState("");
  const [mGroup, setMGroup] = useState("");
  const [mWeeklyHours, setMWeeklyHours] = useState(40);
  const [mBreak, setMBreak] = useState(0.5);
  const [mOvertime, setMOvertime] = useState(40);
  const [mRate, setMRate] = useState(0);
  const [mNotes, setMNotes] = useState("");

  const loadAll = useCallback(async () => {
    if (!siteId) return;
    try {
      const [g, m, h, diffs] = await Promise.all([
        data.fetchGroups(siteId),
        data.fetchAllMembers(siteId),
        data.fetchCompanyHolidays(siteId),
        data.fetchPayDifferentials(siteId).catch(() => [] as PayDifferential[]),
      ]);
      setGroups(g);
      setMembers(m);
      setHolidays(h);
      setDifferentials(diffs);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [siteId]);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Reset local editing state when switching cost centers
  useEffect(() => {
    setEditingGroup(null);
    setCreatingGroup(false);
    setEditingMember(null);
    setAddingMember(false);
    setMemberSearch("");
    setConfirmDeleteGroup(null);
    setError("");
  }, [siteId]);

  const dutyClass = (groupId: string) => {
    const idx = groups.findIndex((g) => g.id === groupId);
    return GROUP_COLORS[idx % GROUP_COLORS.length] ?? "tc0";
  };

  const productiveCount = members.filter((m) => m.status === "Productive").length;
  const trainingCount = members.filter((m) => m.status === "Training").length;

  const resetMemberForm = () => {
    setMName(""); setMEmployeeId(""); setMGroup(groups[0]?.id ?? "");
    setMWeeklyHours(40); setMBreak(0.5); setMOvertime(40); setMRate(0); setMNotes("");
  };

  const handleCreateGroup = async () => {
    if (!canEdit) return;
    const name = newGroupName.trim();
    if (!name) return;
    try {
      await data.createGroup(siteId, name, newGroupStart, newGroupEnd);
      setCreatingGroup(false);
      setNewGroupName("");
      await loadAll();
    } catch (e) { setError(String(e)); }
  };

  const handleUpdateGroup = async () => {
    if (!editingGroup || !canEdit) return;
    try {
      await data.updateGroup(editingGroup.id, {
        name: editingGroup.name,
        hours_of_service_start: editingGroup.hours_of_service_start,
        hours_of_service_end: editingGroup.hours_of_service_end,
      });
      await data.logChange(`Updated assignment group "${editingGroup.name}"`, "Group", "Admin", siteId);
      setEditingGroup(null);
      await loadAll();
    } catch (e) { setError(String(e)); }
  };

  const handleDeleteGroup = async () => {
    if (!confirmDeleteGroup || !canEdit) return;
    try {
      await data.deleteGroup(confirmDeleteGroup.id, confirmDeleteGroup.name, siteId);
      setConfirmDeleteGroup(null);
      await loadAll();
    } catch (e) { setError(String(e)); }
  };

  const handleAddMember = async () => {
    if (!canEdit) return;
    if (!mName.trim() || !mGroup) return;
    try {
      await data.createMember({
        group_id: mGroup,
        name: mName.trim(),
        employee_id: mEmployeeId.trim() || null,
        status: "Productive",
        expected_weekly_hours: mWeeklyHours,
        daily_unpaid_break: mBreak,
        overtime_threshold: mOvertime,
        hourly_rate: mRate,
        notes: mNotes.trim() || null,
      }, siteId);
      setAddingMember(false);
      resetMemberForm();
      await loadAll();
    } catch (e) { setError(String(e)); }
  };

  const handleSaveMember = async () => {
    if (!editingMember || !canEdit) return;
    if (editingMember.group_id !== editingMemberOriginalGroup) {
      const sourceGroup = groups.find((g) => g.id === editingMemberOriginalGroup);
      const targetGroup = groups.find((g) => g.id === editingMember.group_id);
      setPendingGroupChange({
        member: editingMember,
        targetGroupId: editingMember.group_id,
        targetGroupName: targetGroup?.name || "",
        sourceGroupName: sourceGroup?.name || "another group",
        action: "member",
      });
      return;
    }
    await doSaveMember();
  };

  const doSaveMember = async () => {
    if (!editingMember || !canEdit) return;
    try {
      await data.updateMember(editingMember.id, {
        name: editingMember.name,
        employee_id: editingMember.employee_id?.trim() || null,
        group_id: editingMember.group_id,
        expected_weekly_hours: editingMember.expected_weekly_hours,
        daily_unpaid_break: editingMember.daily_unpaid_break,
        overtime_threshold: editingMember.overtime_threshold,
        hourly_rate: editingMember.hourly_rate || 0,
        notes: editingMember.notes?.trim() || null,
      });
      await data.logChange(`Updated team member "${editingMember.name}"`, "Team", "Admin", siteId);
      setEditingMember(null);
      setConfirmRemoveMember(false);
      await loadAll();
    } catch (e) { setError(String(e)); }
  };

  const handleRemoveMember = async () => {
    if (!editingMember || !canEdit) return;
    try {
      await data.deleteMember(editingMember.id, editingMember.name, siteId);
      setEditingMember(null);
      setConfirmRemoveMember(false);
      await loadAll();
    } catch (e) { setError(String(e)); }
  };

  const openMemberEdit = (member: TeamMember) => {
    setEditingMember({ ...member });
    setEditingMemberOriginalGroup(member.group_id);
    setConfirmRemoveMember(false);
  };

  const openAddDifferential = () => {
    setEditingDiff(null);
    setDiffName("");
    setDiffTrigger("holiday");
    setDiffAmountType("base_plus");
    setDiffAmount(2);
    setDiffHolidayDate(holidays[0]?.holiday_date ?? "");
    setDiffStartTime("18:00");
    setDiffEndTime("22:00");
    setDiffDays(new Set());
    setDiffError("");
    setShowDiffModal(true);
  };

  const openEditDifferential = (diff: PayDifferential) => {
    setEditingDiff(diff);
    setDiffName(diff.name);
    setDiffTrigger(diff.trigger_type);
    setDiffAmountType(diff.amount_type);
    setDiffAmount(diff.amount);
    setDiffHolidayDate(diff.holiday_date ?? "");
    setDiffStartTime(diff.start_time?.slice(0, 5) || "18:00");
    setDiffEndTime(diff.end_time?.slice(0, 5) || "22:00");
    setDiffDays(new Set(diff.days_of_week ?? []));
    setDiffError("");
    setShowDiffModal(true);
  };

  const saveDifferential = async () => {
    if (!canEdit || diffBusy) return;
    const name = diffName.trim();
    if (!name) { setDiffError("Give the differential a name."); return; }
    if (diffTrigger === "holiday" && !diffHolidayDate) { setDiffError("Pick a company holiday."); return; }
    if (diffTrigger === "day" && diffDays.size === 0) { setDiffError("Pick at least one day of the week."); return; }
    setDiffBusy(true);
    setDiffError("");
    try {
      const input = {
        name,
        trigger_type: diffTrigger,
        amount_type: diffAmountType,
        amount: diffAmount,
        holiday_date: diffTrigger === "holiday" ? diffHolidayDate : null,
        start_time: diffTrigger === "shift" ? diffStartTime : null,
        end_time: diffTrigger === "shift" ? diffEndTime : null,
        days_of_week: diffTrigger === "day" ? Array.from(diffDays).sort((a, b) => a - b) : null,
        enabled: editingDiff ? editingDiff.enabled : true,
      };
      if (editingDiff) {
        const saved = await data.updatePayDifferential(editingDiff.id, input);
        await data.logChange(`Updated pay differential "${saved.name}"`, "Differential", "Admin", siteId);
        setDifferentials((prev) => prev.map((d) => (d.id === saved.id ? saved : d)));
      } else {
        const saved = await data.createPayDifferential(siteId, input);
        setDifferentials((prev) => [...prev, saved]);
      }
      setShowDiffModal(false);
    } catch (e) {
      setDiffError(String((e as Error).message ?? e));
    } finally {
      setDiffBusy(false);
    }
  };

  const toggleDifferentialEnabled = async (diff: PayDifferential) => {
    if (!canEdit) return;
    try {
      await data.setPayDifferentialEnabled(diff.id, !diff.enabled);
      setDifferentials((prev) => prev.map((d) => (d.id === diff.id ? { ...d, enabled: !diff.enabled } : d)));
    } catch (e) { setError(String(e)); }
  };

  const handleDeleteDifferential = async () => {
    if (!confirmDeleteDiff || !canEdit) return;
    try {
      await data.deletePayDifferential(confirmDeleteDiff.id, confirmDeleteDiff.name, siteId);
      setDifferentials((prev) => prev.filter((d) => d.id !== confirmDeleteDiff.id));
      setConfirmDeleteDiff(null);
    } catch (e) { setError(String(e)); }
  };

  const holidayByDate = (dateISO: string) => holidays.find((h) => h.holiday_date === dateISO);

  const toggleHoliday = async (date: Date) => {
    if (!canEdit) return;
    const dateISO = formatDateISO(date);
    const existing = holidayByDate(dateISO);
    try {
      if (existing) {
        await data.deleteCompanyHoliday(siteId, dateISO);
        setHolidays((prev) => prev.filter((h) => h.holiday_date !== dateISO));
      } else {
        const name = detectHolidayName(date) || "Holiday";
        const saved = await data.upsertCompanyHoliday(siteId, dateISO, name);
        setHolidays((prev) => [...prev, saved].sort((a, b) => a.holiday_date.localeCompare(b.holiday_date)));
        setRenamingHoliday(saved);
      }
    } catch (e) { setError(String(e)); }
  };

  const saveHolidayName = async () => {
    if (!renamingHoliday || !canEdit) return;
    const name = renamingHoliday.name.trim() || "Holiday";
    try {
      const saved = await data.upsertCompanyHoliday(siteId, renamingHoliday.holiday_date, name);
      setHolidays((prev) => prev.map((h) => (h.holiday_date === saved.holiday_date ? saved : h)));
      setRenamingHoliday(null);
    } catch (e) { setError(String(e)); }
  };

  const stdHolidays = useMemo(() => standardHolidaysForYear(stdYear), [stdYear]);
  const existingHolidayDates = new Set(holidays.map((h) => h.holiday_date));
  const newStdHolidays = stdHolidays.filter((h) => !existingHolidayDates.has(h.date));

  const applyStdHolidays = async () => {
    if (!canEdit || newStdHolidays.length === 0) return;
    setStdBusy(true);
    setStdError("");
    try {
      const added: CompanyHoliday[] = [];
      for (const h of newStdHolidays) {
        added.push(await data.upsertCompanyHoliday(siteId, h.date, h.name));
      }
      setHolidays((prev) => [...prev, ...added].sort((a, b) => a.holiday_date.localeCompare(b.holiday_date)));
      await data.logChange(`Applied ${added.length} standard holidays for ${stdYear}`, "Holidays", "Admin", siteId);
      setStdSuccess(`Added ${added.length} standard ${stdYear} holidays to this cost center.`);
    } catch (e) {
      setStdError(String((e as Error).message ?? e));
    } finally {
      setStdBusy(false);
    }
  };

  const calYear = calMonth.getFullYear();
  const calMonthIdx = calMonth.getMonth();
  const firstWeekday = new Date(calYear, calMonthIdx, 1).getDay();
  const daysInMonth = new Date(calYear, calMonthIdx + 1, 0).getDate();
  const calCells: (Date | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(calYear, calMonthIdx, i + 1)),
  ];
  const monthName = calMonth.toLocaleString("en-US", { month: "long", year: "numeric" });
  const upcomingHolidays = holidays
    .filter((h) => new Date(h.holiday_date + "T00:00:00") >= new Date(new Date().toDateString()))
    .slice(0, 6);

  const diffTriggerLabel: Record<DifferentialTrigger, string> = {
    holiday: "Holiday",
    shift: "By shift",
    day: "By day",
  };
  const diffAmountLabel = (d: PayDifferential) =>
    d.amount_type === "rate_plus_percent"
      ? `+${d.amount}% of hourly rate`
      : `+${d.amount}/hr`;

  if (loading) return <div className="page"><p>Loading...</p></div>;

  return (
    <div className="page">
      {error && <div className="error-banner"><Icon name="alert" size={16} /> {error}</div>}

      <section className="page-heading">
        <div>
          <div className="title-row">
            <h1>Team</h1>
            <span className="status-pill">{members.length} members</span>
          </div>
          <p>Manage Team Members, Assignment Groups, And Onboarding Status. Changes Are Saved Automatically.</p>
        </div>
        <div className="heading-actions">
          <Button icon="upload" onClick={() => setShowImportRoster(true)} disabled={!canEdit}>Import roster</Button>
          <Button variant="primary" icon="plus" onClick={() => { resetMemberForm(); setAddingMember(true); }}>Add team member</Button>
        </div>
      </section>

      <section className="metrics">
        <article className="metric">
          <div className="metric-top"><span>Total Members</span></div>
          <div className="metric-value">{members.length}</div>
          <small>Across All Groups</small>
        </article>
        <article className="metric">
          <div className="metric-top"><span>Productive</span><span className="trend good">{Math.round((productiveCount / Math.max(1, members.length)) * 100)}%</span></div>
          <div className="metric-value">{productiveCount}</div>
          <small>Active And On Duty</small>
        </article>
        <article className="metric">
          <div className="metric-top"><span>In Training</span></div>
          <div className="metric-value">{trainingCount}</div>
          <small>Non-Productive, Excluded From Coverage</small>
        </article>
        <article className="metric">
          <div className="metric-top"><span>Assignment Groups</span></div>
          <div className="metric-value">{groups.length}</div>
          <small>Job Duty Groups</small>
        </article>
      </section>

      {/* Assignment Groups Section */}
      <div className="team-mgmt-section">
        <div className="team-mgmt-header">
          <button className="team-section-toggle" onClick={() => setOpenGroups((v) => !v)} aria-expanded={openGroups}>
            <Icon name="chevronRight" size={14} />
            <h3>Assignment Groups</h3>
          </button>
          <div className="team-mgmt-header-actions">
            <span className="team-group-count">{groups.length} group{groups.length !== 1 ? "s" : ""}</span>
            <button className="team-create-btn" onClick={() => { setCreatingGroup(true); setNewGroupName(""); setNewGroupStart("06:00"); setNewGroupEnd("22:00"); }}>
              <Icon name="plus" size={13} />New Group
            </button>
          </div>
        </div>
        {openGroups && (
        <div className="team-chips-row">
          {groups.map((g, i) => (
            <div key={g.id} className={`team-chip-item ${GROUP_COLORS[i % GROUP_COLORS.length]}`}>
              <span className="team-chip-name" onClick={() => setEditingGroup({ ...g })}>{g.name}</span>
              <span className="team-chip-count">{members.filter((m) => m.group_id === g.id).length}</span>
              <button className="team-chip-delete" onClick={() => setConfirmDeleteGroup(g)} title="Delete Group">
                <Icon name="x" size={12} />
              </button>
            </div>
          ))}
          {creatingGroup && (
            <div className="team-chip-item tc-new">
              <input
                className="team-rename-input"
                placeholder="Group name..."
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleCreateGroup(); if (e.key === "Escape") setCreatingGroup(false); }}
                autoFocus
              />
              <button className="team-chip-action save" onClick={handleCreateGroup}>Add</button>
              <button className="team-chip-action cancel" onClick={() => setCreatingGroup(false)}><Icon name="x" size={12} /></button>
            </div>
          )}
        </div>
        )}
      </div>

      {/* Company Holidays Section */}
      <div className="team-mgmt-section">
        <div className="team-mgmt-header">
          <button className="team-section-toggle" onClick={() => setOpenHolidays((v) => !v)} aria-expanded={openHolidays}>
            <Icon name="chevronRight" size={14} />
            <h3>Company Holidays</h3>
          </button>
          <div className="holiday-header-actions">
            {openHolidays && (
              <Button icon="calendar" onClick={() => { setShowStdHolidays(true); setStdError(""); setStdSuccess(""); }} disabled={!canEdit}>Apply standard holidays</Button>
            )}
            <span className="team-group-count">{holidays.length} defined</span>
          </div>
        </div>
        {openHolidays && (
        <div className="holiday-layout">
          <div className="holiday-cal">
            <div className="holiday-cal-header">
              <button className="holiday-nav-btn" onClick={() => setCalMonth(new Date(calYear, calMonthIdx - 1, 1))} aria-label="Previous month">
                <Icon name="chevronLeft" size={14} />
              </button>
              <strong>{monthName}</strong>
              <button className="holiday-nav-btn" onClick={() => setCalMonth(new Date(calYear, calMonthIdx + 1, 1))} aria-label="Next month">
                <Icon name="chevronRight" size={14} />
              </button>
            </div>
            <div className="holiday-cal-grid">
              {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                <span key={i} className="holiday-cal-dow">{d}</span>
              ))}
              {calCells.map((date, i) => {
                if (!date) return <span key={`blank-${i}`} />;
                const dateISO = formatDateISO(date);
                const holiday = holidayByDate(dateISO);
                return (
                  <button
                    key={dateISO}
                    className={`holiday-cal-day ${holiday ? "is-holiday" : ""}`}
                    onClick={() => toggleHoliday(date)}
                    title={holiday ? `${holiday.name} — click to remove` : "Click to mark as holiday"}
                  >
                    {date.getDate()}
                    {holiday && <small>{holiday.name}</small>}
                  </button>
                );
              })}
            </div>
            <p className="holiday-cal-hint">Click a date to mark it as a company holiday. Click again to remove it. The system suggests common US holiday names — you can rename any holiday below.</p>
          </div>
          <div className="holiday-list">
            <strong>Defined Holidays</strong>
            {holidays.length === 0 && <p className="team-empty">No holidays defined yet.</p>}
            {holidays.map((h) => (
              <div key={h.id} className="holiday-list-item">
                <button className="holiday-list-name" onClick={() => setRenamingHoliday(h)} title="Rename holiday">
                  {h.name}
                </button>
                <span className="holiday-list-date">{new Date(h.holiday_date + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span>
                <button className="team-chip-delete" onClick={async () => {
                  try {
                    await data.deleteCompanyHoliday(siteId, h.holiday_date);
                    setHolidays((prev) => prev.filter((x) => x.holiday_date !== h.holiday_date));
                  } catch (e) { setError(String(e)); }
                }} title="Remove holiday"><Icon name="x" size={12} /></button>
              </div>
            ))}
            {upcomingHolidays.length > 0 && (
              <p className="holiday-upcoming-hint">
                Next up: {upcomingHolidays.map((h) => `${h.name} (${new Date(h.holiday_date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })})`).join(", ")}
              </p>
            )}
          </div>
        </div>
        )}
      </div>

      {/* Pay Differentials Section */}
      <div className="team-mgmt-section">
        <div className="team-mgmt-header">
          <button className="team-section-toggle" onClick={() => setOpenDiffs((v) => !v)} aria-expanded={openDiffs}>
            <Icon name="chevronRight" size={14} />
            <h3>Pay Differentials</h3>
          </button>
          <div className="holiday-header-actions">
            {openDiffs && (
              <Button icon="plus" onClick={openAddDifferential} disabled={!canEdit}>New differential</Button>
            )}
            <span className="team-group-count">{differentials.filter((d) => d.enabled).length} active</span>
          </div>
        </div>
        {openDiffs && (
        <>
        <p className="holiday-cal-hint" style={{ marginBottom: "10px" }}>
          Differentials add pay automatically when a scheduled shift matches — a company holiday, a time
          frame (e.g. evenings), or days of the week. They are included in the Staffing Matrix labor
          spend projection. For one-off cases, use the per-shift premium pay option in the matrix, which
          takes precedence over differentials.
        </p>
        <div className="diff-list">
          {differentials.length === 0 && (
            <p className="team-empty">No differentials defined yet. Add one for holidays, evenings, weekends, or any recurring pay boost.</p>
          )}
          {differentials.map((d) => {
            const holiday = d.holiday_date ? holidays.find((h) => h.holiday_date === d.holiday_date) : null;
            return (
              <div key={d.id} className={`diff-item ${d.enabled ? "" : "disabled"}`}>
                <button
                  className={`diff-toggle ${d.enabled ? "on" : ""}`}
                  onClick={() => toggleDifferentialEnabled(d)}
                  title={d.enabled ? "Click to disable" : "Click to enable"}
                  aria-pressed={d.enabled}
                >
                  <span className="diff-toggle-knob" />
                </button>
                <div className="diff-item-main" onClick={() => canEdit && openEditDifferential(d)}>
                  <strong>{d.name}</strong>
                  <span className="diff-item-meta">
                    {diffTriggerLabel[d.trigger_type]}
                    {d.trigger_type === "holiday" && holiday ? ` — ${holiday.name} (${new Date(d.holiday_date! + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })})` : d.trigger_type === "holiday" ? ` — ${d.holiday_date}` : ""}
                    {d.trigger_type === "shift" ? ` — ${d.start_time?.slice(0, 5)}–${d.end_time?.slice(0, 5)}` : ""}
                    {d.trigger_type === "day" ? ` — ${differentialLabel(d)}` : ""}
                    {" · "}{diffAmountLabel(d)}
                  </span>
                </div>
                <button className="team-chip-delete" onClick={() => setConfirmDeleteDiff(d)} title="Delete differential">
                  <Icon name="x" size={12} />
                </button>
              </div>
            );
          })}
        </div>
        {confirmDeleteDiff && (
          <ConfirmBanner
            message={<>Delete the <strong>{confirmDeleteDiff.name}</strong> differential? Scheduled shifts will no longer receive this pay boost.</>}
            onCancel={() => setConfirmDeleteDiff(null)}
            onConfirm={handleDeleteDifferential}
            cancelLabel="Keep it"
            confirmLabel="Yes, delete"
          />
        )}
        </>
        )}
      </div>

      {/* Member Search */}
      <div className="team-search-bar">
        <Icon name="search" size={16} />
        <input placeholder="Search team members..." value={memberSearch} onChange={(e) => setMemberSearch(e.target.value)} />
      </div>

      {/* Members grouped by assignment */}
      {groups.map((group) => {
        const groupMembers = members.filter((m) =>
          m.group_id === group.id &&
          (!memberSearch || m.name.toLowerCase().includes(memberSearch.toLowerCase()))
        );
        if (groupMembers.length === 0 && memberSearch) return null;
        return (
          <section key={group.id} className="team-group">
            <div className="team-group-header">
              <span className={`team-group-badge ${dutyClass(group.id)}`} onClick={() => setEditingGroup({ ...group })}>{group.name}</span>
              <span className="team-group-count">{groupMembers.length} member{groupMembers.length !== 1 ? "s" : ""}</span>
              <button className="text-action" onClick={() => setEditingGroup({ ...group })}>
                <Icon name="edit" size={13} /> Edit group
              </button>
            </div>
            <div className="team-member-list">
              {groupMembers.length === 0 ? (
                <div className="team-empty">No members in this group yet.</div>
              ) : groupMembers.map((member) => {
                const initials = member.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
                return (
                  <div key={member.id} className="team-member-card" onClick={() => openMemberEdit(member)}>
                    <div className={`team-avatar ${dutyClass(member.group_id)}`}>{initials}</div>
                    <div className="team-member-info">
                      <strong>{member.name}</strong>
                      <span className="team-member-meta">
                        OT after {member.overtime_threshold} hrs
                      </span>
                    </div>
                    <button className="team-remove-btn" onClick={(e) => { e.stopPropagation(); setEditingMember(member); setConfirmRemoveMember(true); }} title={`Remove ${member.name}`}>
                      <Icon name="x" size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      {groups.length === 0 && !creatingGroup && (
        <div className="team-empty" style={{ marginTop: "20px" }}>No assignment groups yet. Create one to get started.</div>
      )}

      {/* Add Member Modal */}
      {addingMember && (
        <Modal
          title="Add Team Member"
          subtitle="New Members Start With No Shifts — Assign Them In The Staffing Matrix."
          onClose={() => setAddingMember(false)}
          footer={
            <>
              <div />
              <div className="modal-actions-right">
                <Button onClick={() => setAddingMember(false)}>Cancel</Button>
                <Button variant="primary" onClick={handleAddMember}>Add Member</Button>
              </div>
            </>
          }
        >
          <label>Full Name
            <input placeholder="e.g. Jordan Lee" value={mName} onChange={(e) => setMName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleAddMember()} autoFocus />
          </label>
          <label>Employee ID
            <input placeholder="e.g. EMP-0142" value={mEmployeeId} onChange={(e) => setMEmployeeId(e.target.value)} />
          </label>
          <label>Assignment Group
            <select value={mGroup} onChange={(e) => setMGroup(e.target.value)}>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
          <div className="form-row-2">
            <label>Expected Weekly Hours
              <input type="number" min="0" step="1" value={mWeeklyHours} onChange={(e) => setMWeeklyHours(Number(e.target.value) || 0)} />
            </label>
            <label>Daily Unpaid Break (Hours)
              <input type="number" min="0" step="0.25" value={mBreak} onChange={(e) => setMBreak(Number(e.target.value) || 0)} />
            </label>
          </div>
          <label>Overtime At (Hours Over)
            <input type="number" min="0" step="1" value={mOvertime} onChange={(e) => setMOvertime(Number(e.target.value) || 0)} />
          </label>
          <label>Hourly Rate ($)
            <input type="number" min="0" step="0.01" value={mRate} onChange={(e) => setMRate(Number(e.target.value) || 0)} />
          </label>
          <label>Notes
            <textarea
              placeholder="Availability considerations for AI-assisted scheduling, e.g. must have every Tuesday off, prefers earlier weekend shifts..."
              rows={3}
              value={mNotes}
              onChange={(e) => setMNotes(e.target.value)}
            />
          </label>
        </Modal>
      )}

      {/* Edit Member Modal */}
      {editingMember && (
        <Modal
          title="Edit Team Member"
          subtitle="Update Assignment Group And Overtime Settings."
          onClose={() => { setEditingMember(null); setConfirmRemoveMember(false); }}
          footer={
            confirmRemoveMember ? null : (
              <>
                <button className="btn-remove-shift" onClick={() => setConfirmRemoveMember(true)}>Remove from team</button>
                <div className="modal-actions-right">
                  <Button onClick={() => { setEditingMember(null); setConfirmRemoveMember(false); }}>Cancel</Button>
                  <Button variant="primary" onClick={handleSaveMember}>Save Changes</Button>
                </div>
              </>
            )
          }
        >
          <label>Full Name
            <input value={editingMember.name} onChange={(e) => setEditingMember({ ...editingMember, name: e.target.value })} />
          </label>
          <label>Employee ID
            <input value={editingMember.employee_id || ""} onChange={(e) => setEditingMember({ ...editingMember, employee_id: e.target.value })} />
          </label>
          <label>Assignment Group
            <select value={editingMember.group_id} onChange={(e) => setEditingMember({ ...editingMember, group_id: e.target.value })}>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
          <div className="form-row-2">
            <label>Expected Weekly Hours
              <input type="number" min="0" step="1" value={editingMember.expected_weekly_hours} onChange={(e) => setEditingMember({ ...editingMember, expected_weekly_hours: Number(e.target.value) || 0 })} />
            </label>
            <label>Daily Unpaid Break (Hours)
              <input type="number" min="0" step="0.25" value={editingMember.daily_unpaid_break} onChange={(e) => setEditingMember({ ...editingMember, daily_unpaid_break: Number(e.target.value) || 0 })} />
            </label>
          </div>
          <label>Overtime At (Hours Over)
            <input type="number" min="0" step="1" value={editingMember.overtime_threshold} onChange={(e) => setEditingMember({ ...editingMember, overtime_threshold: Number(e.target.value) || 0 })} />
          </label>
          <label>Hourly Rate ($)
            <input type="number" min="0" step="0.01" value={editingMember.hourly_rate || 0} onChange={(e) => setEditingMember({ ...editingMember, hourly_rate: Number(e.target.value) || 0 })} />
          </label>
          <label>Notes
            <textarea
              placeholder="Availability considerations for AI-assisted scheduling, e.g. must have every Tuesday off, prefers earlier weekend shifts..."
              rows={3}
              value={editingMember.notes || ""}
              onChange={(e) => setEditingMember({ ...editingMember, notes: e.target.value })}
            />
          </label>
          {pendingGroupChange && pendingGroupChange.action === "member" && (
            <ConfirmBanner
              message={<>{pendingGroupChange.member.name} is currently assigned to <strong>{pendingGroupChange.sourceGroupName}</strong>. Move them to <strong>{pendingGroupChange.targetGroupName}</strong>? They will be removed from their current group.</>}
              onCancel={() => setPendingGroupChange(null)}
              onConfirm={async () => {
                await data.updateMember(pendingGroupChange.member.id, { group_id: pendingGroupChange.targetGroupId });
                await data.logChange(`Moved ${pendingGroupChange.member.name} from ${pendingGroupChange.sourceGroupName} to ${pendingGroupChange.targetGroupName}`, "Team", "Admin", siteId);
                setPendingGroupChange(null);
                setEditingMember(null);
                setConfirmRemoveMember(false);
                await loadAll();
              }}
              cancelLabel="No, keep current"
              confirmLabel="Yes, reassign"
            />
          )}
          {confirmRemoveMember && (
            <ConfirmBanner
              message={<>Remove <strong>{editingMember.name}</strong> from the team? This cannot be undone.</>}
              onCancel={() => setConfirmRemoveMember(false)}
              onConfirm={handleRemoveMember}
              cancelLabel="Keep member"
              confirmLabel="Yes, remove"
            />
          )}
        </Modal>
      )}

      {/* Create/Edit Group Modal */}
      {creatingGroup && (
        <Modal
          title="New Assignment Group"
          subtitle="Groups Organize Staff By Job Duty With Their Own Hours And Overtime Rules."
          onClose={() => setCreatingGroup(false)}
          footer={
            <>
              <div />
              <div className="modal-actions-right">
                <Button onClick={() => setCreatingGroup(false)}>Cancel</Button>
                <Button variant="primary" onClick={handleCreateGroup}>Create Group</Button>
              </div>
            </>
          }
        >
          <label>Group Name
            <input placeholder="e.g. Emergency Department Transporter" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} autoFocus onKeyDown={(e) => e.key === "Enter" && handleCreateGroup()} />
          </label>
          <label>Hours Of Operation
            <div className="shift-time-inputs">
              <div className="shift-time-field"><span>Start</span><input type="time" value={newGroupStart} onChange={(e) => setNewGroupStart(e.target.value)} /></div>
              <span className="shift-time-sep">to</span>
              <div className="shift-time-field"><span>End</span><input type="time" value={newGroupEnd} onChange={(e) => setNewGroupEnd(e.target.value)} /></div>
            </div>
          </label>
        </Modal>
      )}

      {editingGroup && (
        <Modal
          title="Edit Assignment Group"
          subtitle="Update Hours And Manage Assigned Members."
          onClose={() => setEditingGroup(null)}
          footer={
            <>
              <button className="btn-remove-shift" onClick={() => { setConfirmDeleteGroup(editingGroup); }}>Delete Group</button>
              <div className="modal-actions-right">
                <Button onClick={() => setEditingGroup(null)}>Cancel</Button>
                <Button variant="primary" onClick={handleUpdateGroup}>Save changes</Button>
              </div>
            </>
          }
        >
          <label>Group Name
            <input value={editingGroup.name} onChange={(e) => setEditingGroup({ ...editingGroup, name: e.target.value })} />
          </label>
          <label>Hours Of Operation
            <div className="shift-time-inputs">
              <div className="shift-time-field"><span>Start</span><input type="time" value={editingGroup.hours_of_service_start} onChange={(e) => setEditingGroup({ ...editingGroup, hours_of_service_start: e.target.value })} /></div>
              <span className="shift-time-sep">to</span>
              <div className="shift-time-field"><span>End</span><input type="time" value={editingGroup.hours_of_service_end} onChange={(e) => setEditingGroup({ ...editingGroup, hours_of_service_end: e.target.value })} /></div>
            </div>
          </label>
          <div className="group-members-list">
            <strong>Assigned members ({members.filter((m) => m.group_id === editingGroup.id).length})</strong>
            <div className="group-members-inner">
              {members.filter((m) => m.group_id === editingGroup.id).map((m) => (
                <div key={m.id} className="group-member-row">
                  <span>{m.name}</span>
                  <button className="group-member-remove" onClick={() => {
                    const otherGroup = groups.find((g) => g.id !== editingGroup.id);
                    if (otherGroup) {
                      setPendingGroupChange({
                        member: m,
                        targetGroupId: otherGroup.id,
                        targetGroupName: otherGroup.name,
                        sourceGroupName: editingGroup.name,
                        action: "group",
                      });
                    }
                  }} title="Remove from group"><Icon name="x" size={12} /></button>
                </div>
              ))}
              {members.filter((m) => m.group_id === editingGroup.id).length === 0 && (
                <div className="team-empty">No members assigned to this group.</div>
              )}
            </div>
            <div className="group-add-member-row">
              <select value={memberToAddId} onChange={(e) => setMemberToAddId(e.target.value)}>
                <option value="">Add existing member to this group...</option>
                {members.filter((m) => m.group_id !== editingGroup.id).map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
              <Button variant="primary" icon="plus" onClick={() => {
                if (!memberToAddId || !editingGroup) return;
                const member = members.find((m) => m.id === memberToAddId);
                if (!member) return;
                const sourceGroup = groups.find((g) => g.id === member.group_id);
                setPendingGroupChange({
                  member,
                  targetGroupId: editingGroup.id,
                  targetGroupName: editingGroup.name,
                  sourceGroupName: sourceGroup?.name || "another group",
                  action: "group",
                });
                setMemberToAddId("");
              }}>Add</Button>
            </div>
          </div>
          {pendingGroupChange && (
            <ConfirmBanner
              message={<>{pendingGroupChange.member.name} is currently assigned to <strong>{pendingGroupChange.sourceGroupName}</strong>. Move them to <strong>{pendingGroupChange.targetGroupName}</strong>? They will be removed from their current group.</>}
              onCancel={() => setPendingGroupChange(null)}
              onConfirm={async () => {
                await data.updateMember(pendingGroupChange.member.id, { group_id: pendingGroupChange.targetGroupId });
                await data.logChange(`Moved ${pendingGroupChange.member.name} from ${pendingGroupChange.sourceGroupName} to ${pendingGroupChange.targetGroupName}`, "Group", "Admin", siteId);
                setPendingGroupChange(null);
                await loadAll();
                setEditingGroup((prev) => prev ? { ...prev } : null);
              }}
              cancelLabel="No, keep current"
              confirmLabel="Yes, reassign"
            />
          )}
          {confirmDeleteGroup && (
            <ConfirmBanner
              message={<>Delete assignment group <strong>"{confirmDeleteGroup.name}"</strong>? All members will lose their group assignment. This cannot be undone.</>}
              onCancel={() => setConfirmDeleteGroup(null)}
              onConfirm={handleDeleteGroup}
              cancelLabel="Keep group"
              confirmLabel="Yes, delete"
            />
          )}
        </Modal>
      )}
      {/* Rename Holiday Modal */}
      {renamingHoliday && (
        <Modal
          title="Name This Holiday"
          subtitle={new Date(renamingHoliday.holiday_date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
          onClose={() => setRenamingHoliday(null)}
          footer={
            <>
              <div />
              <div className="modal-actions-right">
                <Button onClick={() => setRenamingHoliday(null)}>Cancel</Button>
                <Button variant="primary" onClick={saveHolidayName}>Save Name</Button>
              </div>
            </>
          }
        >
          <label>Holiday Name
            <input
              value={renamingHoliday.name}
              onChange={(e) => setRenamingHoliday({ ...renamingHoliday, name: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && saveHolidayName()}
              autoFocus
            />
          </label>
          <p className="holiday-modal-hint">This name will appear above the date column in the By Shift grid and on the posted, printable Employee Schedule.</p>
        </Modal>
      )}
      {showStdHolidays && (
        <Modal
          title="Apply standard holidays"
          subtitle="Add the standard US holiday calendar to this cost center. Holidays already defined are skipped."
          onClose={() => setShowStdHolidays(false)}
          footer={
            <>
              <div />
              <div className="modal-actions-right">
                <Button onClick={() => setShowStdHolidays(false)}>Close</Button>
                <Button variant="primary" icon="check" onClick={applyStdHolidays} disabled={stdBusy || newStdHolidays.length === 0}>
                  {stdBusy ? "Applying…" : `Add ${newStdHolidays.length} holiday${newStdHolidays.length !== 1 ? "s" : ""}`}
                </Button>
              </div>
            </>
          }
        >
          {stdError && <div className="error-banner"><Icon name="alert" size={14} /> {stdError}</div>}
          {stdSuccess && <div className="success-banner"><Icon name="check" size={16} /> {stdSuccess}</div>}
          <div className="dept-field">
            <label>Year</label>
            <select value={stdYear} onChange={(e) => { setStdYear(Number(e.target.value)); setStdSuccess(""); }}>
              {[0, 1, 2].map((offset) => {
                const y = new Date().getFullYear() + offset;
                return <option key={y} value={y}>{y}</option>;
              })}
            </select>
          </div>
          <div className="std-holiday-list">
            {stdHolidays.map((h) => {
              const exists = existingHolidayDates.has(h.date);
              return (
                <div key={h.date} className={`std-holiday-row ${exists ? "exists" : ""}`}>
                  <Icon name={exists ? "check" : "calendar"} size={13} />
                  <strong>{h.name}</strong>
                  <span>{new Date(h.date + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span>
                  {exists && <em>already defined</em>}
                </div>
              );
            })}
          </div>
        </Modal>
      )}

      {showDiffModal && (
        <Modal
          title={editingDiff ? "Edit Differential" : "New Differential"}
          subtitle="Automatically adds extra pay to shifts that match the trigger."
          onClose={() => setShowDiffModal(false)}
          footer={
            <>
              <div />
              <div className="modal-actions-right">
                <Button onClick={() => setShowDiffModal(false)}>Cancel</Button>
                <Button variant="primary" icon="check" onClick={saveDifferential} disabled={diffBusy}>
                  {diffBusy ? "Saving…" : editingDiff ? "Save Changes" : "Create Differential"}
                </Button>
              </div>
            </>
          }
        >
          {diffError && <div className="error-banner"><Icon name="alert" size={14} /> {diffError}</div>}
          <label>Differential Name
            <input
              placeholder='e.g. "Holiday differential", "Evening diff"'
              value={diffName}
              onChange={(e) => setDiffName(e.target.value)}
              autoFocus
            />
          </label>
          <label>Applies When
            <select value={diffTrigger} onChange={(e) => setDiffTrigger(e.target.value as DifferentialTrigger)}>
              <option value="holiday">On a company holiday</option>
              <option value="shift">By shift time frame</option>
              <option value="day">By day of the week</option>
            </select>
          </label>
          {diffTrigger === "holiday" && (
            <label>Company Holiday
              {holidays.length === 0 ? (
                <span className="diff-field-hint">No company holidays defined yet — mark holidays on the calendar above first.</span>
              ) : (
                <select value={diffHolidayDate} onChange={(e) => setDiffHolidayDate(e.target.value)}>
                  {holidays.map((h) => (
                    <option key={h.id} value={h.holiday_date}>
                      {h.name} — {new Date(h.holiday_date + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
                    </option>
                  ))}
                </select>
              )}
              <span className="diff-field-hint">Each holiday gets its own differential, so you can set a different amount for each one.</span>
            </label>
          )}
          {diffTrigger === "shift" && (
            <div className="form-row-2">
              <label>Time Frame Start
                <input type="time" value={diffStartTime} onChange={(e) => setDiffStartTime(e.target.value)} />
              </label>
              <label>Time Frame End
                <input type="time" value={diffEndTime} onChange={(e) => setDiffEndTime(e.target.value)} />
              </label>
              <span className="diff-field-hint">Any scheduled shift that overlaps this time frame receives the differential.</span>
            </div>
          )}
          {diffTrigger === "day" && (
            <div className="diff-days-row">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label, dow) => (
                <button
                  key={dow}
                  className={`diff-day-chip ${diffDays.has(dow) ? "active" : ""}`}
                  onClick={() => setDiffDays((prev) => {
                    const next = new Set(prev);
                    if (next.has(dow)) next.delete(dow); else next.add(dow);
                    return next;
                  })}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <div className="form-row-2">
            <label>Amount Type
              <select value={diffAmountType} onChange={(e) => setDiffAmountType(e.target.value as DifferentialAmountType)}>
                <option value="base_plus">Flat amount ($/hr added)</option>
                <option value="rate_plus_percent">Percent of hourly rate</option>
              </select>
            </label>
            <label>{diffAmountType === "rate_plus_percent" ? "Percent (%)" : "Amount ($/hr)"}
              <input
                type="number"
                min="0"
                step={diffAmountType === "rate_plus_percent" ? "1" : "0.25"}
                value={diffAmount}
                onChange={(e) => setDiffAmount(Number(e.target.value) || 0)}
              />
            </label>
          </div>
        </Modal>
      )}

      {showImportRoster && (
        <ImportRosterModal
          groups={groups}
          existingMembers={members}
          siteId={siteId}
          onClose={() => setShowImportRoster(false)}
          onImported={loadAll}
        />
      )}
    </div>
  );
}
