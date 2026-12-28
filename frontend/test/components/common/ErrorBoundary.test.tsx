import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import ErrorBoundary from "../../../src/components/common/ErrorBoundary";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

function Failing(): never {
	throw new Error("Failed to render");
}

test("Shows an error when a view fails and recovers on navigation", () => {
	vi.spyOn(console, "error").mockImplementation(() => undefined);
	const { rerender } = render(
		<ErrorBoundary resetKey="/broken">
			<Failing />
		</ErrorBoundary>
	);

	expect(screen.getByRole("alert").textContent).toBe(
		"Näkymän näyttäminen epäonnistui."
	);
	expect(screen.getByRole("button", { name: "Etusivulle" })).toBeTruthy();

	rerender(
		<ErrorBoundary resetKey="/">
			<p>Home</p>
		</ErrorBoundary>
	);
	expect(screen.getByText("Home")).toBeTruthy();
	expect(screen.queryByRole("alert")).toBeNull();
});
