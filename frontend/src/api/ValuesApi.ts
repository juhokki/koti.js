import type { ControlValueRequest } from "../../../shared/api";
import AuthUtil from "../util/AuthUtil";
import { ValueType, Value } from "../../../shared/model";

class ValuesApi {
	async control(deviceId: string, measurementId: string, value: ValueType) {
		const url = "/api/values";
		const options = {
			method: "PUT",
			headers: {
				Authorization: AuthUtil.buildAuthorization(),
				"Content-Type": "application/json"
			},
			body: JSON.stringify({
				deviceId,
				measurementId,
				value
			} satisfies ControlValueRequest)
		};

		const response = await fetch(url, options);

		if (!response.ok) {
			throw new Error(
				`Request failed with status ${String(response.status)}`
			);
		}
	}

	async getDeviceValues(
		deviceId: string,
		startTime: number,
		endTime: number
	): Promise<Value[]> {
		const url = `/api/values/${deviceId}?startTime=${startTime.toString()}&endTime=${endTime.toString()}`;
		const options = {
			method: "GET",
			headers: {
				Authorization: AuthUtil.buildAuthorization()
			}
		};

		const response = await fetch(url, options);

		return (await response.json()) as Value[];
	}
}

export default new ValuesApi();
