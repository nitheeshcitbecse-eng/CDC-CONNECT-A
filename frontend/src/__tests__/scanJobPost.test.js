import { mergeScannedFields } from "../utils/ocr/scanJobPost";

jest.mock("expo-image-picker", () => ({}));

describe("mergeScannedFields", () => {
  const form = { company: "Typed Co", role: "", job_type: "full_time", branches: [], batches: [2027], notes: "" };
  const scanned = { company: "Scanned Co", role: "SDE", job_type: "internship", branches: ["CSE"], batches: [2026], notes: "text", extra: "x" };

  it("fills only empty fields on a new referral, and replaces the default job type", () => {
    expect(mergeScannedFields(form, scanned)).toEqual({
      company: "Typed Co",
      role: "SDE",
      job_type: "internship",
      branches: ["CSE"],
      batches: [2027],
      notes: "text",
    });
  });

  it("keeps the saved job type when editing", () => {
    expect(mergeScannedFields(form, scanned, { editing: true }).job_type).toBe("full_time");
  });
});
