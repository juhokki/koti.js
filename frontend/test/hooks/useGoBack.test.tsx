import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { BrowserRouter, Link, useLocation } from "react-router-dom";
import useGoBack from "../../src/hooks/useGoBack";

function Page() {
	const { pathname } = useLocation();
	const goBack = useGoBack();

	return (
		<>
			<p>{pathname}</p>
			<Link to="/list">List</Link>
			<Link to="/item">Item</Link>
			<Link to="/delete">Delete</Link>
			<button
				onClick={() => {
					goBack("/fallback");
				}}
			>
				Back
			</button>
			<button
				onClick={() => {
					goBack("/fallback", 2);
				}}
			>
				Back twice
			</button>
		</>
	);
}

beforeEach(() => {
	// A page opened directly has no state of the router.
	window.history.replaceState(null, "", "/start");
	render(
		<BrowserRouter>
			<Page />
		</BrowserRouter>
	);
});

afterEach(cleanup);

const click = (text: string) => {
	fireEvent.click(screen.getByText(text));
};

test("Goes back to the previous screen", async () => {
	click("List");
	click("Item");
	expect(screen.getByText("/item")).toBeTruthy();

	click("Back");
	expect(await screen.findByText("/list")).toBeTruthy();
	click("Back");
	expect(await screen.findByText("/start")).toBeTruthy();
});

test("Goes back several screens", async () => {
	click("List");
	click("Item");
	click("Delete");

	click("Back twice");
	expect(await screen.findByText("/list")).toBeTruthy();
});

test("Replaces the screen with the fallback when there are too few screens", () => {
	const { length } = window.history;
	click("Back");
	expect(screen.getByText("/fallback")).toBeTruthy();
	expect(window.history.length).toBe(length);

	click("Item");
	click("Back twice");
	expect(screen.getByText("/fallback")).toBeTruthy();
});
