import { afterEach, expect, vi, it, test } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import UserError from "../../../src/api/UserError";
import Login from "../../../src/components/login/Login";

const useNavigateMock = vi.fn();
const mockLogin = vi.hoisted(() => vi.fn());
const mockSetup = vi.hoisted(() => ({
	isRequired: vi.fn(() => Promise.resolve(false)),
	createAdmin: vi.fn()
}));
const mockSocketConnect = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", async () => ({
	...(await vi.importActual("react-router-dom")),
	useNavigate: () => useNavigateMock
}));

vi.mock("../../../src/api/LoginApi", () => ({
	default: { login: mockLogin }
}));

vi.mock("../../../src/api/SetupApi", () => ({ default: mockSetup }));

vi.mock("../../../src/socket", () => ({
	default: { connect: mockSocketConnect }
}));

afterEach(() => {
	cleanup();
	localStorage.clear();
	vi.clearAllMocks();
});

it("Renders login screen", () => {
	render(<Login />);
});

test("Submits credentials, stores the token, and connects the socket", async () => {
	localStorage.clear();
	useNavigateMock.mockReset();
	mockLogin.mockResolvedValueOnce("signed-token");
	render(<Login />);
	fireEvent.change(screen.getByPlaceholderText("Käyttäjätunnus"), {
		target: { value: "alice" }
	});
	fireEvent.change(screen.getByPlaceholderText("Salasana"), {
		target: { value: "secret" }
	});
	const form = screen
		.getByRole("button", { name: "Kirjaudu" })
		.closest("form");
	if (form) {
		fireEvent.submit(form);
	}

	expect(mockLogin).toHaveBeenCalledWith("alice", "secret");
	await vi.waitFor(() => {
		expect(localStorage.getItem("jwt")).toBe("signed-token");
	});
	expect(mockSocketConnect).toHaveBeenCalledOnce();
	expect(useNavigateMock).toHaveBeenCalledWith("/", { replace: true });
});

test("Displays an error when login fails", async () => {
	localStorage.clear();
	useNavigateMock.mockReset();
	mockLogin.mockRejectedValueOnce(new Error("Invalid credentials"));
	vi.spyOn(console, "log").mockImplementation(() => undefined);
	render(<Login />);
	fireEvent.change(screen.getByPlaceholderText("Käyttäjätunnus"), {
		target: { value: "alice" }
	});
	fireEvent.change(screen.getByPlaceholderText("Salasana"), {
		target: { value: "wrong" }
	});
	const form = screen
		.getByRole("button", { name: "Kirjaudu" })
		.closest("form");
	if (form) {
		fireEvent.submit(form);
	}

	expect(await screen.findByText("Kirjautuminen epäonnistui")).toBeTruthy();
	expect(localStorage.getItem("jwt")).toBeNull();
});

async function fillAdmin(password: string, repeated = password) {
	fireEvent.change(await screen.findByLabelText("Käyttäjänimi"), {
		target: { value: "alice" }
	});
	fireEvent.change(screen.getByLabelText("Salasana"), {
		target: { value: password }
	});
	fireEvent.change(screen.getByLabelText("Salasana uudelleen"), {
		target: { value: repeated }
	});
}

const getSaveButton = () =>
	screen.getByRole<HTMLButtonElement>("button", { name: "Tallenna" });

test("Creates the first admin and logs in when there are no users", async () => {
	mockSetup.isRequired.mockResolvedValueOnce(true);
	mockSetup.createAdmin.mockResolvedValueOnce("signed-token");
	render(<Login />);

	await fillAdmin("long enough");
	expect(screen.queryByRole("button", { name: "Kirjaudu" })).toBeNull();
	fireEvent.click(getSaveButton());

	await vi.waitFor(() => {
		expect(useNavigateMock).toHaveBeenCalledWith("/", { replace: true });
	});
	expect(mockSetup.createAdmin).toHaveBeenCalledWith({
		username: "alice",
		password: "long enough",
		locale: "fi"
	});
	expect(localStorage.getItem("jwt")).toBe("signed-token");
	expect(mockSocketConnect).toHaveBeenCalledOnce();
});

test("The first admin needs a long enough password twice", async () => {
	mockSetup.isRequired.mockResolvedValueOnce(true);
	render(<Login />);

	await fillAdmin("short");
	expect(getSaveButton().disabled).toBe(true);
	await fillAdmin("long enough", "other password");
	expect(getSaveButton().disabled).toBe(true);
	await fillAdmin("long enough");
	expect(getSaveButton().disabled).toBe(false);
});

test.each([
	[new UserError("setupDone"), /Ylläpitäjä on jo luotu/],
	[new Error("offline"), /Ylläpitäjän luominen epäonnistui/]
])("Shows why the first admin was not created: %s", async (e, text) => {
	vi.spyOn(console, "log").mockImplementation(() => undefined);
	mockSetup.isRequired.mockResolvedValueOnce(true);
	mockSetup.createAdmin.mockRejectedValueOnce(e);
	render(<Login />);

	await fillAdmin("long enough");
	fireEvent.click(getSaveButton());

	expect((await screen.findByRole("alert")).textContent).toMatch(text);
	expect(localStorage.getItem("jwt")).toBeNull();
});

test("Shows the login form when checking for setup fails", async () => {
	const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
	mockSetup.isRequired.mockRejectedValueOnce(new Error("offline"));
	render(<Login />);

	await vi.waitFor(() => {
		expect(log).toHaveBeenCalled();
	});
	expect(screen.getByRole("button", { name: "Kirjaudu" })).toBeTruthy();
});
