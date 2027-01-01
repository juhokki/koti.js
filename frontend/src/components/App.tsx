import { useEffect, useRef } from "react";
import {
	Routes,
	Route,
	Outlet,
	useNavigate,
	useLocation
} from "react-router-dom";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import theme from "./mui-theme";
import socket from "../socket";
import { AppContextProvider } from "../context/AppContext";
import { ChatContextProvider } from "../context/ChatContext";
import { UserContextProvider } from "../context/UserContext";
import { AssetsContextProvider } from "../context/AssetsContext";
import { ValuesContextProvider } from "../context/ValuesContext";
import { ShoppingListContextProvider } from "../context/ShoppingListContext";
import { AlarmsContextProvider } from "../context/AlarmsContext";
import ErrorBoundary from "./common/ErrorBoundary";
import RequireAdmin from "./common/RequireAdmin";
import RestartScreen from "./common/RestartScreen";
import Home from "./home/Home";
import User from "./user/User";
import UserDetails from "./user/UserDetails";
import Login from "./login/Login";
import ShoppingList from "./shoppinglist/ShoppingListView";
import RecipeList from "./recipes/RecipeList";
import RecipeDetails from "./recipes/RecipeDetails";
import RecipeDelete from "./recipes/RecipeDelete";
import RecipeShoppingList from "./recipes/RecipeShoppingList";
import RecipeEdit from "./recipes/RecipeEdit";
import Alarms from "./alarms/Alarms";
import Analytics from "./analytics/Analytics";
import System from "./system/System";
import Logs from "./system/Logs";
import Metrics from "./system/Metrics";
import Integration from "./system/Integration";
import Service from "./system/Service";
import PullToRefresh from "./PullToRefresh";
import AssetView from "./assets/AssetView";
import DeviceLayout from "./devices/DeviceLayout";
import DeviceView from "./devices/DeviceView";
import DeviceHistory from "./devices/DeviceHistory";
import DeviceAlarms from "./devices/DeviceAlarms";
import DeviceAssets from "./devices/DeviceAssets";
import DeviceSchedules from "./devices/DeviceSchedules";
import DeviceActions from "./devices/DeviceActions";
import DeviceActionScript from "./devices/DeviceActionScript";
import AssetManagement from "./system/AssetManagement";
import AssetEdit from "./system/AssetEdit";
import AssetSelection from "./system/AssetSelection";
import DeviceManagement from "./system/DeviceManagement";
import DeviceEdit from "./system/DeviceEdit";
import MeasurementEdit, { MeasurementDraft } from "./system/MeasurementEdit";
import {
	ActionEdit,
	AlarmEdit,
	MeasurementItemDelete,
	ScheduleEdit
} from "./system/MeasurementItemEdit";
import MeasurementSelection from "./system/MeasurementSelection";
import AssetDelete from "./system/AssetDelete";
import AssetSummarySelection from "./system/AssetSummarySelection";
import DeviceDelete from "./system/DeviceDelete";
import UserManagement from "./system/UserManagement";
import UserEdit from "./system/UserEdit";
import UserDelete from "./system/UserDelete";

// Pages of an asset or device draft, for both new and existing ones.
const assetDraftRoutes = (
	<>
		<Route index element={<AssetEdit />} />
		<Route path="links" element={<AssetSelection field="links" />} />
		<Route path="devices" element={<AssetSelection field="deviceIds" />} />
		<Route path="summary" element={<AssetSummarySelection />} />
	</>
);

const deviceDraftRoutes = (
	<>
		<Route index element={<DeviceEdit />} />
		<Route path="measurements" element={<MeasurementSelection />} />
		<Route
			path="measurements/:measurementId"
			element={<MeasurementDraft />}
		>
			<Route path="edit" element={<MeasurementEdit />} />
			<Route path="alarms/:index" element={<AlarmEdit />} />
			<Route
				path="alarms/:index/delete"
				element={<MeasurementItemDelete kind="alarms" />}
			/>
			<Route path="actions/:index" element={<ActionEdit />} />
			<Route
				path="actions/:index/delete"
				element={<MeasurementItemDelete kind="actions" />}
			/>
			<Route path="schedules/:index" element={<ScheduleEdit />} />
			<Route
				path="schedules/:index/delete"
				element={<MeasurementItemDelete kind="schedules" />}
			/>
		</Route>
	</>
);

function isUnauthorizedError(error: unknown) {
	const data = (error as { data?: { type?: unknown } } | null)?.data;

	return data?.type === "UnauthorizedError";
}

export default function App() {
	const jwt = localStorage.getItem("jwt");
	const location = useLocation();
	const pathname = location.pathname;
	const navigate = useNavigate();

	// useNavigate returns a new function on navigation, keep the latest in a
	// ref so the socket is not reconnected on every navigation.
	const navigateRef = useRef(navigate);

	useEffect(() => {
		navigateRef.current = navigate;
	}, [navigate]);

	useEffect(() => {
		if (!jwt) {
			return;
		}

		// An expired or otherwise rejected token: log out and go to login.
		const onConnectError = (error: Error) => {
			if (isUnauthorizedError(error)) {
				localStorage.removeItem("jwt");
				socket.disconnect();
				Promise.resolve(
					navigateRef.current("/login", { replace: true })
				).catch(console.log);
			}
		};

		socket.on("connect_error", onConnectError);
		socket.connect();

		return () => {
			socket.off("connect_error", onConnectError);
		};
	}, [jwt]);

	useEffect(() => {
		if (!jwt && pathname !== "/login") {
			Promise.resolve(navigate("/login", { replace: true })).catch(
				console.log
			);
		}
	}, [jwt, pathname, navigate]);

	const getHeader = () => {
		if (pathname === "/") {
			return (
				<section className="header">
					<h1>
						<span className="left">Koti</span>
						<span className="right">
							<User />
						</span>
					</h1>
				</section>
			);
		}
	};

	return (
		<ThemeProvider theme={theme}>
			<CssBaseline enableColorScheme />
			<AppContextProvider>
				<UserContextProvider>
					<ChatContextProvider>
						<AssetsContextProvider>
							<ValuesContextProvider>
								<ShoppingListContextProvider>
									<AlarmsContextProvider>
										<PullToRefresh />
										<RestartScreen />
										{getHeader()}
										<ErrorBoundary resetKey={pathname}>
											<Routes>
												<Route
													path="/"
													element={<Home />}
												/>
												<Route
													path="devices/:deviceId"
													element={<DeviceLayout />}
												>
													<Route
														index
														element={<DeviceView />}
													/>
													<Route
														path="history"
														element={
															<DeviceHistory />
														}
													/>
													<Route
														path="alarms"
														element={
															<DeviceAlarms />
														}
													/>
													<Route
														path="schedules"
														element={
															<DeviceSchedules />
														}
													/>
													<Route
														path="actions"
														element={
															<DeviceActions />
														}
													/>
													<Route
														path="script"
														element={
															<DeviceActionScript />
														}
													/>
													<Route
														path="assets"
														element={
															<DeviceAssets />
														}
													/>
												</Route>
												<Route
													path="/login"
													element={<Login />}
												/>
												<Route
													path="/user"
													element={<UserDetails />}
												/>
												<Route
													path="assets/*"
													element={<AssetView />}
												/>
												<Route
													path="shoppinglist"
													element={<ShoppingList />}
												/>
												<Route
													path="recipes"
													element={<RecipeList />}
												/>
												<Route
													path="recipes/new"
													element={<RecipeEdit />}
												/>
												<Route
													path="recipes/:recipeId"
													element={<RecipeDetails />}
												/>
												<Route
													path="recipes/:recipeId/delete"
													element={<RecipeDelete />}
												/>
												<Route
													path="recipes/:recipeId/shoppinglist"
													element={
														<RecipeShoppingList />
													}
												/>
												<Route
													path="recipes/:recipeId/edit"
													element={<RecipeEdit />}
												/>
												<Route
													path="analytics"
													element={<Analytics />}
												/>
												<Route
													path="alarms"
													element={<Alarms />}
												/>
												<Route
													element={<RequireAdmin />}
												>
													<Route
														path="system/assets"
														element={
															<AssetManagement />
														}
													/>
													<Route
														path="system/assets/new"
														element={
															<AssetManagement
																create
															/>
														}
													>
														{assetDraftRoutes}
													</Route>
													<Route
														path="system/assets/:assetId"
														element={
															<AssetManagement />
														}
													>
														{assetDraftRoutes}
														<Route
															path="delete"
															element={
																<AssetDelete />
															}
														/>
													</Route>
													<Route
														path="system/devices"
														element={
															<DeviceManagement />
														}
													/>
													<Route
														path="system/devices/new"
														element={
															<DeviceManagement
																create
															/>
														}
													>
														{deviceDraftRoutes}
													</Route>
													<Route
														path="system/devices/:deviceId"
														element={
															<DeviceManagement />
														}
													>
														{deviceDraftRoutes}
														<Route
															path="delete"
															element={
																<DeviceDelete />
															}
														/>
													</Route>
													<Route
														path="system/users"
														element={
															<UserManagement />
														}
													/>
													<Route
														path="system/users/new"
														element={<UserEdit />}
													/>
													<Route
														path="system/users/:username"
														element={<UserEdit />}
													/>
													<Route
														path="system/users/:username/delete"
														element={<UserDelete />}
													/>
													<Route
														path="system"
														element={<System />}
													/>
													<Route
														path="system/logs"
														element={<Logs />}
													/>
													<Route
														path="system/metrics"
														element={<Metrics />}
													/>
													<Route
														path="system/integrations/:name"
														element={
															<Integration />
														}
													/>
													<Route
														path="system/services/:name"
														element={<Service />}
													/>
												</Route>
											</Routes>
										</ErrorBoundary>
										<Outlet />
									</AlarmsContextProvider>
								</ShoppingListContextProvider>
							</ValuesContextProvider>
						</AssetsContextProvider>
					</ChatContextProvider>
				</UserContextProvider>
			</AppContextProvider>
		</ThemeProvider>
	);
}
