import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import PersonIcon from "@mui/icons-material/Person";
import SetupApi from "../../api/SetupApi";
import UserError from "../../api/UserError";
import {
	isLocale,
	Locale,
	MIN_PASSWORD_LENGTH
} from "../../../../shared/constants";
import FormRow from "../common/FormRow";
import SaveButton from "../common/SaveButton";

// Creates the first admin of a new installation.
export default function AdminSetup({
	onCreated
}: {
	onCreated: (token: string) => void;
}) {
	const { t, i18n } = useTranslation();
	const id = useId();
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [repeated, setRepeated] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const minLength = { min: MIN_PASSWORD_LENGTH };
	const disabledReason = !username.trim()
		? t("users.usernameRequired")
		: password.length < MIN_PASSWORD_LENGTH
			? t("users.errors.passwordTooShort", minLength)
			: password !== repeated
				? t("setup.passwordsDiffer")
				: "";

	const save = () => {
		if (disabledReason || saving) {
			return;
		}
		setSaving(true);
		setError("");
		SetupApi.createAdmin({
			username,
			password,
			// The language the page is shown in.
			locale: isLocale(i18n.language) ? i18n.language : Locale.Finnish
		})
			.then(onCreated)
			.catch((e: unknown) => {
				console.log(e);
				setError(
					e instanceof UserError
						? t(`users.errors.${e.code}`, minLength)
						: t("setup.failed")
				);
				setSaving(false);
			});
	};

	return (
		<form
			className="grid"
			onSubmit={(event) => {
				event.preventDefault();
				save();
			}}
		>
			<div className="grid-item">
				<h3 className="centered underline">
					<PersonIcon />
					<span>{t("setup.title")}</span>
				</h3>
				<table className="margin-top">
					<tbody>
						<FormRow
							id={`${id}-username`}
							label={t("user.username")}
						>
							<input
								id={`${id}-username`}
								type="text"
								autoComplete="username"
								autoCapitalize="none"
								value={username}
								onChange={(event) => {
									setUsername(event.target.value);
								}}
							/>
						</FormRow>
						<FormRow
							id={`${id}-password`}
							label={t("login.password")}
							hint={t("users.errors.passwordTooShort", minLength)}
						>
							<input
								id={`${id}-password`}
								type="password"
								autoComplete="new-password"
								value={password}
								onChange={(event) => {
									setPassword(event.target.value);
								}}
							/>
						</FormRow>
						<FormRow
							id={`${id}-repeated`}
							label={t("setup.repeatPassword")}
						>
							<input
								id={`${id}-repeated`}
								type="password"
								autoComplete="new-password"
								value={repeated}
								onChange={(event) => {
									setRepeated(event.target.value);
								}}
							/>
						</FormRow>
					</tbody>
				</table>
				{error && (
					<div role="alert" className="message error">
						{error}
					</div>
				)}
				<div className="buttons">
					<SaveButton
						disabledReason={disabledReason}
						disabled={saving}
					/>
				</div>
			</div>
		</form>
	);
}
