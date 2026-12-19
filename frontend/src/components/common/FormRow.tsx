import type { ReactNode } from "react";

interface FormRowProps {
	id: string;
	label: string;
	children: ReactNode;
}

// A labelled table row for a form control. MUI controls can refer to the
// label with `${id}-label`.
export default function FormRow({ id, label, children }: FormRowProps) {
	return (
		<tr className="form-row">
			<th>
				<label id={`${id}-label`} htmlFor={id}>
					{label}
				</label>
			</th>
			<td>{children}</td>
		</tr>
	);
}
