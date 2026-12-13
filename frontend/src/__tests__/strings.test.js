import { t } from "../utils/strings";

describe("t", () => {
  it("fills placeholders", () => {
    expect(t("home.greeting", { name: "Asha" })).toBe("Hi, Asha");
  });

  it("picks singular or plural by count", () => {
    expect(t("count.referral", { count: 1 })).toBe("1 referral");
    expect(t("count.referral", { count: 4 })).toBe("4 referrals");
  });

  it("returns an unknown key as is", () => {
    expect(t("does.not.exist")).toBe("does.not.exist");
  });
});
