import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import useUsers from "../../hooks/useUsers";
import type { User } from "../../../../shared/model";
import ManagementHeader from "../common/ManagementHeader";

function UserList({
	users,
	onEdit
}: {
	users: User[];
	onEdit: (username: string) => void;
}) {
	const { t, i18n } = useTranslation();
	return (
		<div className="grid-item full-width">
			<h3 className="centered underline">
				<PeopleIcon />
				<span>{t("users.title")}</span>
			</h3>
			<table className="margin-top">
				<thead>
					<tr className="underline">
						<th>{t("user.username")}</th>
						<th>{t("users.role")}</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{[...users]
						.sort((first, second) =>
							first.username.localeCompare(
								second.username,
								i18n.language
							)
						)
						.map(({ username, role }) => (
							<tr key={username}>
								<th>
									<div>
										<PersonIcon />
										<span>{username}</span>
									</div>
								</th>
								<td>{t(`users.roles.${role}`)}</td>
								<td className="narrow-cell">
									<button
										type="button"
										aria-label={t("users.edit", {
											name: username
										})}
										onClick={() => {
											onEdit(username);
										}}
									>
										<EditIcon />
										<span>{t("common.edit")}</span>
									</button>
								</td>
							</tr>
						))}
				</tbody>
			</table>
		</div>
	);
}

export default function UserManagement() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { users, error } = useUsers();
	const open = (path: string) => {
		Promise.resolve(navigate(`/system/users/${path}`)).catch(console.log);
	};
	return (
		<section>
			<ManagementHeader
				icon="people"
				title={t("users.title")}
				backPath="/system"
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
				) : (
					<div className="grid">
						<UserList
							users={users}
							onEdit={(username) => {
								open(encodeURIComponent(username));
							}}
						/>
						<div className="buttons">
							<button
								type="button"
								onClick={() => {
									open("new");
								}}
							>
								<AddIcon />
								<span>{t("users.new")}</span>
							</button>
						</div>
					</div>
				)}
			</section>
		</section>
	);
}
