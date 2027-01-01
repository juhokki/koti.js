import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import PullToRefresh from "../../src/components/PullToRefresh";

afterEach(cleanup);

function pull(element: HTMLElement) {
	fireEvent.touchStart(element, { touches: [{ clientY: 0 }] });
	// Not default prevented means that the browser can scroll.
	return !fireEvent.touchMove(element, { touches: [{ clientY: 50 }] });
}

test("Pulling inside a list that scrolls by itself does not refresh", () => {
	render(
		<>
			<PullToRefresh />
			<div data-testid="list" style={{ overflowY: "auto" }}>
				<p>Message</p>
			</div>
			<p>Page</p>
		</>
	);
	expect(pull(screen.getByText("Page"))).toBe(true);
	expect(pull(screen.getByText("Message"))).toBe(true);

	Object.defineProperty(screen.getByTestId("list"), "scrollHeight", {
		value: 500
	});
	expect(pull(screen.getByText("Message"))).toBe(false);
	expect(pull(screen.getByText("Page"))).toBe(true);
});
