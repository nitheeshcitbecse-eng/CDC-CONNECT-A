import { act, renderHook, waitFor } from "@testing-library/react-native";
import { useAsync } from "../hooks/useAsync";

jest.mock("expo-router", () => ({ useFocusEffect: jest.fn() }));

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useAsync", () => {
  it("loads data on mount", async () => {
    const request = deferred();
    const { result } = await renderHook(() => useAsync(() => request.promise, []));
    expect(result.current.loading).toBe(true);
    await act(async () => {
      request.resolve([1, 2]);
    });
    await waitFor(() => expect(result.current.data).toEqual([1, 2]));
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("never lets a slow, older response overwrite a newer one", async () => {
    const requests = { pending: deferred(), verified: deferred() };
    const { result, rerender } = await renderHook(({ status }) => useAsync(() => requests[status].promise, [status]), {
      initialProps: { status: "pending" },
    });

    await rerender({ status: "verified" }); // switch tabs before "pending" answers

    await act(async () => {
      requests.verified.resolve(["verified alumnus"]);
    });
    await act(async () => {
      requests.pending.resolve(["pending alumnus"]);
    });

    expect(result.current.data).toEqual(["verified alumnus"]);
    expect(result.current.loading).toBe(false);
  });

  it("ignores an error from a superseded request", async () => {
    const requests = { a: deferred(), b: deferred() };
    const { result, rerender } = await renderHook(({ key }) => useAsync(() => requests[key].promise, [key]), {
      initialProps: { key: "a" },
    });
    await rerender({ key: "b" });
    await act(async () => {
      requests.b.resolve("fresh");
    });
    await act(async () => {
      requests.a.reject(new Error("old failure"));
    });
    expect(result.current.data).toBe("fresh");
    expect(result.current.error).toBeNull();
  });

  it("setData updates the loaded data in place", async () => {
    const { result } = await renderHook(() => useAsync(() => Promise.resolve([{ id: 1 }, { id: 2 }]), []));
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    await act(() => result.current.setData((list) => list.filter((x) => x.id !== 1)));
    expect(result.current.data).toEqual([{ id: 2 }]);
  });
});
