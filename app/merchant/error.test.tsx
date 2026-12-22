import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import MerchantError from "./error";

describe("MerchantError", () => {
  it("shows the error message and calls reset on retry", () => {
    const reset = vi.fn();
    render(<MerchantError error={new Error("RPC timed out")} reset={reset} />);

    expect(screen.getByRole("alert")).toHaveTextContent("RPC timed out");
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
