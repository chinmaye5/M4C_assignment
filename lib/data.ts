import fs from "fs";
import path from "path";

export type School = {
  m: string; code: string; name: string; district: string; block: string;
  conducted: boolean; evidence: boolean;
  e: number[]; // enrollment: Class 6, 7, 8
  a: number[]; // attendance: 6 Science, 6 Math, 7 Science, 7 Math, 8 Science, 8 Math
  enr: number; att: number;
};
type Row = Record<string, string>;
export type DB = { schools: School[]; finance: Row[]; perf: Row[]; media: Row[] };

let cache: DB | undefined;
export function db(): DB {
  if (!cache) cache = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "generated", "db.json"), "utf8"));
  return cache as DB;
}
export const MONTHS = ["2025-07", "2025-08", "2025-09"];
export const monthLabel = (m: string) => ({ "2025-07": "July 2025", "2025-08": "August 2025", "2025-09": "September 2025" } as Record<string, string>)[m] ?? m;
