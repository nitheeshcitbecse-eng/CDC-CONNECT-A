// jest.mock calls are hoisted above this import.
import { safeFilename, shareCsv, withBom } from "../utils/exportCsv";

const mockWritten = [];

jest.mock("expo-file-system", () => ({
  Paths: { cache: "file:///cache" },
  File: jest.fn().mockImplementation((dir, name) => ({
    uri: `${dir}/${name}`,
    exists: false,
    delete: jest.fn(),
    create: jest.fn(),
    write: jest.fn(async (text) => mockWritten.push(text)),
  })),
}));
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

describe("exportCsv", () => {
  beforeEach(() => {
    mockWritten.length = 0;
  });

  it("adds the byte-order mark Excel needs, once", () => {
    expect(withBom("Name\nAsha")).toBe("\uFEFFName\nAsha");
    expect(withBom("\uFEFFName")).toBe("\uFEFFName");
    expect(withBom(undefined)).toBe("\uFEFF");
  });

  it("writes the shared file with the byte-order mark", async () => {
    const uri = await shareCsv("Name\nமீனா", "applicants.csv", "Share");
    expect(mockWritten).toEqual(["\uFEFFName\nமீனா"]);
    expect(uri).toBe("file:///cache/applicants.csv");
  });

  it("keeps file names safe", () => {
    expect(safeFilename("../a b.csv")).toBe("..-a-b.csv");
    expect(safeFilename("", "x.csv")).toBe("x.csv");
  });
});
