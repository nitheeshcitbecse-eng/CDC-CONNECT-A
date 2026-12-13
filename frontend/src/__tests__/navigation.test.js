// Role guards, end to end: the real src/routes tree with a mocked session.
import { renderRouter, screen } from "expo-router/testing-library";

let mockUser = null;

jest.mock("../context/AuthContext", () => ({
  AuthProvider: ({ children }) => children,
  homeFor: (user) => (user?.role === "cdc" ? "/cdc" : "/home"),
  useAuth: () => ({
    user: mockUser,
    booting: false,
    isCdc: mockUser?.role === "cdc",
    isVerified: mockUser?.status === "verified",
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
    refreshUser: jest.fn(async () => mockUser),
    setUser: jest.fn(),
  }),
}));
jest.mock("expo-font", () => ({ useFonts: () => [true, null] }));
jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: () => Promise.resolve(), hideAsync: () => Promise.resolve() }));

// Requests fail fast (no EXPO_PUBLIC_API_URL in tests); screens show their error state.
const ALUMNI = { id: 2, role: "alumni", status: "verified", name: "Asha K", email: "a@x.co", batch: 2022, branch: "CSE" };
const CDC = { id: 1, role: "cdc", status: "verified", name: "CDC Placement Cell", email: "cdc@x.edu" };

const open = (initialUrl) => renderRouter("./src/routes", { initialUrl });

describe("role guards", () => {
  it("sends a signed-out user to sign in", async () => {
    mockUser = null;
    await open("/");
    expect(screen).toHavePathname("/login");
  });

  it("keeps a signed-out user out of authed screens", async () => {
    mockUser = null;
    await open("/cdc/alumni");
    expect(screen).toHavePathname("/login");
  });

  it("opens the invite deep link for a signed-out user", async () => {
    mockUser = null;
    await open("/join/AbC123_-xyz45678");
    expect(screen).toHavePathname("/join/AbC123_-xyz45678");
  });

  it("lands alumni on their home", async () => {
    mockUser = ALUMNI;
    await open("/");
    expect(screen).toHavePathname("/home");
  });

  it("keeps alumni out of CDC screens", async () => {
    mockUser = ALUMNI;
    await open("/cdc/alumni");
    expect(screen).toHavePathname("/home");
  });

  it("lands the CDC on the referrals dashboard", async () => {
    mockUser = CDC;
    await open("/");
    expect(screen).toHavePathname("/cdc");
  });

  it("keeps the CDC out of alumni screens", async () => {
    mockUser = CDC;
    await open("/referrals/new");
    expect(screen).toHavePathname("/cdc");
  });

  it("keeps signed-in users off the sign-in screen", async () => {
    mockUser = ALUMNI;
    await open("/login");
    expect(screen).toHavePathname("/home");
  });
});
