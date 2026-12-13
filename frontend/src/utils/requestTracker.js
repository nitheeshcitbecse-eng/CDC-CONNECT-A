// Race guard for async requests: only the most recently started request may "win".
// Without it, switching a filter (e.g. Pending -> Verified alumni) lets a slower, older
// response land last and show the wrong list.
//
//   const tracker = createRequestTracker();
//   const isLatest = tracker.begin();
//   const data = await load();
//   if (isLatest()) show(data);
export function createRequestTracker() {
  let latest = 0;
  return {
    // Starts a request; the returned function says whether it is still the newest one.
    begin() {
      const id = ++latest;
      return () => id === latest;
    },
    // Makes every request in flight stale (e.g. on unmount).
    invalidate() {
      latest += 1;
    },
    // A cheap token for "has anything started since?" checks (used by load-more).
    current() {
      return latest;
    },
  };
}
