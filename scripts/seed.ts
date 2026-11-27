// Reads the CSVs in /data, validates them, and writes one normalized JSON "database" file.
import fs from "fs";
import path from "path";
import Papa from "papaparse";

const D = path.join(process.cwd(), "data");
const rows = (f: string) => Papa.parse<string[]>(fs.readFileSync(path.join(D, f), "utf8"), { skipEmptyLines: true }).data.slice(1);
const objs = (f: string) => Papa.parse<Record<string, string>>(fs.readFileSync(path.join(D, f), "utf8"), { header: true, skipEmptyLines: true }).data;

const schools: unknown[] = [];
for (const m of ["July", "August", "September"]) {
  for (const r of rows(`pbl/PBL_School_Response_Data_${m}_2025.csv`)) {
    // Column positions: 0 month, 2 name, 3 code, 4 district, 5 block, 6 conducted, 7 evidence,
    // 10/13/16 enrollment of Class 6/7/8, 11,12 / 14,15 / 17,18 = Science, Math attendance per class, 19 total enrollment, 20 total attendance
    const nums = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map((i) => Number(r[i]));
    if (r.length < 23 || nums.some(Number.isNaN)) throw new Error(`Bad row in ${m}: ${r.join(",").slice(0, 80)}`);
    schools.push({
      m: r[0], code: r[3], name: r[2], district: r[4], block: r[5],
      conducted: r[6] === "Yes", evidence: r[7] === "Yes",
      e: [nums[0], nums[3], nums[6]],                         // enrollment Class 6, 7, 8
      a: [nums[1], nums[2], nums[4], nums[5], nums[7], nums[8]], // attendance 6S, 6M, 7S, 7M, 8S, 8M
      enr: nums[9], att: nums[10],
    });
  }
}
const db = {
  schools,
  finance: objs("grant/01_Grant_Profile_and_Finance.csv"),
  perf: objs("grant/02_Grant_Performance_and_Report_Material.csv"),
  media: objs("grant/03_Evidence_and_Media_Index.csv"),
};
fs.mkdirSync(path.join(D, "generated"), { recursive: true });
fs.writeFileSync(path.join(D, "generated", "db.json"), JSON.stringify(db));
console.log(`Seeded ${schools.length} school-month rows, ${db.finance.length} finance rows, ${db.perf.length} grant-month rows, ${db.media.length} media records.`);
