import FormRow from "./FormRow";

interface IdFieldProps {
	id: string;
	value: string;
	// Makes the ID editable. Without it the ID is shown as text.
	onChange?: (value: string) => void;
	onBlur?: () => void;
}

export default function IdField({ id, value, onChange, onBlur }: IdFieldProps) {
	return (
		<FormRow id={id} label="ID">
			{onChange ? (
				<input
					id={id}
					type="text"
					value={value}
					onChange={(event) => {
						onChange(event.target.value);
					}}
					onBlur={onBlur}
				/>
			) : (
				<span id={id} aria-labelledby={`${id}-label`}>
					{value}
				</span>
			)}
		</FormRow>
	);
}
