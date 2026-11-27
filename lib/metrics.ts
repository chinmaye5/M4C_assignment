import { db, MONTHS, School } from "./data";
import { classify, explain } from "./risk";

export type Filters = { month: string; district?: string; block?: string; grade?: string; subject?: string };
const pct = (a: number, b: number) => (b ? (100 * a) / b : 0);
export const f1 = (n: number) => n.toFixed(1);

export function select(f: Filters, month = f.month): School[] {
  return db().schools.filter((s) => s.m === month && (!f.district || s.district === f.district) && (!f.block || s.block === f.block));
}

/**
 * Core KPI maths. Attendance % = attended / (enrolled x number of PBL sessions per student).
 * With no grade/subject filter that is attendance / (2 x enrollment), the same rule the source data uses.
 * Every school counts in the denominator, so schools that did not run PBL pull attendance down.
 */
export function summarize(rows: School[], grade?: string, subject?: string) {
  const gs = grade ? [Number(grade) - 6] : [0, 1, 2];
  const ss = subject ? [subject === "Science" ? 0 : 1] : [0, 1];
  let enrollment = 0, attendance = 0, capacity = 0;
  for (const s of rows) for (const g of gs) {
    enrollment += s.e[g];
    capacity += s.e[g] * ss.length;
    for (const k of ss) attendance += s.a[g * 2 + k];
  }
  const participating = rows.filter((s) => s.conducted).length;
  const evidenceSchools = rows.filter((s) => s.evidence).length;
  const participationPct = pct(participating, rows.length);
  const evidencePct = pct(evidenceSchools, rows.length);
  const attendancePct = pct(attendance, capacity);
  const composite = (participationPct + evidencePct + attendancePct) / 3;
  return { schools: rows.length, participating, evidenceSchools, enrollment, attendance, participationPct, evidencePct, attendancePct, composite, status: classify(composite) };
}
export type Summary = ReturnType<typeof summarize>;

export function weakest(s: Summary): string {
  const c: [string, number][] = [["Participation", s.participationPct], ["Evidence submission", s.evidencePct], ["Attendance", s.attendancePct]];
  c.sort((a, b) => a[1] - b[1]);
  return explain(c[0][0], c[0][1]);
}

export function previous(f: Filters): Summary | null {
  const i = MONTHS.indexOf(f.month);
  return i > 0 ? summarize(select(f, MONTHS[i - 1]), f.grade, f.subject) : null;
}

export function trend(f: Filters) {
  return MONTHS.map((m) => ({ month: m, ...summarize(select(f, m), f.grade, f.subject) }));
}

/** Groups schools by district or block, scores each group, and sorts weakest first. Tiny groups are skipped. */
export function rank(rows: School[], key: "district" | "block", grade?: string, subject?: string, minSchools = 3) {
  const groups = new Map<string, School[]>();
  for (const r of rows) groups.set(r[key], [...(groups.get(r[key]) ?? []), r]);
  return [...groups]
    .filter(([, v]) => v.length >= minSchools)
    .map(([name, v]) => { const s = summarize(v, grade, subject); return { name, ...s, why: weakest(s) }; })
    .sort((a, b) => a.composite - b.composite);
}

/** Structured discussion points for a monthly review. Built only from computed numbers. */
export function reviewSummary(f: Filters) {
  const rows = select(f);
  const cur = summarize(rows, f.grade, f.subject);
  const prev = previous(f);
  const districts = rank(rows, "district", f.grade, f.subject);
  const blocks = rank(rows, "block", f.grade, f.subject);
  const delta = (k: "participationPct" | "evidencePct" | "attendancePct", name: string) =>
    prev ? `${name} ${cur[k] >= prev[k] ? "rose" : "fell"} ${f1(Math.abs(cur[k] - prev[k]))} points to ${f1(cur[k])}%.` : `${name} is ${f1(cur[k])}% (no earlier month to compare).`;
  const flagged = districts.filter((d) => d.status === "At Risk" || d.status === "Critical").length;
  const best = districts[districts.length - 1], worst = districts[0];
  return {
    achievements: [
      `${cur.participating} of ${cur.schools} schools ran a PBL project (${f1(cur.participationPct)}%).`,
      ...(best ? [`${best.name} scores highest with an overall ${f1(best.composite)}% (${best.status}).`] : []),
    ],
    changes: [delta("participationPct", "Participation"), delta("evidencePct", "Evidence submission"), delta("attendancePct", "Attendance")],
    risks: [
      `Overall status is ${cur.status}. ${weakest(cur)}`,
      ...(districts.length ? [`${flagged} of ${districts.length} districts are At Risk or Critical.`] : []),
    ],
    priorities: [
      ...districts.slice(0, 3).map((d) => `District: ${d.name} (${f1(d.composite)}%, ${d.status}). ${d.why}`),
      ...blocks.slice(0, 3).map((b) => `Block: ${b.name} (${f1(b.composite)}%, ${b.status}). ${b.why}`),
    ],
    prompts: [
      `Attendance (${f1(cur.attendancePct)}%) trails participation (${f1(cur.participationPct)}%). What is keeping students from attending sessions that do run?`,
      ...(worst ? [`What support does ${worst.name} need first, given its weakest area?`] : []),
      `${cur.schools - cur.evidenceSchools} schools have no evidence. Who follows up with them before the next review?`,
    ],
  };
}
