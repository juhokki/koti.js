import type {
	ConfigErrorBody,
	ParametersInfo,
	SaveAssetsConfigRequest,
	SystemState,
	IntegrationDeviceTypes
} from "../../../shared/api";
import type { AssetConfig, DeviceConfig } from "../../../shared/config";
import { isConfigErrorCode } from "../../../shared/constants";
import ConfigError from "./ConfigError";
import ConflictError from "./ConflictError";
import AuthUtil from "../util/AuthUtil";

class SystemApi {
	async getSystemStats(): Promise<SystemState> {
		const url = "/api/system";
		const options = {
			method: "GET",
			headers: {
				Authorization: AuthUtil.buildAuthorization()
			}
		};

		const response = await fetch(url, options);

		return (await response.json()) as SystemState;
	}

	// Saves all devices and assets. The server restarts to take them into use.
	// The version is that of the assets the changes are based on. Throws a
	// ConflictError if they have changed on the server, and a ConfigError if the
	// server finds an error in them.
	async saveAssetsConfig(
		devices: DeviceConfig[],
		assets: AssetConfig[],
		version: string | undefined
	): Promise<void> {
		const url = "/api/system/assets-config";
		const options = {
			method: "PUT",
			headers: {
				Authorization: AuthUtil.buildAuthorization(),
				"Content-Type": "application/json"
			},
			body: JSON.stringify({
				devices,
				assets,
				version
			} satisfies SaveAssetsConfigRequest)
		};

		const response = await fetch(url, options);

		if (response.status === 409) {
			throw new ConflictError();
		}

		if (!response.ok) {
			const body = (await response
				.json()
				.catch(() => null)) as Partial<ConfigErrorBody> | null;
			if (isConfigErrorCode(body?.code)) {
				throw new ConfigError(
					body.code,
					body.message ?? body.code,
					body.values
				);
			}
			throw new Error(
				body?.message ??
					`Request failed with status ${String(response.status)}`
			);
		}
	}

	async getDeviceTypes(): Promise<IntegrationDeviceTypes[]> {
		const url = "/api/system/device-types";
		const options = {
			method: "GET",
			headers: {
				Authorization: AuthUtil.buildAuthorization()
			}
		};

		const response = await fetch(url, options);

		if (!response.ok) {
			throw new Error(
				`Request failed with status ${String(response.status)}`
			);
		}

		return (await response.json()) as IntegrationDeviceTypes[];
	}

	async getIntegration(name: string): Promise<ParametersInfo> {
		const url = `/api/system/integration?name=${encodeURIComponent(name)}`;
		const options = {
			method: "GET",
			headers: {
				Authorization: AuthUtil.buildAuthorization()
			}
		};

		const response = await fetch(url, options);

		if (!response.ok) {
			throw new Error(
				`Request failed with status ${String(response.status)}`
			);
		}

		return (await response.json()) as ParametersInfo;
	}

	async getService(name: string): Promise<ParametersInfo> {
		const url = `/api/system/service?name=${encodeURIComponent(name)}`;
		const options = {
			method: "GET",
			headers: {
				Authorization: AuthUtil.buildAuthorization()
			}
		};

		const response = await fetch(url, options);

		if (!response.ok) {
			throw new Error(
				`Request failed with status ${String(response.status)}`
			);
		}

		return (await response.json()) as ParametersInfo;
	}
}

export default new SystemApi();
