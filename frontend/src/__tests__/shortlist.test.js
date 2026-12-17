import { addSkills, checkResumeFile, formatFileSize, isScoring, resumeUpload, scoreTone } from "../utils/shortlist";

describe("addSkills", () => {
  it("trims, splits on commas and skips duplicates in any case", () => {
    expect(addSkills([], "  Python  ")).toEqual(["Python"]);
    expect(addSkills(["Python"], "python, SQL ,, Machine   learning")).toEqual(["Python", "SQL", "Machine learning"]);
  });

  it("returns the same list when nothing is added", () => {
    const list = ["Python"];
    expect(addSkills(list, " ")).toBe(list);
    expect(addSkills(list, "PYTHON")).toBe(list);
  });

  it("stops at 30 skills", () => {
    const thirty = Array.from({ length: 30 }, (_, i) => `Skill ${i}`);
    expect(addSkills(thirty, "One more")).toBe(thirty);
  });
});

describe("checkResumeFile", () => {
  it("accepts a PDF under the limit", () => {
    expect(checkResumeFile({ name: "cv.pdf", mimeType: "application/pdf", size: 300 * 1024 })).toBeNull();
    expect(checkResumeFile({ name: "CV.PDF", size: 1000 })).toBeNull(); // no MIME type: the name decides
  });

  it("refuses other files and big ones", () => {
    expect(checkResumeFile({ name: "cv.docx", mimeType: "application/msword" })).toBe("apply.notPdf");
    expect(checkResumeFile({ name: "cv.pdf", mimeType: "application/pdf", size: 6 * 1024 * 1024 }, 5)).toBe(
      "apply.tooLarge",
    );
    expect(checkResumeFile(null)).toBe("apply.pickFailed");
  });
});

describe("resumeUpload", () => {
  it("sends uri, name and PDF type on a phone, and the File on the web", () => {
    expect(resumeUpload({ uri: "file:///cv.pdf", name: "cv.pdf", mimeType: "application/pdf" })).toEqual({
      uri: "file:///cv.pdf",
      name: "cv.pdf",
      type: "application/pdf",
    });
    const file = { name: "cv.pdf" };
    expect(resumeUpload({ uri: "blob:x", name: "cv.pdf", file })).toBe(file);
  });
});

describe("shortlist helpers", () => {
  it("polls only while resumes are pending or processing", () => {
    expect(isScoring({ pending: 1, processing: 0 })).toBe(true);
    expect(isScoring({ pending: 0, processing: 2 })).toBe(true);
    expect(isScoring({ pending: 0, processing: 0, failed: 3 })).toBe(false);
    expect(isScoring(null)).toBe(false);
  });

  it("colours scores green from 80, amber from 60, red below", () => {
    expect(scoreTone(80)).toBe("green");
    expect(scoreTone(79)).toBe("amber");
    expect(scoreTone(60)).toBe("amber");
    expect(scoreTone(59)).toBe("red");
  });

  it("formats file sizes", () => {
    expect(formatFileSize(300 * 1024)).toBe("300 KB");
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe("1.5 MB");
    expect(formatFileSize(undefined)).toBe("");
  });
});
