import { createRequestTracker } from "../utils/requestTracker";

// A promise we resolve by hand, to control which response "arrives" first.
function deferred() {
  let resolve;
  const promise = new Promise((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe("createRequestTracker", () => {
  it("only lets the newest request win, even when an older one answers last", async () => {
    const tracker = createRequestTracker();
    let shown = null;
    const load = async (request) => {
      const isLatest = tracker.begin();
      const data = await request.promise;
      if (isLatest()) shown = data;
    };

    const pending = deferred(); // slow: "Pending" tab
    const verified = deferred(); // fast: "Verified" tab
    const first = load(pending);
    const second = load(verified);

    verified.resolve(["verified alumnus"]);
    await second;
    pending.resolve(["pending alumnus"]); // the stale answer lands last
    await first;

    expect(shown).toEqual(["verified alumnus"]);
  });

  it("invalidate() makes every request in flight stale", () => {
    const tracker = createRequestTracker();
    const isLatest = tracker.begin();
    expect(isLatest()).toBe(true);
    tracker.invalidate();
    expect(isLatest()).toBe(false);
  });

  it("current() changes whenever a request starts", () => {
    const tracker = createRequestTracker();
    const before = tracker.current();
    tracker.begin();
    expect(tracker.current()).not.toBe(before);
  });
});
