import { db, MONTHS, monthLabel } from "../lib/data";
import { f1, previous, rank, reviewSummary, select, summarize, trend, Filters, Summary } from "../lib/metrics";
import { slug, THRESHOLDS, Status } from "../lib/risk";

export const dynamic = "force-dynamic";
type Params = Record<string, string | undefined>;

const Badge = ({ s }: { s: Status }) => <span className={`badge ${slug(s)}`}>{s}</span>;

function Delta({ cur, prev, unit = " pts" }: { cur: number; prev?: number; unit?: string }) {
  if (prev === undefined) return <span className="d flat">No earlier month</span>;
  const d = cur - prev;
  if (Math.abs(d) < 0.05) return <span className="d flat">No change vs last month</span>;
  return <span className={`d ${d > 0 ? "up" : "down"}`}>{d > 0 ? "▲" : "▼"} {f1(Math.abs(d))}{unit} vs last month</span>;
}

function Kpi({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return <div className="kpi"><div className="v">{value}</div><div className="l">{label}</div>{children}</div>;
}

type Row = ReturnType<typeof rank>[number];
function Geo({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <div className="panel">
      <h3>{title}</h3>
      <table>
        <thead><tr><th>Name</th><th className="n">Schools</th><th className="n">Particip.</th><th className="n">Evidence</th><th className="n">Attend.</th><th>Status and reason</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <td>{r.name}</td><td className="n">{r.schools}</td><td className="n">{f1(r.participationPct)}%</td>
              <td className="n">{f1(r.evidencePct)}%</td><td className="n">{f1(r.attendancePct)}%</td>
              <td><Badge s={r.status} /><div className="why">{r.why}</div></td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={6}>No group has enough schools to rank.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export default function Page({ searchParams }: { searchParams: Params }) {
  const f: Filters = {
    month: MONTHS.includes(searchParams.month ?? "") ? (searchParams.month as string) : MONTHS[2],
    district: searchParams.district || undefined,
    block: searchParams.district ? searchParams.block || undefined : undefined,
    grade: searchParams.grade || undefined,
    subject: searchParams.subject || undefined,
  };
  const all = db().schools;
  const districts = [...new Set(all.map((s) => s.district))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const blocks = f.district ? [...new Set(all.filter((s) => s.district === f.district).map((s) => s.block))].sort() : [];

  const rows = select(f);
  const cur: Summary = summarize(rows, f.grade, f.subject);
  const prev = previous(f) ?? undefined;
  const dRank = rank(rows, "district", f.grade, f.subject);
  const bRank = rank(rows, "block", f.grade, f.subject);
  const review = reviewSummary(f);
  const t = trend(f);
  const best = (r: Row[]) => r.slice(-5).reverse();
  const scope = [f.district ?? "All districts", f.block, f.grade && `Class ${f.grade}`, f.subject].filter(Boolean).join(" · ");

  return (
    <>
      <h1>Monthly program review</h1>
      <p className="sub">{monthLabel(f.month)} · {scope}. Every number below is calculated by code from the school responses. Risk labels use fixed thresholds: On Track {THRESHOLDS.onTrack}% and above, Behind {THRESHOLDS.behind}% to {THRESHOLDS.onTrack}%, At Risk {THRESHOLDS.atRisk}% to {THRESHOLDS.behind}%, Critical below {THRESHOLDS.atRisk}%.</p>

      <form className="filters" method="get">
        <label>Reporting month<select name="month" defaultValue={f.month}>{MONTHS.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select></label>
        <label>District<select name="district" defaultValue={f.district ?? ""}><option value="">All districts</option>{districts.map((d) => <option key={d}>{d}</option>)}</select></label>
        <label>Block<select name="block" defaultValue={f.block ?? ""} disabled={!f.district}><option value="">{f.district ? "All blocks" : "Pick a district, then apply"}</option>{blocks.map((b) => <option key={b}>{b}</option>)}</select></label>
        <label>Grade<select name="grade" defaultValue={f.grade ?? ""}><option value="">Classes 6 to 8</option>{["6", "7", "8"].map((g) => <option key={g} value={g}>Class {g}</option>)}</select></label>
        <label>Subject<select name="subject" defaultValue={f.subject ?? ""}><option value="">Science and Math</option>{["Science", "Math"].map((s) => <option key={s}>{s}</option>)}</select></label>
        <button type="submit">Apply filters</button><a className="btn ghost" href="/">Reset</a>
      </form>

      <section className="kpis" aria-label="Key numbers">
        <Kpi label="Total schools" value={cur.schools.toLocaleString("en-IN")} />
        <Kpi label="Participating schools" value={cur.participating.toLocaleString("en-IN")}><Delta cur={cur.participating} prev={prev?.participating} unit=" schools" /></Kpi>
        <Kpi label="Participation" value={`${f1(cur.participationPct)}%`}><Delta cur={cur.participationPct} prev={prev?.participationPct} /></Kpi>
        <Kpi label="Evidence submission" value={`${f1(cur.evidencePct)}%`}><Delta cur={cur.evidencePct} prev={prev?.evidencePct} /></Kpi>
        <Kpi label="Total enrollment" value={cur.enrollment.toLocaleString("en-IN")} />
        <Kpi label="Attendance (student sessions)" value={cur.attendance.toLocaleString("en-IN")}><Delta cur={cur.attendance} prev={prev?.attendance} unit="" /></Kpi>
        <Kpi label="Attendance rate" value={`${f1(cur.attendancePct)}%`}><Delta cur={cur.attendancePct} prev={prev?.attendancePct} /></Kpi>
        <Kpi label="Overall status" value={cur.status}><span className="note">Average of the three rates: {f1(cur.composite)}%</span></Kpi>
      </section>

      <h2>Three-month trend</h2>
      <div className="panel">
        <table>
          <thead><tr><th>Month</th><th>Participation</th><th>Evidence submission</th><th>Attendance rate</th><th>Overall</th></tr></thead>
          <tbody>{t.map((x) => (
            <tr key={x.month}><td>{monthLabel(x.month)}</td>
              {[x.participationPct, x.evidencePct, x.attendancePct].map((v, i) => <td key={i}>{f1(v)}%<div className="bar"><i style={{ width: `${Math.min(v, 100)}%` }} /></div></td>)}
              <td><Badge s={x.status} /></td></tr>
          ))}</tbody>
        </table>
      </div>

      {!f.district && (<>
        <h2>Districts</h2>
        <div className="two"><Geo title="Needs follow-up first" rows={dRank.slice(0, 5)} /><Geo title="Highest performing" rows={best(dRank)} /></div>
      </>)}
      <h2>Blocks{f.district ? ` in ${f.district}` : ""}</h2>
      <p className="note">Groups with fewer than 3 schools are not ranked.</p>
      <div className="two"><Geo title="Needs follow-up first" rows={bRank.slice(0, 5)} /><Geo title="Highest performing" rows={best(bRank)} /></div>

      <h2>Review meeting summary</h2>
      <div className="two">
        {([["Achievements", review.achievements], ["Changes since last month", review.changes], ["Risks", review.risks], ["Priority geographies", review.priorities], ["Discussion points", review.prompts]] as [string, string[]][]).map(([h, items]) => (
          <div className="panel" key={h}><h3>{h}</h3><ul className="plain">{items.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
        ))}
      </div>
    </>
  );
}
