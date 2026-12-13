import {
  batchRange,
  formatDate,
  initials,
  parseDate,
  plural,
  referralStatus,
  relativeDay,
  shortDate,
  telLink,
  toISODate,
} from "../utils/format";

describe("format", () => {
  it("formats ISO dates without time-zone shifts", () => {
    expect(formatDate("2026-12-18")).toBe("18 Dec 2026");
    expect(toISODate("2026-01-05")).toBe("2026-01-05");
    expect(parseDate("2026-03-01").getDate()).toBe(1);
    expect(parseDate("not a date")).toBeNull();
    expect(formatDate(null)).toBe("");
  });

  it("gives relative days", () => {
    const now = new Date(2026, 11, 10, 15, 0);
    expect(relativeDay("2026-12-10T03:00:00", now)).toBe("Today");
    expect(relativeDay("2026-12-09", now)).toBe("Yesterday");
    expect(relativeDay("2026-12-02", now)).toBe("2 Dec");
    expect(shortDate("2026-12-02")).toBe("2 Dec");
  });

  it("builds initials, ranges and plurals", () => {
    expect(initials("Arjun R")).toBe("AR");
    expect(initials("priya")).toBe("PR");
    expect(initials("")).toBe("?");
    expect(batchRange(2022, 2025)).toBe("2022–2025 batch");
    expect(batchRange(2024, 2024)).toBe("2024 batch");
    expect(plural(1, "referral")).toBe("1 referral");
    expect(plural(3, "referral")).toBe("3 referrals");
  });

  it("labels referral status", () => {
    expect(referralStatus({ status: "active", is_expired: false })).toEqual({ key: "active", tone: "green" });
    expect(referralStatus({ status: "active", is_expired: true }).key).toBe("expired");
    expect(referralStatus({ status: "closed", is_expired: true }).key).toBe("closed");
  });

  it("builds tel links from formatted numbers", () => {
    expect(telLink("+91 98765-43210")).toBe("tel:+919876543210");
  });
});
