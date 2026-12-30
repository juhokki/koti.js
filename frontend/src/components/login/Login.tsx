import { SubmitEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PersonIcon from "@mui/icons-material/Person";
import LockIcon from "@mui/icons-material/Lock";
import socket from "../../socket";
import LoginApi from "../../api/LoginApi";
import SetupApi from "../../api/SetupApi";
import AdminSetup from "./AdminSetup";

export default function Login() {
	const { t } = useTranslation();
	const [error, setError] = useState(false);
	const [loading, setLoading] = useState(false);
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [setupRequired, setSetupRequired] = useState(false);
	const navigate = useNavigate();
	const jwt = localStorage.getItem("jwt");

	useEffect(() => {
		if (jwt) {
			Promise.resolve(navigate("/", { replace: true })).catch(
				console.log
			);
		}
	});

	// A new installation has no users to log in with. The login form is shown
	// meanwhile, and also if this fails.
	useEffect(() => {
		SetupApi.isRequired().then(setSetupRequired).catch(console.log);
	}, []);

	const onLoggedIn = (newJwt: string) => {
		localStorage.setItem("jwt", newJwt);
		socket.connect();
		Promise.resolve(navigate("/", { replace: true })).catch(console.log);
	};

	const handleSubmit = (event: SubmitEvent) => {
		event.preventDefault();

		setError(false);
		setLoading(true);

		LoginApi.login(username, password)
			.then(onLoggedIn)
			.catch((e: unknown) => {
				setError(true);
				setLoading(false);
				console.log(e);
			});
	};

	if (loading) {
		return (
			<div className="loader-container">
				<div className="loader"></div>
			</div>
		);
	}

	return (
		<section className="login-page">
			<section className="header">
				<h1>
					<span className="left">Koti</span>
				</h1>
			</section>
			<section className="content">
				{error && (
					<div className="message error">{t("login.failed")}</div>
				)}
				{setupRequired ? (
					<AdminSetup onCreated={onLoggedIn} />
				) : (
					<form className="grid" onSubmit={handleSubmit}>
						<div className="grid-item">
							<div
								className="margin-bottom"
								style={{
									display: "flex",
									alignItems: "center"
								}}
							>
								<label className="margin-right">
									<PersonIcon />
								</label>
								<input
									onChange={(e) => {
										setUsername(e.target.value);
									}}
									type="text"
									placeholder={t("login.username")}
									autoComplete="username"
									style={{ flexGrow: 1, minWidth: 0 }}
								/>
							</div>
							<div
								className="margin-bottom"
								style={{
									display: "flex",
									alignItems: "center"
								}}
							>
								<label className="margin-right">
									<LockIcon />
								</label>
								<input
									onChange={(e) => {
										setPassword(e.target.value);
									}}
									type="password"
									placeholder={t("login.password")}
									autoComplete="current-password"
									style={{ flexGrow: 1, minWidth: 0 }}
								/>
							</div>
							<div className="buttons">
								<button type="submit">
									{t("login.submit")}
								</button>
							</div>
						</div>
					</form>
				)}
			</section>
		</section>
	);
}
