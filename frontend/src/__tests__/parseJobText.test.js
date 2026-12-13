import { findDates, parseJobText } from "../utils/ocr/parseJobText";

const SAMPLE = `We are hiring at Nimbus Labs
Role: SDE 1 (Full-time)
Location: Bangalore
Eligibility: CSE, IT, AI & DS | Min CGPA 7.5
Graduating batch: 2026, 2027
Posted on 01/12/2026. Apply by 15 Dec 2026
Details: https://careers.nimbus.dev/sde-1.`;

describe("parseJobText", () => {
  it("extracts the main referral fields", () => {
    const f = parseJobText(SAMPLE);
    expect(f.role).toBe("SDE 1 (Full-time)");
    expect(f.company).toBe("Nimbus Labs");
    expect(f.location).toBe("Bengaluru");
    expect(f.job_type).toBe("full_time");
    expect(f.min_cgpa).toBe("7.5");
    expect(f.apply_by).toBe("2026-12-15");
    expect(f.jd_link).toBe("https://careers.nimbus.dev/sde-1");
    expect(f.branches).toEqual(["CSE", "IT", "AI & DS"]);
    expect(f.batches).toEqual([2026, 2027]);
    expect(f.notes).toContain("Nimbus Labs");
  });

  it("detects internships and leaves unknown fields empty", () => {
    const f = parseJobText("Data Analyst Internship\nRemote");
    expect(f.job_type).toBe("internship");
    expect(f.location).toBe("Remote");
    expect(f.apply_by).toBeUndefined();
    expect(f.min_cgpa).toBeUndefined();
  });

  it("reads on-device OCR output (one line per text block)", () => {
    // ML Kit / Vision return blocks; scanJobPost joins them with newlines.
    const lines = ["Now hiring at Corvex Systems", "Backend Developer", "Chennai | Contract", "Last date: 20/12/2026"];
    const f = parseJobText(lines.join("\n"));
    expect(f.company).toBe("Corvex Systems");
    expect(f.role).toBe("Backend Developer");
    expect(f.location).toBe("Chennai");
    expect(f.job_type).toBe("contract");
    expect(f.apply_by).toBe("2026-12-20");
  });

  it("ignores impossible dates", () => {
    expect(findDates("31/02/2026 and Mar 3, 2027").map((d) => d.value)).toEqual(["2027-03-03"]);
  });
});
