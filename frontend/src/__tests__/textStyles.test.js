import { textStyles } from "../components/AppText";

// Screens put these styles on plain <Text>, which has no font of its own: a style that sets
// a size but no family renders in the phone's system font instead of Inter.
describe("textStyles", () => {
  it.each(Object.entries(textStyles).filter(([, style]) => style.fontSize))("%s names its font", (_, style) => {
    expect(style.fontFamily).toEqual(expect.any(String));
  });
});
