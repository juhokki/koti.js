import { useContext, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import FingerprintIcon from "@mui/icons-material/Fingerprint";
import TextFieldsIcon from "@mui/icons-material/TextFields";
import LanguageIcon from "@mui/icons-material/Language";
import PersonIcon from "@mui/icons-material/Person";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import IconAction from "../common/IconAction";
import NotificationsIcon from "@mui/icons-material/Notifications";
import AccountCircleOutlinedIcon from "@mui/icons-material/AccountCircleOutlined";
import ExitToAppOutlinedIcon from "@mui/icons-material/ExitToAppOutlined";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Switch from "@mui/material/Switch";
import socket from "../../socket";
import { UserContext } from "../../context/UserContext";
import UserApi from "../../api/UserApi";
import WebPushApi from "../../api/WebPushApi";
import { Locale } from "../../../../shared/constants";
import useGoBack from "../../hooks/useGoBack";

// Shown in the languages themselves, so that everyone finds their own.
const languageNames: Record<Locale, string> = {
	[Locale.Finnish]: "Suomi",
	[Locale.English]: "English"
};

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
	const { t } = useTranslation();
	const navigate = useNavigate();
	const goBack = useGoBack();
	const context = useContext(UserContext);
	const user = context.user;
	const supported = isWebPushSupported();
	const [loading, setLoading] = useState(supported);
	const [error, setError] = useState(false);
	const [publicKey, setPublicKey] = useState("");
	const [webPushEnabled, setWebPushEnabled] = useState(false);
	const [savingLocale, setSavingLocale] = useState(false);
	const [localeError, setLocaleError] = useState(false);

	const logout = () => {
		context.setUser(null);
		localStorage.removeItem("jwt");
		socket.disconnect();
		Promise.resolve(navigate("/login", { replace: true })).catch(
			console.log
		);
	};
	const changeLocale = (locale: Locale) => {
		if (!user) {
			return;
		}

		setSavingLocale(true);
		setLocaleError(false);
		UserApi.setLocale(locale)
			.then(() => {
				context.setUser({ ...user, locale });
			})
			.catch((e: unknown) => {
				console.log("Failed to change the language.", e);
				setLocaleError(true);
			})
			.finally(() => {
				setSavingLocale(false);
			});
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
						<IconAction
							label={t("common.back")}
							onClick={() => {
								goBack("/");
							}}
						>
							<ChevronLeftIcon />
						</IconAction>
					</div>
					<div>
						<PersonIcon />
						<span>{t("user.title")}</span>
					</div>
					<div className="right"></div>
				</h2>
			</section>
			<section className="content">
				<div className="grid">
					<div className="grid-item">
						<h3 className="centered underline">
							<NotificationsIcon />
							<span>{t("user.notifications")}</span>
						</h3>
						<table className="margin-top">
							<tbody>
								<tr>
									<th>
										<div>
											<FingerprintIcon />
											<span>
												{t("user.enableNotifications")}
											</span>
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
								{t("user.notificationsUnsupported")}
							</div>
						)}
						{error && (
							<div role="alert" className="message error">
								{t("user.notificationsFailed")}
							</div>
						)}
					</div>
					<div className="grid-item">
						<h3 className="centered underline">
							<AccountCircleOutlinedIcon />
							<span>{t("user.title")}</span>
						</h3>
						<table className="margin-top">
							<tbody>
								<tr>
									<th>
										<div>
											<TextFieldsIcon />
											<span>{t("user.username")}</span>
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
											<span>{t("user.language")}</span>
										</div>
									</th>
									<td>
										<Select
											size="small"
											fullWidth
											inputProps={{
												"aria-label": t("user.language")
											}}
											value={user.locale}
											disabled={savingLocale}
											onChange={(event) => {
												changeLocale(
													event.target.value
												);
											}}
										>
											{Object.values(Locale).map(
												(locale) => (
													<MenuItem
														key={locale}
														value={locale}
													>
														{languageNames[locale]}
													</MenuItem>
												)
											)}
										</Select>
										{localeError && (
											<div
												role="alert"
												className="danger-text"
											>
												{t("user.languageFailed")}
											</div>
										)}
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
												<span>{t("user.logout")}</span>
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
