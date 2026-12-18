import { expect, vi, test, beforeEach } from "vitest";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import * as Messages from "../../src/constants/Messages.js";
import ShoppingListService from "../../src/service/shoppinglist/ShoppingListService.js";
import type ShoppingListServiceSettings from "../../src/service/shoppinglist/ShoppingListServiceSettings.js";
import type ShoppingList from "../../src/model/ShoppingList.js";
import ShoppingListItem from "../../src/model/ShoppingListItem.js";

const now = Date.now();
vi.useFakeTimers();
vi.spyOn(global, "setTimeout");

const mockWriteFileSync = vi.hoisted(() => vi.fn());
const mockReadFileSync = vi.hoisted(() => vi.fn());

vi.mock("fs", () => ({
	writeFileSync: mockWriteFileSync,
	readFileSync: mockReadFileSync
}));

const services = new ServiceLocator();

const settings = {
	file: "shoppinglist.json"
} satisfies ShoppingListServiceSettings;

beforeEach(() => {
	vi.setSystemTime(now);
});

test("ShoppingListService is created", () => {
	const shoppingList = {
		update: "1",
		items: []
	} satisfies ShoppingList;

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));

	const service = new ShoppingListService(services, settings);

	expect(service).not.toBe(null);
});

test("Reports the last update time", () => {
	const shoppingList = {
		update: String(now),
		items: []
	} satisfies ShoppingList;
	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));
	const service = new ShoppingListService(services, settings);

	expect(service.getParameters()).toEqual([
		{ name: "Items count", value: 0 },
		{ name: "Last updated", value: new Date(now).toISOString() }
	]);
});

test("Shopping list is updated", async (done) => {
	const shoppingList = {
		update: "1",
		items: [
			{
				id: "1",
				text: "item-1",
				crossed: false
			}
		]
	} satisfies ShoppingList;

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));

	const service = new ShoppingListService(services, settings);

	await service.start();

	expect(service.getShoppingList()).toStrictEqual(
		expect.objectContaining({
			update: "1",
			items: [expect.objectContaining({ id: "1" })]
		})
	);

	const newShoppingList = {
		update: "1",
		items: [
			{
				id: "1",
				text: "item-1",
				crossed: false
			},
			{
				id: "2",
				text: "item-2",
				crossed: false
			}
		]
	} satisfies ShoppingList;

	const mockEmitShoppingList = vi.fn();

	service.on(Messages.SHOPPINGLIST, mockEmitShoppingList);

	service.setShoppingList(newShoppingList);

	expect(mockEmitShoppingList).toHaveBeenCalledWith(
		expect.objectContaining({
			update: String(now),
			items: [
				expect.objectContaining({ id: "1" }),
				expect.objectContaining({ id: "2" })
			]
		})
	);

	await service.stop();
});

test("Shopping list is not updated with wrong update key", async () => {
	const shoppingList = {
		update: "1",
		items: [
			{
				id: "1",
				text: "item-1",
				crossed: false
			}
		]
	} satisfies ShoppingList;

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));

	const service = new ShoppingListService(services, settings);

	await service.start();

	expect(service.getShoppingList()).toStrictEqual(
		expect.objectContaining({
			update: "1",
			items: [expect.objectContaining({ id: "1" })]
		})
	);

	const newShoppingList = {
		update: "wrong",
		items: []
	} satisfies ShoppingList;

	expect(() => {
		service.setShoppingList(newShoppingList);
	}).toThrow();

	await service.stop();
});

test("Shopping list file is written to file after a timeout", async () => {
	const shoppingList = {
		update: "1",
		items: [
			{
				id: "1",
				text: "item-1",
				crossed: false
			}
		]
	} satisfies ShoppingList;

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));

	const service = new ShoppingListService(services, settings);

	await service.start();

	const newShoppingList = {
		update: "1",
		items: [
			{
				id: "2",
				text: "item-2",
				crossed: false
			}
		]
	} satisfies ShoppingList;

	service.setShoppingList(newShoppingList);

	vi.advanceTimersByTime(60001);

	expect(setTimeout).toHaveBeenCalledTimes(1);
	expect(mockWriteFileSync).toHaveBeenCalledTimes(1);
	expect(mockWriteFileSync).toHaveBeenLastCalledWith(
		settings.file,
		JSON.stringify({ ...newShoppingList, update: String(now) }, null, "\t")
	);

	await service.stop();
});

test("Stopping ShoppingListService updates file", async () => {
	const shoppingList = {
		update: "1",
		items: [
			{
				id: "1",
				text: "item-1",
				crossed: false
			}
		]
	} satisfies ShoppingList;

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));

	const service = new ShoppingListService(services, settings);

	await service.start();

	const newShoppingList = {
		update: "1",
		items: [
			{
				id: "2",
				text: "item-2",
				crossed: false
			}
		]
	} satisfies ShoppingList;

	service.setShoppingList(newShoppingList);

	await service.stop();

	expect(mockWriteFileSync).toHaveBeenCalledTimes(1);
	expect(mockWriteFileSync).toHaveBeenLastCalledWith(
		settings.file,
		JSON.stringify({ ...newShoppingList, update: String(now) }, null, "\t")
	);
});

test("Shopping list file is written only once", async () => {
	const shoppingList = {
		update: "1",
		items: [
			{
				id: "1",
				text: "item-1",
				crossed: false
			}
		]
	} satisfies ShoppingList;

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));

	const service = new ShoppingListService(services, settings);

	await service.start();

	const newShoppingList = {
		update: "1",
		items: [
			{
				id: "2",
				text: "item-2",
				crossed: false
			}
		]
	} satisfies ShoppingList;

	service.setShoppingList(newShoppingList);
	vi.advanceTimersByTime(30000);

	const newShoppingList2 = {
		update: service.shoppingList.update,
		items: [
			{
				id: "3",
				text: "item-3",
				crossed: false
			}
		]
	};

	service.setShoppingList(newShoppingList2);
	vi.advanceTimersByTime(60001);

	expect(setTimeout).toHaveBeenCalledTimes(2);
	expect(mockWriteFileSync).toHaveBeenCalledTimes(1);
	expect(mockWriteFileSync).toHaveBeenLastCalledWith(
		settings.file,
		JSON.stringify(
			{ ...newShoppingList2, update: String(now + 30000) },
			null,
			"\t"
		)
	);

	await service.stop();
});

test("addItems appends items with a new update key and emits", async () => {
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify({
			update: "1",
			items: [{ id: "1", text: "item-1", crossed: true }]
		})
	);

	const service = new ShoppingListService(services, settings);
	const mockEmitShoppingList = vi.fn();

	service.on(Messages.SHOPPINGLIST, mockEmitShoppingList);
	service.addItems(["item-2", "item-3"]);

	const list = service.getShoppingList();

	expect(list.update).toBe(String(now));
	expect(list.items.map((i) => i.text)).toStrictEqual([
		"item-1",
		"item-2",
		"item-3"
	]);
	expect(list.items[2]?.crossed).toBe(false);
	expect(list.items[2]?.id).toBeTruthy();
	expect(mockEmitShoppingList).toHaveBeenCalledWith(list);

	await service.stop();
});

test("Update key changes for updates within the same millisecond", async () => {
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify({ update: "1", items: [] } satisfies ShoppingList)
	);
	const service = new ShoppingListService(services, settings);

	service.setShoppingList({ update: "1", items: [] });
	const firstKey = service.getShoppingList().update;

	service.setShoppingList({ update: firstKey, items: [] });
	const secondKey = service.getShoppingList().update;

	expect(firstKey).toBe(String(now));
	expect(secondKey).toBe(String(now + 1));
	expect(() => {
		service.setShoppingList({ update: firstKey, items: [] });
	}).toThrow("Invalid update key");

	await service.stop();
});

test("Rejects invalid shopping lists and strips unknown fields", async () => {
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify({ update: "1", items: [] } satisfies ShoppingList)
	);
	const service = new ShoppingListService(services, settings);

	for (const invalid of [
		null,
		{ update: 1, items: [] },
		{ update: "1" },
		{ update: "1", items: [{ id: "1", text: 2, crossed: false }] },
		{ update: "1", items: [null] }
	]) {
		expect(() => {
			service.setShoppingList(invalid as unknown as ShoppingList);
		}).toThrow("Invalid shopping list");
	}

	service.setShoppingList({
		update: "1",
		items: [
			{ id: "1", text: "item", crossed: true, extra: "x" }
		] as unknown as ShoppingList["items"]
	});

	expect(service.getShoppingList().items).toStrictEqual([
		new ShoppingListItem("1", "item", true)
	]);

	await service.stop();
});
