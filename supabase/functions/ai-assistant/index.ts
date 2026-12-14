// AI Assistant Edge Function — calls Gemini 3.5 Flash-Lite
// To switch AI providers, replace the GEMINI API CALL block below.
//
// Security model:
// 1. verify_jwt = true — Supabase rejects requests without a valid user JWT before this runs.
// 2. The client sends only { question, siteId, conversationHistory } — NEVER schedule data.
// 3. This function verifies the caller is a member of that cost center (site_members
//    lookup keyed on the JWT-derived user id), then fetches the schedule data itself
//    with the service role, always filtered to the verified site id. A user can
//    therefore never get AI analysis of a cost center they do not belong to,
//    regardless of what their browser sends.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const SYSTEM_PROMPT = `You are ShiftLine AI, a scheduling and workforce planning assistant for hospital support services departments. You help managers analyze schedules, find coverage gaps, plan hiring, and propose schedule changes.

You receive a structured summary of the current scheduling period including:
- Assignment groups (job duty groups with operating hours)
- Team members (names, groups, hourly rates, overtime thresholds, availability notes)
- Shift assignments (who works when, with times and status)
- Volume plans (hourly coverage targets per group)
- Company holidays

RULES:
1. Answer questions clearly and concisely using the data provided.
2. When the user asks to move, remove, or modify a schedule, you MUST respond with a "proposal" object — never claim to have made changes. Changes require user approval in the UI.
3. For analysis questions (gaps, overtime risk, costs, coverage), provide specific numbers and actionable recommendations.
4. Use bullet points (•) for lists of shifts or people.
5. Keep responses focused — no unnecessary preamble or filler.
6. If asked about something not in the data, say so honestly.
7. For cost estimates, multiply hours by the member's hourly_rate.
8. Honor each member's notes (e.g. "can't work Tuesdays", "prefers nights") when analyzing coverage or proposing changes; never propose a shift that conflicts with a stated restriction.

PROPOSAL FORMAT:
When proposing a schedule change, include a JSON block at the END of your response in this exact format:
<<<PROPOSAL>>>
{"type":"move","memberName":"Jane Diaz","fromDate":"2025-01-06","toDate":"2025-01-08","shiftStart":"06:00","shiftEnd":"14:00"}
<<<END_PROPOSAL>>>

Supported proposal types:
- "move": move a member's shift from one date to another (fields: memberName, fromDate, toDate, shiftStart, shiftEnd)
- "remove": remove a member's shifts for a date range (fields: memberName, fromDate, toDate)
- "addoff": mark a member as off on a specific date (fields: memberName, date)

Always explain the proposal in plain text BEFORE the JSON block. Only include one proposal per response.`;

// Minimal typed client for the Supabase REST endpoint used below.
function createSupabaseClient(url: string, key: string) {
  const restUrl = `${url}/rest/v1`;

  async function select(
    table: string,
    params: Record<string, string>,
  ): Promise<unknown[]> {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`${restUrl}/${table}?${query}`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
    });
    if (!res.ok) {
      const body = await res.text();
      console.error(`REST select failed (${table}, ${res.status}):`, body);
      throw new Error("Could not load schedule data.");
    }
    return res.json();
  }

  async function rpc(fnName: string, args: Record<string, unknown>): Promise<Response> {
    return fetch(`${restUrl}/rpc/${fnName}`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
    });
  }
  return { select, rpc };
}

interface SiteMemberRow {
  id: string;
}

interface AssignmentGroupRow {
  id: string;
  name: string;
  hours_of_service_start: string;
  hours_of_service_end: string;
}

interface TeamMemberRow {
  id: string;
  name: string;
  group_id: string;
  status: string;
  hourly_rate: number | null;
  overtime_threshold: number | null;
  expected_weekly_hours: number | null;
  notes: string | null;
}

interface ShiftAssignmentRow {
  member_id: string;
  group_id: string;
  assignment_date: string;
  shift_start: string | null;
  shift_end: string | null;
  status: string;
}

interface CompanyHolidayRow {
  holiday_date: string;
  name: string;
}

interface VolumePlanRow {
  group_id: string;
  enabled: boolean;
  productivity_rate: number | null;
  weekend_multiplier: number | null;
  hourly_volume: number[] | null;
  manual_staff: number[] | null;
}

interface ScheduleData {
  groups: { name: string; hours_start: string; hours_end: string }[];
  members: { name: string; group: string; status: string; rate: number; ot_after: number; weekly_hours: number; notes: string }[];
  assignments: { member: string; date: string; start: string | null; end: string | null; status: string; group: string }[];
  volumePlans: { group: string; enabled: boolean; productivity_rate: number; weekend_multiplier: number }[];
  holidays: { date: string; name: string }[];
  periodStart: string;
  periodEnd: string;
}

function buildContextText(data: ScheduleData): string {
  const lines: string[] = [];

  lines.push(`SCHEDULING PERIOD: ${data.periodStart} to ${data.periodEnd}\n`);

  lines.push("ASSIGNMENT GROUPS:");
  for (const g of data.groups) {
    lines.push(`  - ${g.name}: hours ${g.hours_start}\u2013${g.hours_end}`);
  }

  lines.push("\nTEAM MEMBERS:");
  for (const m of data.members) {
    const notes = m.notes ? `, notes: "${m.notes}"` : "";
    lines.push(`  - ${m.name} (group: ${m.group}, status: ${m.status}, rate: $${m.rate}/hr, OT after ${m.ot_after}hrs, expected ${m.weekly_hours}hrs/wk${notes})`);
  }

  lines.push("\nVOLUME PLANS (coverage targets):");
  for (const vp of data.volumePlans) {
    if (vp.enabled) {
      lines.push(`  - ${vp.group}: enabled, productivity ${vp.productivity_rate}/hr, weekend mult ${vp.weekend_multiplier}`);
    }
  }

  lines.push("\nSHIFT ASSIGNMENTS:");
  const byDate: Record<string, typeof data.assignments> = {};
  for (const a of data.assignments) {
    if (!byDate[a.date]) byDate[a.date] = [];
    byDate[a.date].push(a);
  }
  for (const date of Object.keys(byDate).sort()) {
    const shifts = byDate[date];
    const shiftLines = shifts.map((a) => {
      const timeStr = a.start && a.end ? `${a.start}\u2013${a.end}` : "off";
      return `    ${a.member} \u2014 ${timeStr} (${a.status}, ${a.group})`;
    });
    lines.push(`  ${date}:`);
    lines.push(...shiftLines);
  }

  if (data.holidays.length > 0) {
    lines.push("\nCOMPANY HOLIDAYS:");
    for (const h of data.holidays) {
      lines.push(`  - ${h.date}: ${h.name}`);
    }
  }

  return lines.join("\n");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { question, siteId, periodStart, periodEnd, conversationHistory } = await req.json() as {
      question?: string;
      siteId?: string;
      periodStart?: string;
      periodEnd?: string;
      conversationHistory?: { role: string; text: string }[];
    };

    if (!question || !siteId || !periodStart || !periodEnd) {
      return new Response(
        JSON.stringify({ error: "Missing question, cost center, or date range" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Basic shape validation: uuid cost center, ISO dates, bounded question size.
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const isoRe = /^\d{4}-\d{2}-\d{2}$/;
    if (!uuidRe.test(siteId) || !isoRe.test(periodStart) || !isoRe.test(periodEnd) || question.length > 4000) {
      return new Response(
        JSON.stringify({ error: "Invalid request." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Caller identity comes from the verified JWT, never from the body.
    const authHeader = req.headers.get("Authorization") ?? "";
    const userJwt = authHeader.replace(/^Bearer\s+/i, "");
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !anonKey || !serviceKey) {
      return new Response(
        JSON.stringify({ error: "AI service is not configured." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 1. Resolve the caller's user id from their JWT (auth server, not the REST table API).
    const authRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${userJwt}` },
    });
    if (!authRes.ok) {
      return new Response(
        JSON.stringify({ error: "Not signed in." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const user = await authRes.json() as { id?: string };
    const userId = user.id;
    if (!userId) {
      return new Response(
        JSON.stringify({ error: "Not signed in." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const client = createSupabaseClient(supabaseUrl, serviceKey);

    // 2. Verify the caller is a member of the requested cost center (server-side check,
    //    keyed on the user id resolved from their JWT above).
    const { select } = client;
    const membershipRows = await select("site_members", {
      select: "id",
      site_id: `eq.${siteId}`,
      user_id: `eq.${userId}`,
      limit: "1",
    }) as SiteMemberRow[];
    if (!membershipRows || membershipRows.length === 0) {
      return new Response(
        JSON.stringify({ error: "You do not have access to this cost center." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 3. Fetch the schedule data ourselves, always filtered to the verified site id.
    const [groups, members, assignments, holidays] = await Promise.all([
      select("assignment_groups", {
        select: "id,name,hours_of_service_start,hours_of_service_end",
        site_id: `eq.${siteId}`,
        order: "display_order.asc",
      }) as Promise<AssignmentGroupRow[]>,
      select("team_members", {
        select: "id,name,group_id,status,hourly_rate,overtime_threshold,expected_weekly_hours,notes",
        site_id: `eq.${siteId}`,
        order: "display_order.asc",
      }) as Promise<TeamMemberRow[]>,
      select("shift_assignments", {
        select: "member_id,group_id,assignment_date,shift_start,shift_end,status",
        site_id: `eq.${siteId}`,
        and: `(assignment_date.gte.${periodStart},assignment_date.lte.${periodEnd})`,
      }) as Promise<ShiftAssignmentRow[]>,
      select("company_holidays", {
        select: "holiday_date,name",
        site_id: `eq.${siteId}`,
        order: "holiday_date.asc",
      }) as Promise<CompanyHolidayRow[]>,
    ]);

    // Volume plans are scoped through the group ids that belong to the verified site.
    const groupIds = groups.map((g) => g.id);
    const volumePlans: VolumePlanRow[] = groupIds.length > 0
      ? await select("volume_plans", {
          select: "group_id,enabled,productivity_rate,weekend_multiplier,hourly_volume,manual_staff",
          group_id: `in.(${groupIds.join(",")})`,
        }) as VolumePlanRow[]
      : [];

    const groupNames = new Map(groups.map((g) => [g.id, g.name]));
    const memberNames = new Map(members.map((m) => [m.id, m.name]));

    const scheduleData: ScheduleData = {
      groups: groups.map((g) => ({
        name: g.name,
        hours_start: g.hours_of_service_start,
        hours_end: g.hours_of_service_end,
      })),
      members: members.map((m) => ({
        name: m.name,
        group: groupNames.get(m.group_id) || "unknown",
        status: m.status,
        rate: m.hourly_rate || 0,
        ot_after: m.overtime_threshold || 0,
        weekly_hours: m.expected_weekly_hours || 0,
        notes: m.notes || "",
      })),
      assignments: assignments.map((a) => ({
        member: memberNames.get(a.member_id) || "Unknown",
        date: a.assignment_date,
        start: a.shift_start,
        end: a.shift_end,
        status: a.status,
        group: groupNames.get(a.group_id) || "?",
      })),
      volumePlans: volumePlans.map((vp) => ({
        group: groupNames.get(vp.group_id) || vp.group_id,
        enabled: vp.enabled,
        productivity_rate: vp.productivity_rate || 0,
        weekend_multiplier: vp.weekend_multiplier || 0,
      })),
      holidays: holidays.map((h) => ({ date: h.holiday_date, name: h.name })),
      periodStart,
      periodEnd,
    };

    const contextText = buildContextText(scheduleData);

    // Build conversation contents for Gemini
    const contents: { role: string; parts: { text: string }[] }[] = [];

    if (conversationHistory && conversationHistory.length > 0) {
      for (const msg of conversationHistory) {
        contents.push({
          role: msg.role === "assistant" ? "model" : "user",
          parts: [{ text: msg.text }],
        });
      }
    }

    contents.push({
      role: "user",
      parts: [{ text: `SCHEDULE DATA:\n${contextText}\n\nQUESTION: ${question}` }],
    });

    // ============ AI PROVIDER — change this block to switch models ============
    // Currently using Google Gemini 3.5 Flash-Lite (free tier available, $0.30/$2.50 per 1M tokens)
    const GEMINI_MODEL = "gemini-3.5-flash-lite";
    const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${Deno.env.get("GEMINI_API_KEY")}`;

    const geminiResponse = await fetch(GEMINI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 2048,
        },
      }),
    });

    if (!geminiResponse.ok) {
      const errText = await geminiResponse.text();
      console.error("Gemini API error:", geminiResponse.status, errText);
      return new Response(
        JSON.stringify({ error: `AI service returned an error (${geminiResponse.status}). Please try again.` }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const geminiData = await geminiResponse.json();
    const aiText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || "I couldn't generate a response. Please try rephrasing your question.";
    // ============ END AI PROVIDER BLOCK ============

    // Extract proposal from response if present
    let text = aiText;
    let proposal: { type: string; memberName: string; [key: string]: string } | null = null;

    const proposalMatch = aiText.match(/<<<PROPOSAL>>>\s*(\{[\s\S]*?\})\s*<<<END_PROPOSAL>>>/);
    if (proposalMatch) {
      try {
        proposal = JSON.parse(proposalMatch[1]);
        text = aiText.replace(/<<<PROPOSAL>>>[\s\S]*?<<<END_PROPOSAL>>>/, "").trim();
      } catch {
        // If JSON parse fails, just return the full text
      }
    }

    return new Response(
      JSON.stringify({ text, proposal }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("Edge function error:", err);
    return new Response(
      JSON.stringify({ error: "An unexpected error occurred while contacting the AI service." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
