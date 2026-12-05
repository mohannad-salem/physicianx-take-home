import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import Home from "@/app/page";

describe("home page", () => {
  beforeEach(() => {
    document.documentElement.dataset.theme = "dark";
    localStorage.clear();
  });

  it("renders the upload screen without any API key", () => {
    expect(process.env.GEMINI_API_KEY).toBeUndefined();
    render(<Home />);
    expect(screen.getByText("Your profile")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Start with your CV" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose a file" })).toBeInTheDocument();
  });

  it("the theme button switches between dark and light and remembers it", async () => {
    render(<Home />);
    const button = screen.getByRole("button", { name: "Switch light or dark" });
    expect(button).toHaveTextContent("Light");
    fireEvent.click(button);
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem("theme")).toBe("light");
    await waitFor(() => expect(button).toHaveTextContent("Dark"));
    fireEvent.click(button);
    expect(document.documentElement.dataset.theme).toBe("dark");
    await waitFor(() => expect(button).toHaveTextContent("Light"));
  });
});
