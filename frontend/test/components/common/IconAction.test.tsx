import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../../../src/components/common/IconAction";

test("IconAction is a labelled button that can be focused", () => {
	const onClick = vi.fn();
	render(
		<IconAction label="Takaisin" onClick={onClick}>
			<ChevronLeftIcon />
		</IconAction>
	);
	const button = screen.getByRole("button", { name: "Takaisin" });
	button.focus();
	expect(document.activeElement).toBe(button);
	expect(button.getAttribute("type")).toBe("button");
	fireEvent.click(button);
	expect(onClick).toHaveBeenCalledTimes(1);
});
