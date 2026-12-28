import type { DeviceType, IntegrationType } from "../../../../shared/constants";
import type {
	Device,
	DeviceTypeDefinition,
	Measurement,
	MeasurementDefinition
} from "../../../../shared/model";
import type { IntegrationDeviceTypes } from "../../../../shared/api";

export function findDeviceType(
	deviceTypes: IntegrationDeviceTypes[],
	integration: IntegrationType,
	type: DeviceType
): DeviceTypeDefinition | undefined {
	return deviceTypes
		.find((entry) => entry.integration === integration)
		?.deviceTypes.find((definition) => definition.type === type);
}

// A measurement of the definition. The configurable parts are kept from the
// existing measurement. Control can only be turned off.
export function measurementFrom(
	definition: MeasurementDefinition,
	deviceId: string,
	existing?: Measurement
): Measurement {
	const controllable = definition.controllable ?? false;
	return {
		deviceId,
		id: definition.id,
		name: existing?.name ?? definition.name,
		type: definition.type,
		unit: definition.unit,
		icon: definition.icon,
		controllable: controllable && (existing?.controllable ?? true),
		min: definition.min,
		max: definition.max,
		steps: definition.steps,
		actions: existing?.actions ?? [],
		alarms: existing?.alarms ?? [],
		schedules: existing?.schedules ?? [],
		disabled: existing?.disabled ?? false
	};
}

// The device changed to the device type. Measurements the type does not have
// are dropped.
export function withDeviceType(
	device: Device,
	integration: IntegrationType,
	definition: DeviceTypeDefinition
): Device {
	return {
		...device,
		integration,
		type: definition.type,
		measurements: definition.measurements.flatMap(
			(measurementDefinition) => {
				const existing = device.measurements.find(
					(measurement) => measurement.id === measurementDefinition.id
				);
				return existing
					? [
							measurementFrom(
								measurementDefinition,
								device.id,
								existing
							)
						]
					: [];
			}
		)
	};
}

// Whether the device type has all the measurements.
export function hasMeasurements(
	definition: DeviceTypeDefinition,
	measurementIds: string[]
) {
	return measurementIds.every((id) =>
		definition.measurements.some((measurement) => measurement.id === id)
	);
}

// The device with a new ID, also in its measurements.
export function withDeviceId(device: Device, id: string): Device {
	return {
		...device,
		id,
		measurements: device.measurements.map((measurement) => ({
			...measurement,
			deviceId: id
		}))
	};
}

// Integration names with spaces, e.g. "Shelly Integration".
export function integrationName(integration: string) {
	return integration.replace(/([a-z])([A-Z])/g, "$1 $2");
}
