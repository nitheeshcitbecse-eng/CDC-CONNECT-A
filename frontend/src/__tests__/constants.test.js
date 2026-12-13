import { ALUMNI_BATCHES, alumniBatchOptions } from "../utils/constants";

describe("alumniBatchOptions", () => {
  it("lists the recent batches", () => {
    expect(alumniBatchOptions(ALUMNI_BATCHES[0]).map((o) => o.value)).toEqual(ALUMNI_BATCHES);
    expect(alumniBatchOptions("").map((o) => o.value)).toEqual(ALUMNI_BATCHES);
  });

  it("keeps a saved batch that is older than the list", () => {
    const old = ALUMNI_BATCHES[ALUMNI_BATCHES.length - 1] - 5;
    const options = alumniBatchOptions(old);
    expect(options[options.length - 1]).toEqual({ value: old, label: String(old) });
  });
});
