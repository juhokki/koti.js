import { expect, vi, test, beforeEach } from "vitest";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import * as Messages from "../../src/constants/Messages.js";
import ShoppingListService from "../../src/service/shoppinglist/ShoppingListService.js";
import type ShoppingListServiceSettings from "../../src/service/shoppinglist/ShoppingListServiceSettings.js";
import ShoppingList from "../../src/model/ShoppingList.js";
import ShoppingListItem from "../../src/model/ShoppingListItem.js";

const now = Date.now();
vi.useFakeTimers();
vi.spyOn(global, "setTimeout");

const mockWriteFileSync = vi.hoisted(() => vi.fn());
const mockReadFileSync = vi.hoisted(() => vi.fn());

vi.mock("../../src/util/FileUtil.js", () => ({
	readConfigFile: () => JSON.parse(mockReadFileSync() as string) as unknown,
	writeConfigFile: mockWriteFileSync
}));

const services = new ServiceLocator();

const settings = {
	file: "shoppinglist.json"
} satisfies ShoppingListServiceSettings;

beforeEach(() => {
	vi.setSystemTime(now);
});

test("ShoppingListService is created", () => {
	const shoppingList = new ShoppingList("1", []);

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));

	const service = new ShoppingListService(services, settings);

	expect(service).not.toBe(null);
});

test("Reports the last update time", () => {
	const shoppingList = new ShoppingList(String(now), []);
	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));
	const service = new ShoppingListService(services, settings);

	expect(service.getParameters()).toEqual([
		{ name: "Items count", value: 0 },
		{ name: "Last updated", value: new Date(now).toISOString() }
	]);
});

test("Shopping list is updated", async (done) => {
	const shoppingList = new ShoppingList("1", [
		new ShoppingListItem("1", "item-1", false)
	]);

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));

	const service = new ShoppingListService(services, settings);

	await service.start();

	expect(service.getShoppingList()).toStrictEqual(
		expect.objectContaining({
			update: "1",
			items: [expect.objectContaining({ id: "1" })]
		})
	);

	const newShoppingList = new ShoppingList("1", [
		new ShoppingListItem("1", "item-1", false),
		new ShoppingListItem("2", "item-2", false)
	]);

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
	const shoppingList = new ShoppingList("1", [
		new ShoppingListItem("1", "item-1", false)
	]);

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));

	const service = new ShoppingListService(services, settings);

	await service.start();

	expect(service.getShoppingList()).toStrictEqual(
		expect.objectContaining({
			update: "1",
			items: [expect.objectContaining({ id: "1" })]
		})
	);

	const newShoppingList = new ShoppingList("wrong", []);

	expect(() => {
		service.setShoppingList(newShoppingList);
	}).toThrow();

	await service.stop();
});

test("Shopping list file is written to file after a timeout", async () => {
	const shoppingList = new ShoppingList("1", [
		new ShoppingListItem("1", "item-1", false)
	]);

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));

	const service = new ShoppingListService(services, settings);

	await service.start();

	const newShoppingList = new ShoppingList("1", [
		new ShoppingListItem("2", "item-2", false)
	]);

	service.setShoppingList(newShoppingList);

	vi.advanceTimersByTime(60001);

	expect(setTimeout).toHaveBeenCalledTimes(1);
	expect(mockWriteFileSync).toHaveBeenCalledTimes(1);
	expect(mockWriteFileSync).toHaveBeenLastCalledWith(
		settings.file,
		JSON.stringify(
			new ShoppingList(String(now), newShoppingList.items),
			null,
			"\t"
		)
	);

	await service.stop();
});

test("Stopping ShoppingListService updates file", async () => {
	const shoppingList = new ShoppingList("1", [
		new ShoppingListItem("1", "item-1", false)
	]);

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));

	const service = new ShoppingListService(services, settings);

	await service.start();

	const newShoppingList = new ShoppingList("1", [
		new ShoppingListItem("2", "item-2", false)
	]);

	service.setShoppingList(newShoppingList);

	await service.stop();

	expect(mockWriteFileSync).toHaveBeenCalledTimes(1);
	expect(mockWriteFileSync).toHaveBeenLastCalledWith(
		settings.file,
		JSON.stringify(
			new ShoppingList(String(now), newShoppingList.items),
			null,
			"\t"
		)
	);
});

test("Shopping list file is written only once", async () => {
	const shoppingList = new ShoppingList("1", [
		new ShoppingListItem("1", "item-1", false)
	]);

	mockReadFileSync.mockReturnValueOnce(JSON.stringify(shoppingList));

	const service = new ShoppingListService(services, settings);

	await service.start();

	const newShoppingList = new ShoppingList("1", [
		new ShoppingListItem("2", "item-2", false)
	]);

	service.setShoppingList(newShoppingList);
	vi.advanceTimersByTime(30000);

	const newShoppingList2 = new ShoppingList(service.shoppingList.update, [
		new ShoppingListItem("3", "item-3", false)
	]);

	service.setShoppingList(newShoppingList2);
	vi.advanceTimersByTime(60001);

	expect(setTimeout).toHaveBeenCalledTimes(2);
	expect(mockWriteFileSync).toHaveBeenCalledTimes(1);
	expect(mockWriteFileSync).toHaveBeenLastCalledWith(
		settings.file,
		JSON.stringify(
			new ShoppingList(String(now + 30000), newShoppingList2.items),
			null,
			"\t"
		)
	);

	await service.stop();
});

test("addItems appends items with a new update key and emits", async () => {
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify(
			new ShoppingList("1", [new ShoppingListItem("1", "item-1", true)])
		)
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
		JSON.stringify(new ShoppingList("1", []))
	);
	const service = new ShoppingListService(services, settings);

	service.setShoppingList(new ShoppingList("1", []));
	const firstKey = service.getShoppingList().update;

	service.setShoppingList(new ShoppingList(firstKey, []));
	const secondKey = service.getShoppingList().update;

	expect(firstKey).toBe(String(now));
	expect(secondKey).toBe(String(now + 1));
	expect(() => {
		service.setShoppingList(new ShoppingList(firstKey, []));
	}).toThrow("Invalid update key");

	await service.stop();
});

test("Rejects invalid shopping lists and strips unknown fields", async () => {
	mockReadFileSync.mockReturnValueOnce(
		JSON.stringify(new ShoppingList("1", []))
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
		items: [{ id: "1", text: "item", crossed: true, extra: "x" }]
	} as unknown as ShoppingList);

	expect(service.getShoppingList().items).toStrictEqual([
		new ShoppingListItem("1", "item", true)
	]);

	await service.stop();
});
