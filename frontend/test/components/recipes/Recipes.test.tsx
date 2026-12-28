import { vi, it, expect, afterEach, beforeEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { UserRole } from "../../../../shared/constants";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import RecipeList from "../../../src/components/recipes/RecipeList";
import RecipeDetails from "../../../src/components/recipes/RecipeDetails";
import RecipeDelete from "../../../src/components/recipes/RecipeDelete";
import RecipeEdit from "../../../src/components/recipes/RecipeEdit";
import { UserContext } from "../../../src/context/UserContext";
import RecipesApi from "../../../src/api/RecipesApi";

afterEach(cleanup);

const recipe = {
	id: "1",
	title: "Pancakes",
	ingredients: [{ amount: "2", unit: "deciliter", name: "flour" }],
	steps: ["Mix", "Fry"],
	owner: "alice"
};

const mockGetRecipes = vi.hoisted(() => vi.fn<() => Promise<unknown[]>>());

beforeEach(() => {
	mockGetRecipes.mockImplementation(() => Promise.resolve([recipe]));
});

vi.mock("../../../src/api/RecipesApi", () => ({
	default: {
		getRecipes: mockGetRecipes,
		getRecipe: () => Promise.resolve(recipe),
		createRecipe: vi.fn(),
		updateRecipe: vi.fn(),
		deleteRecipe: vi.fn(() => Promise.resolve())
	}
}));

it("Renders recipe list with new recipe button", async () => {
	render(
		<MemoryRouter>
			<RecipeList />
		</MemoryRouter>
	);

	expect(await screen.findByText("Pancakes")).toBeTruthy();
	expect(screen.getByText("alice")).toBeTruthy();
	expect(screen.getByText("Uusi resepti")).toBeTruthy();
	expect(screen.queryByText("Ei reseptejä.")).toBeNull();
});

it("Shows an empty recipe list message", async () => {
	mockGetRecipes.mockResolvedValueOnce([]);
	render(
		<MemoryRouter>
			<RecipeList />
		</MemoryRouter>
	);

	expect(await screen.findByText("Ei reseptejä.")).toBeTruthy();
	expect(screen.getByText("Uusi resepti")).toBeTruthy();
});

it("Shows recipe edit and delete buttons to the owner", async () => {
	render(
		<UserContext.Provider
			value={{
				user: { username: "alice", locale: "fi", role: UserRole.User },
				setUser: vi.fn()
			}}
		>
			<MemoryRouter initialEntries={["/recipes/1"]}>
				<Routes>
					<Route
						path="/recipes/:recipeId"
						element={<RecipeDetails />}
					/>
				</Routes>
			</MemoryRouter>
		</UserContext.Provider>
	);

	expect(await screen.findByText("2 dl")).toBeTruthy();
	expect(screen.getByText("flour")).toBeTruthy();
	expect(screen.getByText("Fry")).toBeTruthy();
	expect(screen.getByText("Muokkaa")).toBeTruthy();
	expect(screen.getByText("Poista")).toBeTruthy();
});

it("Deletes a recipe after confirmation", async () => {
	vi.clearAllMocks();
	render(
		<MemoryRouter initialEntries={["/recipes/1/delete"]}>
			<Routes>
				<Route
					path="/recipes/:recipeId/delete"
					element={<RecipeDelete />}
				/>
				<Route path="/recipes" element={<p>Recipe list</p>} />
			</Routes>
		</MemoryRouter>
	);

	expect(
		await screen.findByText("Haluatko varmasti poistaa reseptin Pancakes?")
	).toBeTruthy();
	expect(vi.mocked(RecipesApi).deleteRecipe.mock.calls).toHaveLength(0);

	fireEvent.click(screen.getByRole("button", { name: "Poista" }));

	expect(await screen.findByText("Recipe list")).toBeTruthy();
	expect(vi.mocked(RecipesApi).deleteRecipe.mock.calls).toEqual([["1"]]);
});

it("Shows an error when deleting a recipe fails", async () => {
	vi.mocked(RecipesApi).deleteRecipe.mockRejectedValueOnce(
		new Error("failed")
	);
	render(
		<MemoryRouter initialEntries={["/recipes/1/delete"]}>
			<Routes>
				<Route
					path="/recipes/:recipeId/delete"
					element={<RecipeDelete />}
				/>
				<Route path="/recipes/:recipeId" element={<p>Recipe</p>} />
			</Routes>
		</MemoryRouter>
	);

	expect(await screen.findByText("Vahvista poisto")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Poista" }));
	expect((await screen.findByRole("alert")).textContent).toBe(
		"Reseptin poistaminen epäonnistui."
	);
	fireEvent.click(screen.getByRole("button", { name: "Takaisin" }));
	expect(screen.getByText("Recipe")).toBeTruthy();
});

it("Hides recipe edit and delete buttons from other users", async () => {
	render(
		<UserContext.Provider
			value={{
				user: { username: "bob", locale: "fi", role: UserRole.User },
				setUser: vi.fn()
			}}
		>
			<MemoryRouter initialEntries={["/recipes/1"]}>
				<Routes>
					<Route
						path="/recipes/:recipeId"
						element={<RecipeDetails />}
					/>
				</Routes>
			</MemoryRouter>
		</UserContext.Provider>
	);

	expect(await screen.findByText("2 dl")).toBeTruthy();
	expect(screen.queryByText("Muokkaa")).toBeNull();
	expect(screen.queryByText("Poista")).toBeNull();
});

it("Renders recipe edit form", async () => {
	render(
		<MemoryRouter initialEntries={["/recipes/1/edit"]}>
			<Routes>
				<Route
					path="/recipes/:recipeId/edit"
					element={<RecipeEdit />}
				/>
			</Routes>
		</MemoryRouter>
	);

	expect(await screen.findByDisplayValue("Pancakes")).toBeTruthy();
	expect(screen.getByText("Tallenna")).toBeTruthy();
});
