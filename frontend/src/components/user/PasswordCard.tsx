import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import LockIcon from "@mui/icons-material/Lock";
import socket from "../../socket";
import UserApi from "../../api/UserApi";
import UserError from "../../api/UserError";
import { MIN_PASSWORD_LENGTH } from "../../../../shared/constants";
import FormRow from "../common/FormRow";
import SaveButton from "../common/SaveButton";

const emptyPasswords = { current: "", next: "", repeated: "" };

// Changes the password of the logged in user.
export default function PasswordCard() {
	const { t } = useTranslation();
	const id = useId();
	const [passwords, setPasswords] = useState(emptyPasswords);
	const [saving, setSaving] = useState(false);
	const [saved, setSaved] = useState(false);
	const [error, setError] = useState("");
	const minLength = { min: MIN_PASSWORD_LENGTH };
	const { current, next, repeated } = passwords;
	const disabledReason = !current
		? t("user.currentPasswordRequired")
		: next.length < MIN_PASSWORD_LENGTH
			? t("users.errors.passwordTooShort", minLength)
			: next !== repeated
				? t("user.passwordsDiffer")
				: "";

	const save = async () => {
		if (disabledReason || saving) {
			return;
		}
		setSaving(true);
		setSaved(false);
		setError("");
		// The current token stops working before the new one is received, so the
		// socket must not reconnect in between.
		socket.disconnect();

		try {
			const token = await UserApi.changePassword(current, next);
			localStorage.setItem("jwt", token);
			setPasswords(emptyPasswords);
			setSaved(true);
		} catch (e) {
			console.log("Failed to change the password.", e);
			setError(
				e instanceof UserError
					? t(`users.errors.${e.code}`, minLength)
					: t("user.passwordFailed")
			);
		} finally {
			socket.connect();
			setSaving(false);
		}
	};

	const fields = [
		["current", t("user.currentPassword"), "current-password"],
		["next", t("user.newPassword"), "new-password"],
		["repeated", t("user.repeatPassword"), "new-password"]
	] as const;

	return (
		<form
			className="grid-item"
			onSubmit={(event) => {
				event.preventDefault();
				void save();
			}}
		>
			<h3 className="centered underline">
				<LockIcon />
				<span>{t("user.changePassword")}</span>
			</h3>
			<table className="margin-top">
				<tbody>
					{fields.map(([field, label, autoComplete]) => (
						<FormRow
							key={field}
							id={`${id}-${field}`}
							label={label}
						>
							<input
								id={`${id}-${field}`}
								type="password"
								autoComplete={autoComplete}
								value={passwords[field]}
								onChange={(event) => {
									setSaved(false);
									setPasswords({
										...passwords,
										[field]: event.target.value
									});
								}}
							/>
						</FormRow>
					))}
				</tbody>
			</table>
			{error && (
				<div role="alert" className="message error">
					{error}
				</div>
			)}
			{saved && (
				<div role="status" className="centered margin-top">
					{t("user.passwordChanged")}
				</div>
			)}
			<div className="buttons">
				<SaveButton disabledReason={disabledReason} disabled={saving} />
			</div>
		</form>
	);
}
