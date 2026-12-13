import { extractInviteToken } from "../utils/invite";

describe("extractInviteToken", () => {
  const token = "AbC123_-xyz45678";

  it("reads web, app and Expo Go links", () => {
    expect(extractInviteToken(`https://cdc.example.edu/join/${token}`)).toBe(token);
    expect(extractInviteToken(`cdcconnect://join/${token}`)).toBe(token);
    expect(extractInviteToken(`exp://192.168.1.5:8081/--/join/${token}?x=1`)).toBe(token);
    expect(extractInviteToken(`  https://cdc.example.edu/join/${token}/  `)).toBe(token);
  });

  it("accepts a bare token", () => {
    expect(extractInviteToken(token)).toBe(token);
  });

  it("rejects anything else", () => {
    expect(extractInviteToken("")).toBeNull();
    expect(extractInviteToken("hello there")).toBeNull();
    expect(extractInviteToken("https://cdc.example.edu/register")).toBeNull();
  });
});
