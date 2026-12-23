import { useState, type ReactNode } from "react";
import ClickAwayListener from "@mui/material/ClickAwayListener";
import Tooltip from "@mui/material/Tooltip";

interface DisabledTooltipProps {
	// Why the control is disabled.
	title: string;
	children: ReactNode;
}

// Explains why a disabled control cannot be used. The tooltip opens on hover
// and, for touch screens, on click. A disabled control gets no events, so
// the tooltip is on a wrapper.
export default function DisabledTooltip({
	title,
	children
}: DisabledTooltipProps) {
	const [open, setOpen] = useState(false);
	return (
		<ClickAwayListener
			onClickAway={() => {
				setOpen(false);
			}}
		>
			<Tooltip
				title={title}
				open={open}
				disableTouchListener
				onOpen={() => {
					setOpen(true);
				}}
				onClose={() => {
					setOpen(false);
				}}
			>
				<span
					className="disabled-tooltip"
					onClick={() => {
						setOpen(true);
					}}
				>
					{children}
				</span>
			</Tooltip>
		</ClickAwayListener>
	);
}
