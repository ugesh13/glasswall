import { describe, expect, it } from "vitest";
import { csvRows, summarise } from "../../scripts/lib/real-data";

const HEAD = "\uFEFFComplaint ID,Category,Sub Category,Grievance Date,Ward Name,Grievance Status,Staff Remarks,Staff Name,Rating\n";
const chunks = async function* (text: string, size: number) { for (let i = 0; i < text.length; i += size) yield Buffer.from(text).subarray(i, i + size); };
const read = async (text: string, size = 7) => { const rows: string[][] = []; for await (const r of csvRows(chunks(text, size))) rows.push(r); return rows; };

describe("reading the public export", () => {
  it("keeps commas, quotes and line breaks inside quoted fields, wherever a chunk ends", async () => {
    for (const size of [1, 2, 3, 100]) expect(await read('a,"b, ""c""\nd",e\r\nf,,g', size)).toEqual([["a", 'b, "c"\nd', "e"], ["f", "", "g"]]);
  });

  it("counts per ward, category and year, and keeps no staff name or remark", async () => {
    const s = await summarise(chunks(HEAD + [
      '1,Electrical,x,2025-03-01 10:00,Ward  A,Closed,"done, by me",Staff Person,1',
      "2,Electrical,x,2025-04-01 10:00,Ward A,Resolved,ok,Staff Person,5",
      "3,Electrical,x,2025-05-01 10:00,Ward A,ReOpen,ok,Staff Person,1",
      "4,Electrical,x,2025-06-01 10:00,Ward A,Closed,ok,Staff Person,",
      "5,Electrical,x,1900-01-01 00:00,Ward A,Closed,ok,Staff Person,2",
      "6,Electrical,x,2024-06-01 10:00,,Closed,ok,Staff Person,2",
    ].join("\n"), 11));
    // A rating on a case that is open again is not a rating of a closed case.
    expect(s.stats).toEqual([{ ward: "Ward A", category: "Electrical", year: 2025, filed: 4, closed: 3, rated: 2, one_star: 1, reopened: 1 }]);
    expect({ rows: s.rows, dropped: s.dropped, from: s.from, to: s.to }).toEqual({ rows: 6, dropped: 2, from: "2025-03-01", to: "2025-06-01" });
    expect(JSON.stringify(s)).not.toContain("Staff");
  });

  it("stops when the export has lost a column", async () => {
    await expect(summarise(chunks("Category,Ward Name\na,b\n", 5))).rejects.toThrow("Grievance Date");
  });
});
