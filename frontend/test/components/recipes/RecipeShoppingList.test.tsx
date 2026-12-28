import { vi, it, expect, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { setLanguage } from "../../../src/i18n";
import RecipeShoppingList from "../../../src/components/recipes/RecipeShoppingList";

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const recipe = {
	id: "1",
	title: "Pancakes",
	ingredients: [
		{ amount: "2", unit: "deciliter", name: "flour" },
		{ amount: "1", unit: "piece", name: "egg" }
	],
	steps: ["Mix"],
	owner: "alice"
};

const mockAppendItems = vi.hoisted(() => vi.fn());

vi.mock("../../../src/api/RecipesApi", () => ({
	default: { getRecipe: () => Promise.resolve(recipe) }
}));

vi.mock("../../../src/api/ShoppingListApi", () => ({
	default: { appendItems: mockAppendItems }
}));

function renderPage() {
	render(
		<MemoryRouter initialEntries={["/recipes/1/shoppinglist"]}>
			<Routes>
				<Route
					path="/recipes/:recipeId/shoppinglist"
					element={<RecipeShoppingList />}
				/>
				<Route path="/recipes/:recipeId" element={<p>details</p>} />
				<Route path="/shoppinglist/" element={<p>shopping list</p>} />
			</Routes>
		</MemoryRouter>
	);
}

it("Selects all ingredients by default", async () => {
	renderPage();

	await screen.findByDisplayValue("flour");

	const boxes = screen.getAllByRole<HTMLInputElement>("checkbox");

	expect(boxes).toHaveLength(2);
	expect(boxes.every((b) => b.checked)).toBe(true);
});

it("Sends only selected ingredients", async () => {
	mockAppendItems.mockResolvedValue(undefined);
	renderPage();

	await screen.findByDisplayValue("flour");
	const eggBox = screen.getAllByRole("checkbox")[1];
	expect(eggBox).toBeDefined();
	if (eggBox) {
		fireEvent.click(eggBox);
	}
	fireEvent.click(screen.getByText("Lisää"));

	expect(mockAppendItems).toHaveBeenCalledWith(["2 dl flour"]);
	expect(await screen.findByText("shopping list")).toBeTruthy();
});

it("Shows an error message when adding fails", async () => {
	mockAppendItems.mockRejectedValue(new Error("fail"));
	renderPage();

	await screen.findByDisplayValue("flour");
	fireEvent.click(screen.getByText("Lisää"));

	expect(await screen.findByText("Lisääminen epäonnistui.")).toBeTruthy();
});

it("Shows and adds the units in English", async () => {
	setLanguage("en");
	mockAppendItems.mockResolvedValue(undefined);
	renderPage();

	await screen.findByDisplayValue("flour");
	expect(screen.getByText("pcs")).toBeTruthy();
	fireEvent.click(screen.getByText("Add"));

	expect(mockAppendItems).toHaveBeenCalledWith(["2 dl flour", "1 pcs egg"]);
	expect(await screen.findByText("shopping list")).toBeTruthy();
});
