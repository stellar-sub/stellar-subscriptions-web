import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import SubscriptionsError from "./error";

describe("SubscriptionsError", () => {
  it("shows the error message and calls reset on retry", () => {
    const reset = vi.fn();
    render(<SubscriptionsError error={new Error("RPC timed out")} reset={reset} />);

    expect(screen.getByRole("alert")).toHaveTextContent("RPC timed out");
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
