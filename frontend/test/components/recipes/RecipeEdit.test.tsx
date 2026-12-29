import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import RecipeEdit from "../../../src/components/recipes/RecipeEdit";

const mockGetRecipe = vi.hoisted(() => vi.fn());
const mockCreateRecipe = vi.hoisted(() => vi.fn());
const mockUpdateRecipe = vi.hoisted(() => vi.fn());

vi.mock("../../../src/api/RecipesApi", () => ({
	default: {
		getRecipe: mockGetRecipe,
		createRecipe: mockCreateRecipe,
		updateRecipe: mockUpdateRecipe
	}
}));

const savedRecipe = {
	id: "recipe-1",
	title: "Soup",
	ingredients: [{ amount: "1", unit: "liter", name: "water" }],
	steps: ["Boil"]
};

function SavedRecipe() {
	const navigate = useNavigate();
	return (
		<>
			<p>Recipe saved</p>
			<button
				onClick={() => {
					void navigate(-1);
				}}
			>
				Previous
			</button>
		</>
	);
}

function renderEditor(...paths: string[]) {
	return render(
		<MemoryRouter initialEntries={paths}>
			<Routes>
				<Route path="/recipes" element={<p>Recipe list</p>} />
				<Route path="/recipes/new" element={<RecipeEdit />} />
				<Route
					path="/recipes/:recipeId/edit"
					element={<RecipeEdit />}
				/>
				<Route path="/recipes/:recipeId" element={<SavedRecipe />} />
			</Routes>
		</MemoryRouter>
	);
}

beforeEach(() => {
	mockGetRecipe.mockReset();
	mockCreateRecipe.mockReset();
	mockUpdateRecipe.mockReset();
});

afterEach(cleanup);

test("Creates a recipe and excludes blank ingredients and steps", async () => {
	mockCreateRecipe.mockResolvedValueOnce(savedRecipe);
	renderEditor("/recipes/new");

	fireEvent.change(screen.getByPlaceholderText("Reseptin nimi"), {
		target: { value: "  Pancakes  " }
	});
	fireEvent.change(screen.getByPlaceholderText("Määrä"), {
		target: { value: " 2 " }
	});
	fireEvent.change(screen.getByPlaceholderText("Ainesosa"), {
		target: { value: " flour " }
	});
	fireEvent.change(screen.getByPlaceholderText("Vaihe"), {
		target: { value: " Mix " }
	});
	fireEvent.click(screen.getByRole("button", { name: "Lisää ainesosa" }));
	fireEvent.click(screen.getByRole("button", { name: "Lisää vaihe" }));

	const title = screen.getByPlaceholderText("Reseptin nimi");
	const form = title.closest("form");
	expect(form).not.toBeNull();
	if (form) {
		fireEvent.submit(form);
	}

	expect(await screen.findByText("Recipe saved")).toBeTruthy();
	expect(mockCreateRecipe).toHaveBeenCalledWith({
		title: "Pancakes",
		ingredients: [{ amount: "2", unit: "", name: "flour" }],
		steps: ["Mix"]
	});
});

test("Loads and updates an existing recipe", async () => {
	mockGetRecipe.mockResolvedValueOnce({
		...savedRecipe,
		ingredients: [],
		steps: []
	});
	mockUpdateRecipe.mockResolvedValueOnce(savedRecipe);
	renderEditor("/recipes/recipe-1/edit");

	expect(await screen.findByDisplayValue("Soup")).toBeTruthy();
	expect(screen.getByPlaceholderText("Ainesosa")).toBeTruthy();
	expect(screen.getByPlaceholderText("Vaihe")).toBeTruthy();
	fireEvent.change(screen.getByPlaceholderText("Reseptin nimi"), {
		target: { value: "New soup" }
	});
	const title = screen.getByPlaceholderText("Reseptin nimi");
	const form = title.closest("form");
	if (form) {
		fireEvent.submit(form);
	}

	expect(await screen.findByText("Recipe saved")).toBeTruthy();
	expect(mockUpdateRecipe).toHaveBeenCalledWith("recipe-1", {
		title: "New soup",
		ingredients: [],
		steps: []
	});
});

test("Shows the error state when loading or saving fails", async () => {
	mockGetRecipe.mockRejectedValueOnce(new Error("Not found"));
	renderEditor("/recipes/missing/edit");
	expect(await screen.findByText("Tallennus epäonnistui.")).toBeTruthy();

	cleanup();
	mockCreateRecipe.mockRejectedValueOnce(new Error("Offline"));
	renderEditor("/recipes/new");
	fireEvent.change(screen.getByPlaceholderText("Reseptin nimi"), {
		target: { value: "Soup" }
	});
	const title = screen.getByPlaceholderText("Reseptin nimi");
	const form = title.closest("form");
	if (form) {
		fireEvent.submit(form);
	}

	expect(await screen.findByText("Tallennus epäonnistui.")).toBeTruthy();
});

test.each([
	{ placeholder: "Määrä", focused: "Määrä" },
	{ placeholder: "Ainesosa", focused: "Määrä" },
	{ placeholder: "Vaihe", focused: "Vaihe" }
])(
	"Enter in $placeholder adds a row after the current one",
	async ({ placeholder, focused }) => {
		mockGetRecipe.mockResolvedValueOnce({
			...savedRecipe,
			ingredients: [
				{ amount: "1", unit: "liter", name: "water" },
				{ amount: "2", unit: "piece", name: "carrot" }
			],
			steps: ["Boil", "Serve"]
		});
		renderEditor("/recipes/recipe-1/edit");
		await screen.findByDisplayValue("Soup");
		const getInputs = (name: string) =>
			screen.getAllByPlaceholderText<HTMLInputElement>(name);
		const [first] = getInputs(placeholder);
		const values = getInputs(placeholder).map((input) => input.value);

		// False when the default, submitting the form, is prevented.
		expect(first && fireEvent.keyDown(first, { key: "Enter" })).toBe(false);

		expect(getInputs(placeholder).map((input) => input.value)).toEqual([
			values[0],
			"",
			values[1]
		]);
		expect(document.activeElement).toBe(getInputs(focused)[1]);
		expect(mockUpdateRecipe).not.toHaveBeenCalled();
	}
);

test.each([
	{ name: "a new recipe", paths: ["/recipes", "/recipes/new"] },
	{
		name: "an edited recipe",
		paths: ["/recipes", "/recipes/recipe-1", "/recipes/recipe-1/edit"]
	}
])("The form is not returned to after saving $name", async ({ paths }) => {
	mockGetRecipe.mockResolvedValue(savedRecipe);
	mockCreateRecipe.mockResolvedValue(savedRecipe);
	mockUpdateRecipe.mockResolvedValue(savedRecipe);
	renderEditor(...paths);

	const title = await screen.findByPlaceholderText("Reseptin nimi");
	fireEvent.change(title, { target: { value: "Soup" } });
	fireEvent.click(screen.getByRole("button", { name: "Tallenna" }));

	fireEvent.click(await screen.findByText("Previous"));
	expect(screen.getByText("Recipe list")).toBeTruthy();
});
