import type { ReactElement } from "react";
import { afterEach, expect, vi, it, test } from "vitest";
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ShoppingListView from "../../../src/components/shoppinglist/ShoppingListView";
import { ShoppingListContext } from "../../../src/context/ShoppingListContext";
import type { ShoppingList } from "../../../../shared/model";

afterEach(cleanup);

const renderInRouter = (ui: ReactElement) =>
	render(ui, { wrapper: MemoryRouter });

it("Renders shopping list screen", () => {
	renderInRouter(<ShoppingListView />);
});

test("Shows an empty shopping list message", () => {
	renderInRouter(
		<ShoppingListContext.Provider
			value={{
				shoppingList: { update: "update-1", items: [] },
				setShoppingList: vi.fn()
			}}
		>
			<ShoppingListView />
		</ShoppingListContext.Provider>
	);
	expect(screen.getByText("Ostoslista on tyhjä.")).toBeTruthy();
	expect(screen.getByPlaceholderText("Lisää ostettava asia")).toBeTruthy();
});

test("Adds, crosses, removes, and clears shopping list items", () => {
	const shoppingList: ShoppingList = {
		update: "update-1",
		items: [
			{ id: "milk", text: "Milk", crossed: false },
			{ id: "bread", text: "Bread", crossed: true }
		]
	};
	const setShoppingList =
		vi.fn<
			(list: ShoppingList, callback: (error?: Error) => void) => void
		>();
	renderInRouter(
		<ShoppingListContext.Provider value={{ shoppingList, setShoppingList }}>
			<ShoppingListView />
		</ShoppingListContext.Provider>
	);

	expect(screen.queryByText("Ostoslista on tyhjä.")).toBeNull();
	fireEvent.click(screen.getByText("Milk"));
	expect(setShoppingList).toHaveBeenLastCalledWith(
		{
			update: "update-1",
			items: [
				{ id: "milk", text: "Milk", crossed: true },
				{ id: "bread", text: "Bread", crossed: true }
			]
		},
		expect.any(Function)
	);

	const input = screen.getByPlaceholderText("Lisää ostettava asia");
	fireEvent.change(input, { target: { value: "Apples" } });
	const form = input.closest("form");
	expect(form).not.toBeNull();
	if (form) {
		fireEvent.submit(form);
	}
	const addedList = setShoppingList.mock.calls[1]?.[0];
	expect(addedList).toBeDefined();
	if (!addedList) {
		return;
	}
	expect(addedList.items).toHaveLength(3);
	expect(addedList.items[2]).toMatchObject({
		text: "Apples",
		crossed: false
	});

	const [removeIcon] = screen.getAllByTestId("RemoveCircleIcon");
	expect(removeIcon).toBeDefined();
	if (removeIcon) {
		fireEvent.click(removeIcon);
	}
	expect(setShoppingList).toHaveBeenLastCalledWith(
		expect.objectContaining({
			items: [{ id: "bread", text: "Bread", crossed: true }]
		}),
		expect.any(Function)
	);

	fireEvent.click(screen.getByRole("button", { name: "Poista ostetut" }));
	expect(setShoppingList).toHaveBeenLastCalledWith(
		{
			update: "update-1",
			items: [{ id: "milk", text: "Milk", crossed: false }]
		},
		expect.any(Function)
	);
});

test("Shows a message and keeps the text when the list had changed", () => {
	const setShoppingList =
		vi.fn<
			(list: ShoppingList, callback: (error?: Error) => void) => void
		>();
	renderInRouter(
		<ShoppingListContext.Provider
			value={{
				shoppingList: { update: "update-1", items: [] },
				setShoppingList
			}}
		>
			<ShoppingListView />
		</ShoppingListContext.Provider>
	);
	vi.spyOn(console, "log").mockImplementation(() => undefined);
	const input = screen.getByPlaceholderText<HTMLInputElement>(
		"Lisää ostettava asia"
	);
	const add = (text: string) => {
		fireEvent.change(input, { target: { value: text } });
		fireEvent.submit(input);
		return setShoppingList.mock.lastCall?.[1];
	};

	const onRejected = add("Apples");
	expect(input.value).toBe("");
	act(() => {
		onRejected?.(new Error("stale"));
	});
	expect(screen.getByRole("alert").textContent).toBe(
		"Lista oli muuttunut, yritä uudelleen."
	);
	expect(input.value).toBe("Apples");

	const onAccepted = add("Apples");
	act(() => {
		onAccepted?.();
	});
	expect(screen.queryByRole("alert")).toBeNull();
	expect(input.value).toBe("");
	vi.restoreAllMocks();
});
