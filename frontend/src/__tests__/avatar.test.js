import { act, fireEvent, render, screen } from "@testing-library/react-native";
import Avatar from "../components/Avatar";

describe("Avatar", () => {
  it("shows a newly uploaded photo after the previous one failed to load", async () => {
    await render(<Avatar name="Asha K" src="https://cdn.example.com/old.jpg" />);
    await act(async () => fireEvent(screen.getByLabelText("Asha K"), "error"));
    // The initials replace the broken photo (they are hidden from screen readers).
    expect(screen.getByText("AK", { includeHiddenElements: true })).toBeTruthy();

    await screen.rerender(<Avatar name="Asha K" src="https://cdn.example.com/new.jpg" />);
    expect(screen.getByLabelText("Asha K").props.source).toEqual({ uri: "https://cdn.example.com/new.jpg" });
  });
});
