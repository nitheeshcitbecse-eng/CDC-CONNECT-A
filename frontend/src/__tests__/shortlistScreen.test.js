// The CDC's AI shortlist screen: ranked cards, notes, the collapsed rejected list, Retry, and polling.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { openingsApi } from "../api/openings";
import ShortlistScreen from "../pages/cdc/ShortlistScreen";

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({ id: "7" }),
  useFocusEffect: jest.fn(),
  router: { canGoBack: () => true, back: jest.fn(), replace: jest.fn() },
}));
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
jest.mock("../api/openings", () => ({ openingsApi: { shortlist: jest.fn(), rescore: jest.fn() } }));
const mockToast = { info: jest.fn(), error: jest.fn(), success: jest.fn() };
jest.mock("../context/ToastContext", () => ({ useToast: () => mockToast }));

const candidate = (n, overrides = {}) => ({
  application_id: n,
  rank: n,
  name: `Alum ${n}`,
  email: `alum${n}@example.com`,
  phone: "+91 90000 00001",
  current_company: "Nimbus Labs",
  final_score: 90 - n,
  skill_match_score: 85,
  experience_relevance_score: 70,
  matched_skills: ["Python"],
  missing_skills: ["SQL"],
  reason: "Builds Python APIs in production.",
  applied_at: "2026-12-16T10:00:00Z",
  ...overrides,
});

function payload({ shortlist = [candidate(1)], rejected = [], pending = 0, processing = 0, failed = 0 } = {}) {
  const scored = shortlist.length + rejected.length;
  return {
    opening: { id: 7, company: "XYZ", role: "ML Engineer", shortlist_size: 3, required_skills: ["Python", "SQL"] },
    stats: { total: scored + pending + processing + failed, scored, pending, processing, failed, without_resume: 0 },
    min_skill_score: 60,
    shortlist,
    rejected_overqualified: rejected,
    below_threshold_count: 0,
    last_error: failed ? "AI scoring is not set up: add GROQ_API_KEY to the backend .env and restart the server." : null,
  };
}

// The first render loads the whole screen; the full suite runs in parallel and can be slow on a laptop.
jest.setTimeout(20000);
const SLOW = { timeout: 5000 };

beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

it("shows ranked cards, the short-list note and a collapsed rejected section", async () => {
  const { rank, ...overqualified } = candidate(9, { name: "Star Engineer" });
  openingsApi.shortlist.mockResolvedValue(payload({ shortlist: [candidate(1)], rejected: [overqualified] }));
  await render(<ShortlistScreen />);

  expect(await screen.findByText("Alum 1", {}, SLOW)).toBeTruthy();
  expect(screen.getByText("#1")).toBeTruthy();
  expect(screen.getByLabelText("Score 89 out of 100")).toBeTruthy();
  expect(screen.getByLabelText("Missing SQL")).toBeTruthy();
  expect(screen.getByText("2 applied · 2 scored")).toBeTruthy();
  expect(screen.getByText("Only 1 applicant met the skill bar (60/100).")).toBeTruthy();
  expect(screen.queryByText("Retry failed")).toBeNull();

  expect(screen.queryByText("Star Engineer")).toBeNull();
  await fireEvent.press(screen.getByText("Rejected – current company much stronger (1)"));
  expect(screen.getByText("Star Engineer")).toBeTruthy();
  expect(rank).toBe(9);
});

it("polls every 8 seconds while scoring and stops when it is done", async () => {
  jest.useFakeTimers();
  openingsApi.shortlist
    .mockResolvedValueOnce(payload({ shortlist: [], processing: 1 }))
    .mockResolvedValueOnce(payload({ shortlist: [candidate(1)] }));
  await render(<ShortlistScreen />);
  await waitFor(() => expect(screen.getByText("Scoring resumes. This page updates by itself.")).toBeTruthy(), SLOW);
  expect(openingsApi.shortlist).toHaveBeenCalledTimes(1);

  await act(async () => {
    jest.advanceTimersByTime(8000);
  });
  await waitFor(() => expect(screen.getByText("Alum 1")).toBeTruthy());
  expect(openingsApi.shortlist).toHaveBeenCalledTimes(2);

  await act(async () => {
    jest.advanceTimersByTime(24000);
  });
  expect(openingsApi.shortlist).toHaveBeenCalledTimes(2);
});

it("offers Retry only when something failed, and re-queues them", async () => {
  openingsApi.shortlist
    .mockResolvedValueOnce(payload({ shortlist: [], failed: 2 }))
    .mockResolvedValue(payload({ shortlist: [], pending: 2 }));
  openingsApi.rescore.mockResolvedValue({ queued: 2 });
  await render(<ShortlistScreen />);

  const retry = await screen.findByText("Retry failed", {}, SLOW);
  expect(screen.getByText(/GROQ_API_KEY/)).toBeTruthy();
  await fireEvent.press(retry);
  await waitFor(() => expect(openingsApi.rescore).toHaveBeenCalledWith("7"));
  await waitFor(() => expect(mockToast.info).toHaveBeenCalledWith("Scoring 2 resumes again."));
  await waitFor(() => expect(screen.queryByText("Retry failed")).toBeNull());
  expect(screen.getByText("2 applied · 0 scored · 2 processing")).toBeTruthy();
});

it("waits for scoring to finish before saying too few met the skill bar", async () => {
  openingsApi.shortlist.mockResolvedValue(payload({ shortlist: [candidate(1)], processing: 1 }));
  await render(<ShortlistScreen />);
  expect(await screen.findByText("Alum 1", {}, SLOW)).toBeTruthy();
  expect(screen.getByText("Scoring resumes. This page updates by itself.")).toBeTruthy();
  expect(screen.queryByText(/met the skill bar/)).toBeNull();
});

it("shows the empty state before anyone applies", async () => {
  openingsApi.shortlist.mockResolvedValue(payload({ shortlist: [] }));
  await render(<ShortlistScreen />);
  expect(await screen.findByText("No applications yet", {}, SLOW)).toBeTruthy();
});
