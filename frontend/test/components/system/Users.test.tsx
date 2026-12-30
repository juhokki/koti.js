import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import UserError from "../../../src/api/UserError";
import UserDelete from "../../../src/components/system/UserDelete";
import UserEdit from "../../../src/components/system/UserEdit";
import UserManagement from "../../../src/components/system/UserManagement";
import { UserContext } from "../../../src/context/UserContext";
import { UserRole } from "../../../../shared/constants";
import type { User } from "../../../../shared/model";

const mockApi = vi.hoisted(() => ({
	getUsers: vi.fn(),
	createUser: vi.fn(),
	updateUser: vi.fn(),
	deleteUser: vi.fn()
}));

vi.mock("../../../src/api/UsersApi", () => ({ default: mockApi }));

const admin: User = { username: "alice", locale: "fi", role: UserRole.Admin };
const bob: User = { username: "Bob B.", locale: "fi", role: UserRole.User };
const sensor: User = { username: "ruuvi", locale: "fi", role: UserRole.Api };
const bobPath = `/system/users/${encodeURIComponent(bob.username)}`;

function renderUsers(...paths: string[]) {
	render(
		<UserContext.Provider value={{ user: admin, setUser: vi.fn() }}>
			<MemoryRouter initialEntries={paths}>
				<Routes>
					<Route path="/system" element={<p>System view</p>} />
					<Route path="/system/users" element={<UserManagement />} />
					<Route path="/system/users/new" element={<UserEdit />} />
					<Route
						path="/system/users/:username"
						element={<UserEdit />}
					/>
					<Route
						path="/system/users/:username/delete"
						element={<UserDelete />}
					/>
				</Routes>
			</MemoryRouter>
		</UserContext.Provider>
	);
}

const click = (name: string) => {
	fireEvent.click(screen.getByRole("button", { name }));
};
const type = (label: string, value: string) => {
	fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
const choose = (label: string, name: string) => {
	fireEvent.mouseDown(screen.getByRole("combobox", { name: label }));
	fireEvent.click(screen.getByRole("option", { name }));
};
const isDisabled = (name: string) =>
	screen.getByRole<HTMLButtonElement>("button", { name }).disabled;

beforeEach(() => {
	vi.resetAllMocks();
	mockApi.getUsers.mockResolvedValue([sensor, bob, admin]);
	mockApi.createUser.mockResolvedValue(undefined);
	mockApi.updateUser.mockResolvedValue(undefined);
	mockApi.deleteUser.mockResolvedValue(undefined);
	vi.spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(cleanup);

test("Lists the users with their roles and opens one", async () => {
	renderUsers("/system", "/system/users");

	await screen.findByText("alice");
	expect(
		screen
			.getAllByRole("row")
			.slice(1)
			.map((row) => [
				row.querySelector("th span")?.textContent,
				row.querySelector("td")?.textContent
			])
	).toEqual([
		["alice", "Ylläpitäjä"],
		["Bob B.", "Käyttäjä"],
		["ruuvi", "Rajapinta"]
	]);

	click("Muokkaa käyttäjää Bob B.");
	expect(await screen.findByLabelText("Uusi salasana")).toBeTruthy();
	click("Takaisin");
	await screen.findByText("alice");
	click("Takaisin");
	expect(screen.getByText("System view")).toBeTruthy();
});

test("Creates a user and returns to the list", async () => {
	renderUsers("/system/users", "/system/users/new");

	await screen.findByLabelText("Käyttäjänimi");
	expect(isDisabled("Tallenna")).toBe(true);
	type("Käyttäjänimi", "carol");
	type("Salasana", "1234567");
	expect(isDisabled("Tallenna")).toBe(true);
	type("Salasana", "12345678");
	choose("Rooli", "Rajapinta");
	expect(screen.getByText(/Ei voi kirjautua sisään/)).toBeTruthy();
	choose("Kieli", "English");
	click("Tallenna");

	expect(
		await screen.findByRole("button", { name: "Uusi käyttäjä" })
	).toBeTruthy();
	expect(mockApi.createUser).toHaveBeenCalledWith({
		username: "carol",
		password: "12345678",
		role: "api",
		locale: "en"
	});
	expect(mockApi.getUsers).toHaveBeenCalledTimes(2);
});

test("Shows why a user was not saved and keeps the form", async () => {
	mockApi.createUser
		.mockRejectedValueOnce(new UserError("usernameInUse"))
		.mockRejectedValueOnce(new Error("Disk full"));
	renderUsers("/system/users/new");

	await screen.findByLabelText("Käyttäjänimi");
	type("Käyttäjänimi", "alice");
	type("Salasana", "12345678");
	click("Tallenna");
	expect((await screen.findByRole("alert")).textContent).toBe(
		"Käyttäjänimi on jo käytössä."
	);

	click("Tallenna");
	expect(
		await screen.findByText("Tallentaminen epäonnistui: Disk full")
	).toBeTruthy();
	expect(screen.getByLabelText<HTMLInputElement>("Käyttäjänimi").value).toBe(
		"alice"
	);
});

test("Changes a user, with a password only when one is given", async () => {
	renderUsers("/system/users", bobPath);
	await screen.findByLabelText("Uusi salasana");
	expect(screen.queryByRole("textbox")).toBeNull();
	choose("Rooli", "Ylläpitäjä");
	click("Tallenna");
	await screen.findByRole("button", { name: "Uusi käyttäjä" });
	expect(mockApi.updateUser).toHaveBeenLastCalledWith("Bob B.", {
		role: "admin",
		locale: "fi"
	});

	click("Muokkaa käyttäjää Bob B.");
	await screen.findByLabelText("Uusi salasana");
	type("Uusi salasana", "short");
	expect(isDisabled("Tallenna")).toBe(true);
	type("Uusi salasana", "new password");
	click("Tallenna");
	await screen.findByRole("button", { name: "Uusi käyttäjä" });
	expect(mockApi.updateUser).toHaveBeenLastCalledWith("Bob B.", {
		role: "user",
		locale: "fi",
		password: "new password"
	});
});

test("Admins cannot change their own role or password here or delete themselves", async () => {
	renderUsers("/system/users/alice");

	expect(await screen.findByText("Omaa roolia ei voi vaihtaa.")).toBeTruthy();
	expect(
		screen
			.getByRole("combobox", { name: "Rooli" })
			.getAttribute("aria-disabled")
	).toBe("true");
	expect(screen.queryByLabelText("Uusi salasana")).toBeNull();
	expect(isDisabled("Poista")).toBe(true);
	cleanup();

	renderUsers("/system/users/alice/delete");
	expect(
		await screen.findByText("Omaa käyttäjää ei voi poistaa.")
	).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Poista" })).toBeNull();
});

test("Deleting a user asks for confirmation and returns to the list", async () => {
	renderUsers("/system/users", bobPath);
	await screen.findByLabelText("Uusi salasana");
	click("Poista");
	expect(
		await screen.findByText("Haluatko varmasti poistaa käyttäjän Bob B.?")
	).toBeTruthy();
	expect(
		screen.getByText("Käyttäjän reseptit siirtyvät sinulle.")
	).toBeTruthy();
	expect(mockApi.deleteUser).not.toHaveBeenCalled();

	click("Poista");
	expect(
		await screen.findByRole("button", { name: "Uusi käyttäjä" })
	).toBeTruthy();
	expect(mockApi.deleteUser).toHaveBeenCalledWith("Bob B.");
});

test.each(["/system/users/missing", "/system/users/missing/delete"])(
	"Shows a missing user at %s",
	async (path) => {
		renderUsers(path);
		expect(await screen.findByText("Käyttäjää ei löytynyt.")).toBeTruthy();
	}
);

test.each(["/system/users", "/system/users/alice", "/system/users/Bob/delete"])(
	"Shows an error when the users cannot be loaded at %s",
	async (path) => {
		mockApi.getUsers.mockRejectedValue(new Error("offline"));
		renderUsers(path);
		expect(
			await screen.findByText("Tietojen hakeminen ei onnistunut.")
		).toBeTruthy();
	}
);
