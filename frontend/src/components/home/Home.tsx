import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import RoomPreferencesIcon from "@mui/icons-material/RoomPreferences";
import NotificationsIcon from "@mui/icons-material/Notifications";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import RestaurantMenuIcon from "@mui/icons-material/RestaurantMenu";
import SettingsIcon from "@mui/icons-material/Settings";
import InsightsIcon from "@mui/icons-material/Insights";
import { AlarmsContext } from "../../context/AlarmsContext";
import { AppContext } from "../../context/AppContext";
import { UserContext } from "../../context/UserContext";
import { UserRole } from "../../../../shared/constants";

export default function Home() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const context = useContext(AlarmsContext);
	const alarms = context.alarms;
	const { failedIntegrations } = useContext(AppContext);
	const { user } = useContext(UserContext);
	const goToAssets = () => {
		Promise.resolve(navigate("/assets/")).catch(console.log);
	};
	const goToShoppingList = () => {
		Promise.resolve(navigate("/shoppinglist/")).catch(console.log);
	};
	const goToRecipes = () => {
		Promise.resolve(navigate("/recipes/")).catch(console.log);
	};
	const goToAlarms = () => {
		Promise.resolve(navigate("/alarms/")).catch(console.log);
	};
	const goToAnalytics = () => {
		Promise.resolve(navigate("/analytics/")).catch(console.log);
	};
	const goToSystem = () => {
		Promise.resolve(navigate("/system/")).catch(console.log);
	};

	return (
		<div className="grid">
			<div className="grid-item">
				<h3 onClick={goToAssets} className="centered clickable">
					<RoomPreferencesIcon />
					<span>{t("home.homeControl")}</span>
				</h3>
			</div>
			<div className="grid-item">
				<h3
					onClick={goToAlarms}
					className={
						alarms && alarms.length > 0
							? "danger centered clickable"
							: "centered clickable"
					}
				>
					<NotificationsIcon />
					<span>{t("alarms.title")}</span>
				</h3>
			</div>
			<div className="grid-item">
				<h3 onClick={goToShoppingList} className="centered clickable">
					<ShoppingCartIcon />
					<span>{t("shoppingList.title")}</span>
				</h3>
			</div>
			<div className="grid-item">
				<h3 onClick={goToRecipes} className="centered clickable">
					<RestaurantMenuIcon />
					<span>{t("recipes.title")}</span>
				</h3>
			</div>
			<div className="grid-item">
				<h3 onClick={goToAnalytics} className="centered clickable">
					<InsightsIcon />
					<span>{t("analytics.title")}</span>
				</h3>
			</div>
			{user?.role === UserRole.Admin && (
				<div className="grid-item">
					<h3
						onClick={goToSystem}
						className={
							failedIntegrations && failedIntegrations.length > 0
								? "danger centered clickable"
								: "centered clickable"
						}
					>
						<SettingsIcon />
						<span>{t("system.title")}</span>
					</h3>
				</div>
			)}
		</div>
	);
}
