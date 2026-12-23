import type { ReactNode } from "react";

interface IconActionProps {
	label: string;
	onClick: () => void;
	children: ReactNode;
}

// An icon that works as a button, so that it can also be used with the
// keyboard and screen readers. It looks like a plain clickable icon.
export default function IconAction({
	label,
	onClick,
	children
}: IconActionProps) {
	return (
		<button
			type="button"
			className="icon-action clickable"
			aria-label={label}
			title={label}
			onClick={onClick}
		>
			{children}
		</button>
	);
}
