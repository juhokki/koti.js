import type { ReactNode } from "react";

interface FormRowProps {
	id: string;
	label: string;
	// Guide text below the control.
	hint?: string | undefined;
	children: ReactNode;
}

// A labelled table row for a form control. MUI controls can refer to the
// label with `${id}-label`.
export default function FormRow({ id, label, hint, children }: FormRowProps) {
	return (
		<tr className="form-row">
			<th>
				<label id={`${id}-label`} htmlFor={id}>
					{label}
				</label>
			</th>
			<td>
				{children}
				{hint && (
					<div className="margin-top">
						<div className="hint grid-sub-item">{hint}</div>
					</div>
				)}
			</td>
		</tr>
	);
}
