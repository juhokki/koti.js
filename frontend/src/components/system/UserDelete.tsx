import { useContext } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import UsersApi from "../../api/UsersApi";
import { UserContext } from "../../context/UserContext";
import useUsers from "../../hooks/useUsers";
import DeleteConfirmation from "../common/DeleteConfirmation";

export default function UserDelete() {
	const { t } = useTranslation();
	const { username = "" } = useParams();
	const { user: currentUser } = useContext(UserContext);
	const { users, error } = useUsers();
	const unavailable = error
		? t("common.fetchFailed")
		: username === currentUser?.username
			? t("users.errors.ownDelete")
			: users?.some((user) => user.username === username)
				? ""
				: t("users.notFound");
	return (
		<DeleteConfirmation
			title={t("users.delete")}
			backPath={`/system/users/${encodeURIComponent(username)}`}
			donePath="/system/users"
			unavailable={unavailable}
			loading={!users && !error}
			onDelete={() => UsersApi.deleteUser(username)}
		>
			{!unavailable && (
				<>
					<p>{t("users.confirmDelete", { name: username })}</p>
					<p>{t("users.recipesMove")}</p>
				</>
			)}
		</DeleteConfirmation>
	);
}
