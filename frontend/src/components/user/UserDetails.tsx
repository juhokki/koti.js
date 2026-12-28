import { useContext, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import FingerprintIcon from "@mui/icons-material/Fingerprint";
import TextFieldsIcon from "@mui/icons-material/TextFields";
import LanguageIcon from "@mui/icons-material/Language";
import PersonIcon from "@mui/icons-material/Person";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import NotificationsIcon from "@mui/icons-material/Notifications";
import AccountCircleOutlinedIcon from "@mui/icons-material/AccountCircleOutlined";
import ExitToAppOutlinedIcon from "@mui/icons-material/ExitToAppOutlined";
import Switch from "@mui/material/Switch";
import socket from "../../socket";
import { UserContext } from "../../context/UserContext";
import WebPushApi from "../../api/WebPushApi";

const SERVICE_WORKER_TIMEOUT_MS = 10_000;

function isWebPushSupported() {
	return "serviceWorker" in navigator && "PushManager" in window;
}

// The ready promise never settles if registering the service worker failed.
async function getServiceWorker(): Promise<ServiceWorkerRegistration> {
	let timeoutId: number | undefined;
	const timeout = new Promise<never>((_, reject) => {
		timeoutId = window.setTimeout(() => {
			reject(new Error("Service worker is not ready."));
		}, SERVICE_WORKER_TIMEOUT_MS);
	});

	try {
		return await Promise.race([navigator.serviceWorker.ready, timeout]);
	} finally {
		window.clearTimeout(timeoutId);
	}
}

export default function User() {
	const navigate = useNavigate();
	const context = useContext(UserContext);
	const user = context.user;
	const supported = isWebPushSupported();
	const [loading, setLoading] = useState(supported);
	const [error, setError] = useState(false);
	const [publicKey, setPublicKey] = useState("");
	const [webPushEnabled, setWebPushEnabled] = useState(false);

	const goBack = () => {
		Promise.resolve(navigate("/")).catch(console.log);
	};
	const logout = () => {
		context.setUser(null);
		localStorage.removeItem("jwt");
		socket.disconnect();
		Promise.resolve(navigate("/login", { replace: true })).catch(
			console.log
		);
	};
	const onWebPushToggled = async (checked: boolean) => {
		setLoading(true);
		setError(false);

		try {
			const reg = await getServiceWorker();

			if (checked) {
				const subscription = await reg.pushManager.subscribe({
					userVisibleOnly: true,
					applicationServerKey: publicKey
				});

				await WebPushApi.subscribe(subscription);
				setWebPushEnabled(true);
			} else {
				const subscription = await reg.pushManager.getSubscription();

				if (subscription) {
					await subscription.unsubscribe();
					await WebPushApi.cancelSubscription(subscription);
				}

				setWebPushEnabled(false);
			}
		} catch (e) {
			console.log("Failed to toggle web push.", e);
			setError(true);
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		if (!supported) {
			return;
		}

		const checkSubscription = async () => {
			const reg = await getServiceWorker();
			const subscription = await reg.pushManager.getSubscription();

			setPublicKey(await WebPushApi.getPublicKey());

			if (subscription) {
				const { status } =
					await WebPushApi.checkSubscription(subscription);
				setWebPushEnabled(status);
			}
		};

		checkSubscription()
			.catch((e: unknown) => {
				setError(true);
				console.log(e);
			})
			.finally(() => {
				setLoading(false);
			});
	}, [supported]);

	if (!user) {
		return (
			<div className="loader-container">
				<div className="loader"></div>
			</div>
		);
	}

	return (
		<section>
			<section className="header">
				<h2>
					<div className="left">
						<IconAction label="Takaisin" onClick={goBack}>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<PersonIcon />
						<span>Käyttäjä</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="content">
				<div className="grid">
					<div className="grid-item">
						<h3 className="centered underline">
							<NotificationsIcon />
							<span>Ilmoitukset</span>
						</h3>
						<table className="margin-top">
							<tbody>
								<tr>
									<th>
										<div>
											<FingerprintIcon />
											<span>Kytke päälle</span>
										</div>
									</th>
									<td>
										<Switch
											checked={webPushEnabled}
											disabled={loading || !publicKey}
											onChange={(event, checked) => {
												onWebPushToggled(checked).catch(
													(e: unknown) => {
														console.log(e);
													}
												);
											}}
										/>
									</td>
								</tr>
							</tbody>
						</table>
						{!supported && (
							<div className="centered margin-top">
								Selain ei tue ilmoituksia.
							</div>
						)}
						{error && (
							<div role="alert" className="message error">
								Ilmoitusten asettaminen ei onnistunut.
							</div>
						)}
					</div>
					<div className="grid-item">
						<h3 className="centered underline">
							<AccountCircleOutlinedIcon />
							<span>Käyttäjä</span>
						</h3>
						<table className="margin-top">
							<tbody>
								<tr>
									<th>
										<div>
											<TextFieldsIcon />
											<span>Käyttäjänimi</span>
										</div>
									</th>
									<td>
										<span>{user.username}</span>
									</td>
								</tr>
								<tr>
									<th>
										<div>
											<LanguageIcon />
											<span>Kieli</span>
										</div>
									</th>
									<td>
										<span>{user.locale}</span>
									</td>
								</tr>
								<tr>
									<td colSpan={2}>
										<div className="margin-top centered">
											<button
												onClick={logout}
												type="button"
												className="danger clickable"
											>
												<ExitToAppOutlinedIcon />
												<span>Kirjaudu ulos</span>
											</button>
										</div>
									</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</section>
		</section>
	);
}
