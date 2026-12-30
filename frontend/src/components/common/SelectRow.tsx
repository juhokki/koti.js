import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import FormRow from "./FormRow";

// A labelled table row with a select.
export default function SelectRow<T extends string>({
	id,
	label,
	value,
	options,
	disabled = false,
	hint,
	onChange
}: {
	id: string;
	label: string;
	value: T;
	options: [T, string][];
	disabled?: boolean;
	// Guide text below the select.
	hint?: string | undefined;
	onChange: (value: T) => void;
}) {
	return (
		<FormRow id={id} label={label} hint={hint}>
			<Select
				labelId={`${id}-label`}
				size="small"
				fullWidth
				value={value}
				disabled={disabled}
				onChange={(event) => {
					onChange(event.target.value as T);
				}}
			>
				{options.map(([option, text]) => (
					<MenuItem key={option} value={option}>
						{text}
					</MenuItem>
				))}
			</Select>
		</FormRow>
	);
}
