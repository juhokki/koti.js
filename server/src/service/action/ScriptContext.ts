import Value from "../../model/Value.ts";
import type { ValueType } from "../../../../shared/model.ts";
import type ServiceLocator from "../ServiceLocator.ts";
import logger from "../../util/log/logger.ts";

export default class ScriptContext {
	services: ServiceLocator;

	constructor(services: ServiceLocator) {
		this.services = services;
	}

	// Undefined without a value. Null would be 0 in the comparisons of scripts.
	getValue(deviceId: string, measurementId: string) {
		return (
			this.services
				.getDataService()
				.readLatestValue(deviceId, measurementId)?.value ?? undefined
		);
	}

	controlValue(deviceId: string, measurementId: string, value: ValueType) {
		return this.logFailure(
			this.services
				.getDataService()
				.control(new Value(deviceId, measurementId, value)),
			`Action failed to control value ${deviceId}/${measurementId}.`
		);
	}

	sendPushNotification(title: string, message: string) {
		return this.logFailure(
			this.services
				.getPushApiService()
				.sendToSubscribedUsers(title, message),
			"Action failed to send push notification."
		);
	}

	/**
	 * Scripts are synchronous and usually do not handle returned promises.
	 * Log failures so that a rejected promise does not go unhandled. The
	 * original promise is returned, so scripts can still handle errors.
	 */
	private logFailure<T>(promise: Promise<T>, message: string): Promise<T> {
		promise.catch((error: unknown) => {
			logger.error(error, message);
		});

		return promise;
	}

	setDeviceMeasurementDisabledStatus(
		deviceId: string,
		measurementId: string,
		disabled: boolean
	) {
		this.services
			.getAssetService()
			.setDeviceMeasurementDisabledStatus(
				deviceId,
				measurementId,
				disabled
			);
	}
}
