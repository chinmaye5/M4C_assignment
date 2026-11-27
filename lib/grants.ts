import { db } from "./data";
import { classify, explain, Status } from "./risk";
import { f1, summarize } from "./metrics";

const num = (s: string) => Number(s);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

export function grantOptions() {
  const m = new Map<string, string>();
  for (const p of db().perf) m.set(p.grant_id, p.grant_name);
  return [...m].map(([id, name]) => ({ id, name }));
}

export type Fact = { id: string; name: string; value: string; status?: Status; source: string };

export function grantFacts(id: string, month: string) {
  const perf = db().perf.find((p) => p.grant_id === id && p.reporting_month === month);
  if (!perf) return null;
  const districts = perf.covered_districts.split(";").map((s) => s.trim());
  const k = summarize(db().schools.filter((s) => s.m === month && districts.includes(s.district)));
  const finance = db().finance.filter((f) => f.grant_id === id && f.reporting_month === month).map((f) => ({
    line: f.budget_line, approved: num(f.approved_budget_units), thisMonth: num(f.monthly_utilized_units),
    cumulative: num(f.cumulative_utilized_units), rate: num(f.cumulative_utilization_rate) * 100, note: f.finance_note,
  }));
  const approved = sum(finance.map((x) => x.approved)), used = sum(finance.map((x) => x.cumulative));
  const utilization = approved ? (100 * used) / approved : 0;
  const milestones = perf.milestone_summary.split("|").map((s) => s.trim());
  const media = db().media.filter((m) => m.grant_id === id && m.reporting_month === month);
  // Cross-check: our numbers, computed from the monthly school CSVs, must equal the grant file's numbers.
  const reconciles = k.schools === num(perf.sampled_school_records) && k.participating === num(perf.schools_completed_pbl)
    && k.evidenceSchools === num(perf.schools_with_evidence) && k.attendance === num(perf.total_attendance) && k.enrollment === num(perf.total_enrollment);

  const facts: Fact[] = [
    { id: "F1", name: "PBL completion", value: `${f1(k.participationPct)}% (${k.participating} of ${k.schools} schools)`, status: classify(k.participationPct), source: "Monthly PBL CSVs, schools in the covered districts" },
    { id: "F2", name: "Evidence submission", value: `${f1(k.evidencePct)}% (${k.evidenceSchools} of ${k.schools} schools)`, status: classify(k.evidencePct), source: "Monthly PBL CSVs, schools in the covered districts" },
    { id: "F3", name: "Attendance", value: `${f1(k.attendancePct)}% (${k.attendance.toLocaleString("en-IN")} attended of ${(2 * k.enrollment).toLocaleString("en-IN")} possible)`, status: classify(k.attendancePct), source: "Monthly PBL CSVs, schools in the covered districts" },
    { id: "F4", name: "Finance utilization", value: `${f1(utilization)}% (${used} of ${approved} units)`, source: "01_Grant_Profile_and_Finance.csv" },
    { id: "F5", name: "Reported risk status", value: perf.risk_status, source: "02_Grant_Performance_and_Report_Material.csv" },
    { id: "F6", name: "Report status", value: `${perf.report_status}, due ${perf.report_due_date}`, source: "02_Grant_Performance_and_Report_Material.csv" },
  ];
  const mediaText = media.length ? `${media.length} evidence record(s) are linked for this month: ${media.map((m) => m.title).join("; ")}.` : "No evidence or media records are linked for this month.";
  const sentences = [
    { text: `In ${month}, ${perf.grant_name} covered ${districts.join(", ")}. PBL was completed in ${k.participating} of ${k.schools} schools (${f1(k.participationPct)}%).`, src: ["F1"] },
    { text: `${k.evidenceSchools} schools (${f1(k.evidencePct)}%) submitted evidence. ${explain("Evidence submission", k.evidencePct)}`, src: ["F2"] },
    { text: `${explain("Attendance", k.attendancePct)}`, src: ["F3"] },
    { text: `Finance utilization is ${f1(utilization)}% of the approved budget (${used} of ${approved} units).${finance.some((x) => x.note !== "Within plan") ? " Some budget lines are flagged in the finance notes." : " All budget lines are within plan."}`, src: ["F4"] },
    { text: `Milestones: ${milestones.join("; ")}.`, src: ["F6"] },
    { text: `The grant file records the report as "${perf.report_status}" with risk status ${perf.risk_status}.`, src: ["F5", "F6"] },
    { text: mediaText, src: ["Media"] },
  ];
  const copyText = [`${perf.grant_name} - ${month}`, "", ...sentences.map((s) => `${s.text} [${s.src.join(", ")}]`), "", "Sources:", ...facts.map((f) => `${f.id} ${f.name}: ${f.value} (${f.source})`)].join("\n");
  return { perf, districts, facts, finance, milestones, media, sentences, reconciles, copyText, utilization };
}
