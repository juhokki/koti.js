import { useContext, useId, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import InfoIcon from "@mui/icons-material/Info";
import LockIcon from "@mui/icons-material/Lock";
import UserError from "../../api/UserError";
import UsersApi from "../../api/UsersApi";
import { UserContext } from "../../context/UserContext";
import useGoBack from "../../hooks/useGoBack";
import useUsers from "../../hooks/useUsers";
import { languageNames } from "../../i18n/languageNames";
import {
	Locale,
	MIN_PASSWORD_LENGTH,
	UserRole
} from "../../../../shared/constants";
import type { User } from "../../../../shared/model";
import DeleteButton from "../common/DeleteButton";
import FormRow from "../common/FormRow";
import ManagementHeader from "../common/ManagementHeader";
import SaveButton from "../common/SaveButton";
import SelectRow from "../common/SelectRow";

const LIST_PATH = "/system/users";

function UserForm({ existing }: { existing: User | undefined }) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const goBack = useGoBack();
	const { user: currentUser } = useContext(UserContext);
	const id = useId();
	const [username, setUsername] = useState(existing?.username ?? "");
	const [role, setRole] = useState<UserRole>(existing?.role ?? UserRole.User);
	const [locale, setLocale] = useState<Locale>(
		existing?.locale ?? currentUser?.locale ?? Locale.Finnish
	);
	const [password, setPassword] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const isOwn =
		existing !== undefined && existing.username === currentUser?.username;
	const minLength = { min: MIN_PASSWORD_LENGTH };
	// Existing users keep their password when no new one is given.
	const passwordRequired = !existing || password !== "";
	const saveDisabledReason = !username.trim()
		? t("users.usernameRequired")
		: passwordRequired && password.length < MIN_PASSWORD_LENGTH
			? t("users.errors.passwordTooShort", minLength)
			: "";

	const save = () => {
		if (saveDisabledReason || saving) {
			return;
		}
		setSaving(true);
		setError("");
		(existing
			? UsersApi.updateUser(existing.username, {
					role,
					locale,
					...(password && { password })
				})
			: UsersApi.createUser({ username, role, locale, password })
		)
			.then(() => {
				goBack(LIST_PATH);
			})
			.catch((e: unknown) => {
				console.log(e);
				setError(
					e instanceof UserError
						? t(`users.errors.${e.code}`, minLength)
						: t("common.saveFailed", {
								reason:
									e instanceof Error ? e.message : String(e)
							})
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
			<div className="grid-item full-width">
				<h3 className="centered underline">
					<InfoIcon />
					<span>{t("common.details")}</span>
				</h3>
				<table className="margin-top">
					<tbody>
						<FormRow
							id={`${id}-username`}
							label={t("user.username")}
						>
							{existing ? (
								<span
									id={`${id}-username`}
									aria-labelledby={`${id}-username-label`}
								>
									{existing.username}
								</span>
							) : (
								<input
									id={`${id}-username`}
									type="text"
									autoComplete="off"
									autoCapitalize="none"
									value={username}
									onChange={(event) => {
										setUsername(event.target.value);
									}}
								/>
							)}
						</FormRow>
						<SelectRow
							id={`${id}-role`}
							label={t("users.role")}
							value={role}
							options={[
								UserRole.Admin,
								UserRole.User,
								UserRole.Api
							].map((option) => [
								option,
								t(`users.roles.${option}`)
							])}
							disabled={isOwn}
							hint={
								isOwn
									? t("users.errors.ownRole")
									: t(`users.roleDescriptions.${role}`)
							}
							onChange={setRole}
						/>
						<SelectRow
							id={`${id}-locale`}
							label={t("user.language")}
							value={locale}
							options={Object.values(Locale).map((option) => [
								option,
								languageNames[option]
							])}
							onChange={setLocale}
						/>
					</tbody>
				</table>
			</div>
			<div className="grid-item full-width">
				<h3 className="centered underline">
					<LockIcon />
					<span>{t("login.password")}</span>
				</h3>
				{isOwn ? (
					<div style={{ padding: "var(--spacing)" }}>
						<div className="hint grid-sub-item">
							{t("users.ownPassword")}
						</div>
					</div>
				) : (
					<table className="margin-top">
						<tbody>
							<FormRow
								id={`${id}-password`}
								label={
									existing
										? t("user.newPassword")
										: t("login.password")
								}
								hint={
									existing
										? t("users.passwordHint")
										: t(
												"users.errors.passwordTooShort",
												minLength
											)
								}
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
						</tbody>
					</table>
				)}
			</div>
			{error && (
				<div
					role="alert"
					className="message error grid-item full-width"
				>
					{error}
				</div>
			)}
			<div className="buttons">
				{existing && (
					<DeleteButton
						disabledReason={
							isOwn ? t("users.errors.ownDelete") : ""
						}
						onClick={() => {
							Promise.resolve(
								navigate(
									`${LIST_PATH}/${encodeURIComponent(existing.username)}/delete`
								)
							).catch(console.log);
						}}
					/>
				)}
				<SaveButton
					disabledReason={saveDisabledReason}
					disabled={saving}
				/>
			</div>
		</form>
	);
}

// Edits the user of the URL, or creates a new one.
export default function UserEdit() {
	const { t } = useTranslation();
	const { username } = useParams();
	const { users, error } = useUsers();
	const user = users?.find((user) => user.username === username);
	return (
		<section>
			<ManagementHeader
				icon="person"
				title={username ?? t("users.new")}
				backPath={LIST_PATH}
			/>
			<section className="content">
				{error ? (
					<div role="alert" className="message error">
						{t("common.fetchFailed")}
					</div>
				) : !users ? (
					<div className="loader-container">
						<div className="loader"></div>
					</div>
				) : username !== undefined && !user ? (
					<div className="centered">{t("users.notFound")}</div>
				) : (
					<UserForm key={user?.username ?? ""} existing={user} />
				)}
			</section>
		</section>
	);
}
