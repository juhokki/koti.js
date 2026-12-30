import { beforeEach, describe, expect, test, vi } from "vitest";
import * as Messages from "../../src/constants/Messages.js";
import {
	AlarmType,
	IntegrationType,
	DeviceType,
	MeasurementType
} from "../../../shared/constants.ts";
import Device from "../../src/model/Device.js";
import Measurement from "../../src/model/Measurement.js";
import type TriggeredAlarm from "../../src/model/TriggeredAlarm.js";
import Value from "../../src/model/Value.js";
import type { AlarmConfig } from "../../../shared/config.ts";
import type ServiceBase from "../../src/service/ServiceBase.js";
import ServiceLocator from "../../src/service/ServiceLocator.js";
import AlarmService from "../../src/service/alarm/AlarmService.js";
import type AlarmServiceSettings from "../../src/service/alarm/AlarmServiceSettings.js";
import type StaleValueAlarmChecker from "../../src/service/alarm/alarmcheckers/StaleValueAlarmChecker.js";
import ValueUpperLimitAlarmChecker from "../../src/service/alarm/alarmcheckers/ValueUpperLimitAlarmChecker.js";
import type AssetService from "../../src/service/asset/AssetService.js";
import type DataService from "../../src/service/data/DataService.js";

const mockGetDevice = vi.fn();
const mockGetMeasurements = vi.fn();
const mockGetMeasurement = vi.fn();
const mockGetDeviceAsset = vi.fn();
const mockReadLatestValue = vi.fn();

const services = new ServiceLocator(
	new Map([
		[
			"AssetService",
			{
				getDevice: mockGetDevice,
				getMeasurements: mockGetMeasurements,
				getMeasurement: mockGetMeasurement,
				getDeviceAsset: mockGetDeviceAsset
			} as unknown as AssetService
		],
		[
			"DataService",
			{
				on: (topic: string, callback: () => void) => {
					/* Do nothing */
				},
				readLatestValue: mockReadLatestValue
			} as unknown as DataService
		]
	] as [string, ServiceBase][])
);

const settings = {} satisfies AlarmServiceSettings;

describe("AlarmService", () => {
	const now = Date.now();

	vi.useFakeTimers();
	vi.spyOn(global, "setTimeout");

	beforeEach(() => {
		vi.setSystemTime(now);
	});

	test("AlarmService is created", () => {
		const service = new AlarmService(services, settings);
		expect(service).not.toBe(null);
	});

	test("Reports the configured alarm checker count", () => {
		const service = new AlarmService(services, settings);
		mockGetMeasurements.mockReturnValueOnce([]);

		service.buildAlarmCheckers();

		expect(service.getParameters()).toContainEqual({
			name: "Configured alarms count",
			value: 3
		});
	});

	describe("Alarm checkers", () => {
		test("Triggers two alarms for one measurement", async () => {
			const measurement = new Measurement(
				"device-1",
				"1",
				"meas",
				MeasurementType.Number,
				"",
				"",
				false,
				undefined,
				undefined,
				undefined,
				[
					{ name: "test", type: AlarmType.Stale, limit: 86400000 },
					{ name: "test", type: AlarmType.ValueUpperLimit, limit: 10 }
				]
			);
			const service = new AlarmService(services, settings);

			mockGetDevice.mockReturnValue(
				new Device(
					"device-1",
					IntegrationType.ShellyIntegration,
					DeviceType.ShellyPlugS,
					"name",
					"icon"
				)
			);
			mockGetMeasurements.mockReturnValue([measurement]);
			mockGetMeasurement.mockReturnValue(measurement);
			mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });
			mockReadLatestValue.mockReturnValue(
				new Value("device-1", "1", 20, now - 86400000 - 1)
			);

			const mockAlarmsChange = vi.fn();
			service.on(Messages.ALARMS, mockAlarmsChange);

			await service.start();
			vi.advanceTimersByTime(86400000);

			expect(mockAlarmsChange).toHaveBeenCalledTimes(2);
			expect(mockAlarmsChange).toHaveBeenLastCalledWith(
				expect.arrayContaining([
					expect.objectContaining({
						deviceId: "device-1",
						deviceName: "name",
						measurementId: "1",
						measurementName: "meas",
						type: AlarmType.Stale
					}),
					expect.objectContaining({
						deviceId: "device-1",
						deviceName: "name",
						measurementId: "1",
						measurementName: "meas",
						type: AlarmType.ValueUpperLimit
					})
				])
			);
		});

		test("Does not clear other alarm type", async () => {
			const measurement = new Measurement(
				"device-1",
				"1",
				"meas",
				MeasurementType.Number,
				"",
				"",
				false,
				undefined,
				undefined,
				[],
				[
					{ name: "test", type: AlarmType.Stale, limit: 86400000 },
					{ name: "test", type: AlarmType.ValueUpperLimit, limit: 10 }
				]
			);
			const service = new AlarmService(services, settings);

			mockGetDevice.mockReturnValue(
				new Device(
					"device-1",
					IntegrationType.ShellyIntegration,
					DeviceType.ShellyPlugS,
					"name",
					"icon"
				)
			);
			mockGetMeasurements.mockReturnValue([measurement]);
			mockGetMeasurement.mockReturnValue(measurement);
			mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });
			mockReadLatestValue.mockReturnValue(
				new Value("device-1", "1", 20, now)
			);

			const mockAlarmsChange = vi.fn();
			service.on(Messages.ALARMS, mockAlarmsChange);

			await service.start();

			expect(mockAlarmsChange).toHaveBeenCalledTimes(1);
			expect(service.getAlarms().length).toBe(1);
			expect(mockAlarmsChange).toHaveBeenLastCalledWith(
				expect.arrayContaining([
					expect.objectContaining({
						deviceId: "device-1",
						deviceName: "name",
						measurementId: "1",
						measurementName: "meas",
						type: AlarmType.ValueUpperLimit
					})
				])
			);

			service
				.getAlarmChecker<ValueUpperLimitAlarmChecker>(
					AlarmType.ValueUpperLimit
				)
				.onValueUpdated(
					"device-1",
					"1",
					new Value("device-1", "1", 30, now + 1000)
				);

			expect(mockAlarmsChange).toHaveBeenCalledTimes(1);
			expect(service.getAlarms().length).toBe(1);
		});

		test("Does not clear other alarm of same type", async () => {
			const service = new AlarmService(services, settings);

			mockGetDevice.mockImplementation((deviceId: string) => {
				if (deviceId === "device-1") {
					return new Device(
						"device-1",
						IntegrationType.ShellyIntegration,
						DeviceType.ShellyPlugS,
						"name",
						"icon"
					);
				} else if (deviceId === "device-2") {
					return new Device(
						"device-2",
						IntegrationType.ShellyIntegration,
						DeviceType.ShellyPlugS,
						"name",
						"icon"
					);
				}
			});

			mockGetMeasurements.mockReturnValue([
				new Measurement(
					"device-1",
					"1",
					"meas",
					MeasurementType.Number,
					"",
					"",
					false,
					undefined,
					undefined,
					[],
					[
						{
							name: "test",
							type: AlarmType.ValueUpperLimit,
							limit: 30
						}
					]
				),
				new Measurement(
					"device-2",
					"2",
					"meas2",
					MeasurementType.Number,
					"",
					"",
					false,
					undefined,
					undefined,
					[],
					[
						{
							name: "test",
							type: AlarmType.ValueUpperLimit,
							limit: 30
						}
					]
				)
			]);

			mockGetMeasurement.mockImplementation((deviceId, measurementId) => {
				if (measurementId === "1") {
					return new Measurement(
						"device-1",
						"1",
						"meas",
						MeasurementType.Number,
						"",
						"",
						false,
						undefined,
						undefined,
						[],
						[
							{
								name: "test",
								type: AlarmType.ValueUpperLimit,
								limit: 30
							}
						]
					);
				} else if (measurementId === "2") {
					return new Measurement(
						"device-2",
						"2",
						"meas2",
						MeasurementType.Number,
						"",
						"",
						false,
						undefined,
						undefined,
						[],
						[
							{
								name: "test",
								type: AlarmType.ValueUpperLimit,
								limit: 30
							}
						]
					);
				}
			});

			mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });

			mockReadLatestValue.mockImplementation(
				(deviceId, measurementId) => {
					if (measurementId === "1") {
						return new Value("device-1", "1", 25, now);
					} else if (measurementId === "2") {
						return new Value("device-2", "2", 35, now);
					}
				}
			);

			const mockAlarmsChange = vi.fn();
			service.on(Messages.ALARMS, mockAlarmsChange);

			await service.start();

			expect(service.getAlarms().length).toBe(1);
			expect(mockAlarmsChange).toHaveBeenCalledTimes(1);
			expect(mockAlarmsChange).toHaveBeenLastCalledWith(
				expect.arrayContaining([
					expect.objectContaining({
						deviceId: "device-2",
						deviceName: "name",
						measurementId: "2",
						measurementName: "meas2",
						name: "test"
					})
				])
			);

			service
				.getAlarmChecker<ValueUpperLimitAlarmChecker>(
					AlarmType.ValueUpperLimit
				)
				.onValueUpdated(
					"device-1",
					"1",
					new Value("device-1", "1", 26, now + 1000)
				);

			expect(mockAlarmsChange).toHaveBeenCalledTimes(1);
			expect(service.getAlarms().length).toBe(1);
		});

		describe("Stale alarm checker", () => {
			test("An old value from before the start gets the whole limit to report again", async () => {
				const service = new AlarmService(services, settings);

				mockGetDevice.mockImplementation((deviceId: string) => {
					if (deviceId === "device-1") {
						return new Device(
							"device-1",
							IntegrationType.ShellyIntegration,
							DeviceType.ShellyPlugS,
							"name",
							"icon"
						);
					} else if (deviceId === "device-2") {
						return new Device(
							"device-2",
							IntegrationType.ShellyIntegration,
							DeviceType.ShellyPlugS,
							"name",
							"icon"
						);
					}
				});

				mockGetMeasurements.mockReturnValue([
					new Measurement(
						"device-1",
						"1",
						"meas",
						MeasurementType.Number,
						"",
						"",
						false,
						undefined,
						undefined,
						[],
						[
							{
								name: "test",
								type: AlarmType.Stale,
								limit: 86400000
							}
						]
					)
				]);

				mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });

				mockReadLatestValue.mockImplementation(
					(deviceId, measurementId) => {
						return new Value(
							"device-1",
							"1",
							1,
							now - 86400000 - 1
						);
					}
				);

				const mockAlarmsChange = vi.fn();
				service.on(Messages.ALARMS, mockAlarmsChange);

				await service.start();
				vi.advanceTimersByTime(86400000 - 1);
				expect(mockAlarmsChange).not.toHaveBeenCalled();

				vi.advanceTimersByTime(1);

				expect(mockAlarmsChange).toHaveBeenCalledTimes(1);
				expect(mockAlarmsChange).toHaveBeenLastCalledWith(
					expect.arrayContaining([
						expect.objectContaining({
							deviceId: "device-1",
							deviceName: "name",
							measurementId: "1",
							measurementName: "meas"
						})
					])
				);
			});

			test("Stale value checker queues alarm check", async () => {
				const service = new AlarmService(services, settings);

				mockGetDevice.mockReturnValue(
					new Device(
						"device-1",
						IntegrationType.ShellyIntegration,
						DeviceType.ShellyPlugS,
						"name",
						"icon"
					)
				);

				mockGetMeasurements.mockReturnValue([
					new Measurement(
						"device-1",
						"1",
						"meas",
						MeasurementType.Number,
						"",
						"",
						false,
						undefined,
						undefined,
						[],
						[
							{
								name: "test",
								type: AlarmType.Stale,
								limit: 86400000
							}
						]
					)
				]);

				mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });

				mockReadLatestValue.mockImplementation(
					(deviceId, measurementId) => {
						return new Value("device-1", "1", 1, now - 1000);
					}
				);

				await service.start();

				expect(service.getAlarms().length).toBe(0);
				expect(
					service
						.getAlarmChecker<StaleValueAlarmChecker>(
							AlarmType.Stale
						)
						.getTimeouts().length
				).toBe(1);
				expect(setTimeout).toHaveBeenCalledTimes(1);
				expect(setTimeout).toHaveBeenLastCalledWith(
					expect.any(Function),
					86400000
				);
			});

			test("Stale alarm is triggered when timer is expired", async () => {
				const service = new AlarmService(services, settings);

				mockGetDevice.mockReturnValue(
					new Device(
						"device-1",
						IntegrationType.ShellyIntegration,
						DeviceType.ShellyPlugS,
						"name",
						"icon"
					)
				);

				mockGetMeasurements.mockReturnValue([
					new Measurement(
						"device-1",
						"1",
						"meas",
						MeasurementType.Number,
						"",
						"",
						false,
						undefined,
						undefined,
						[],
						[
							{
								name: "test",
								type: AlarmType.Stale,
								limit: 86400000
							}
						]
					)
				]);

				mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });

				mockReadLatestValue.mockImplementation(
					(deviceId, measurementId) => {
						return new Value("device-1", "1", 1, now - 1000);
					}
				);

				await service.start();

				expect(service.getAlarms().length).toBe(0);
				expect(
					service
						.getAlarmChecker<StaleValueAlarmChecker>(
							AlarmType.Stale
						)
						.getTimeouts().length
				).toBe(1);
				expect(setTimeout).toHaveBeenCalledTimes(1);
				expect(setTimeout).toHaveBeenLastCalledWith(
					expect.any(Function),
					86400000
				);

				vi.advanceTimersByTime(86400000); // 1 day

				expect(service.getAlarms().length).toBe(1);
				expect(
					service
						.getAlarmChecker<StaleValueAlarmChecker>(
							AlarmType.Stale
						)
						.getTimeouts().length
				).toBe(0);
			});

			test("Stale value update resets timer", async () => {
				const measurement = new Measurement(
					"device-1",
					"1",
					"meas",
					MeasurementType.Number,
					"",
					"",
					false,
					undefined,
					undefined,
					[],
					[{ name: "test", type: AlarmType.Stale, limit: 86400000 }]
				);

				const service = new AlarmService(services, settings);

				mockGetDevice.mockReturnValue(
					new Device(
						"device-1",
						IntegrationType.ShellyIntegration,
						DeviceType.ShellyPlugS,
						"name",
						"icon"
					)
				);
				mockGetMeasurements.mockReturnValue([measurement]);
				mockGetMeasurement.mockReturnValue(measurement);
				mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });
				mockReadLatestValue.mockReturnValue(
					new Value("device-1", "1", 1, now - 20000)
				);

				await service.start();

				expect(service.getAlarms().length).toBe(0);
				expect(
					service
						.getAlarmChecker<StaleValueAlarmChecker>(
							AlarmType.Stale
						)
						.getTimeouts().length
				).toBe(1);
				expect(setTimeout).toHaveBeenCalledTimes(1);

				service
					.getAlarmChecker<StaleValueAlarmChecker>(AlarmType.Stale)
					.onValueUpdated(
						"device-1",
						"1",
						new Value("device-1", "1", 2, now - 10000)
					);

				expect(service.getAlarms().length).toBe(0);
				expect(
					service
						.getAlarmChecker<StaleValueAlarmChecker>(
							AlarmType.Stale
						)
						.getTimeouts().length
				).toBe(1);

				expect(setTimeout).toHaveBeenCalledTimes(2);
				expect(setTimeout).toHaveBeenNthCalledWith(
					1,
					expect.any(Function),
					86400000
				);
				expect(setTimeout).toHaveBeenNthCalledWith(
					2,
					expect.any(Function),
					86400000 - 10000
				);
			});

			test("Stale value update clears alarm", async () => {
				const measurement = new Measurement(
					"device-1",
					"1",
					"meas",
					MeasurementType.Number,
					"",
					"",
					false,
					undefined,
					undefined,
					[],
					[{ name: "test", type: AlarmType.Stale, limit: 86400000 }]
				);

				const service = new AlarmService(services, settings);

				mockGetDevice.mockReturnValue(
					new Device(
						"device-1",
						IntegrationType.ShellyIntegration,
						DeviceType.ShellyPlugS,
						"name",
						"icon"
					)
				);
				mockGetMeasurements.mockReturnValue([measurement]);
				mockGetMeasurement.mockReturnValue(measurement);
				mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });
				mockReadLatestValue.mockReturnValue(
					new Value("device-1", "1", 1, now - 86400000 - 1)
				);

				await service.start();
				vi.advanceTimersByTime(86400000);

				expect(service.getAlarms().length).toBe(1);
				expect(
					service
						.getAlarmChecker<StaleValueAlarmChecker>(
							AlarmType.Stale
						)
						.getTimeouts().length
				).toBe(0);

				service
					.getAlarmChecker<StaleValueAlarmChecker>(AlarmType.Stale)
					.onValueUpdated(
						"device-1",
						"1",
						new Value("device-1", "1", 2, Date.now())
					);

				expect(service.getAlarms().length).toBe(0);
				expect(
					service
						.getAlarmChecker<StaleValueAlarmChecker>(
							AlarmType.Stale
						)
						.getTimeouts().length
				).toBe(1);
			});

			test("Stale checker timeouts are cleared on stop", async () => {
				const measurement = new Measurement(
					"device-1",
					"1",
					"meas",
					MeasurementType.Number,
					"",
					"",
					false,
					undefined,
					undefined,
					[],
					[{ name: "test", type: AlarmType.Stale, limit: 86400000 }]
				);

				const service = new AlarmService(services, settings);

				mockGetDevice.mockReturnValue(
					new Device(
						"device-1",
						IntegrationType.ShellyIntegration,
						DeviceType.ShellyPlugS,
						"name",
						"icon"
					)
				);
				mockGetMeasurements.mockReturnValue([measurement]);
				mockGetMeasurement.mockReturnValue(measurement);
				mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });
				mockReadLatestValue.mockReturnValue(
					new Value("device-1", "1", 1, now - 20000)
				);

				await service.start();

				expect(service.getAlarms().length).toBe(0);
				expect(
					service
						.getAlarmChecker<StaleValueAlarmChecker>(
							AlarmType.Stale
						)
						.getTimeouts().length
				).toBe(1);

				await service.stop();

				expect(service.getAlarms().length).toBe(0);
				expect(
					service
						.getAlarmChecker<StaleValueAlarmChecker>(
							AlarmType.Stale
						)
						.getTimeouts().length
				).toBe(0);
			});
		});

		// Starts a service with the alarms on one measurement, and returns it
		// with a function that sends an event of the data service.
		const startWithAlarms = async (
			alarms: AlarmConfig[],
			value: number
		) => {
			const measurement = new Measurement(
				"device-1",
				"1",
				"meas",
				MeasurementType.Number,
				"",
				"",
				false,
				undefined,
				undefined,
				[],
				alarms
			);
			const listeners = new Map<
				string,
				((...args: unknown[]) => void)[]
			>();
			const dataService = services.getDataService();
			const on = vi.spyOn(dataService, "on").mockImplementation(((
				event: string,
				listener: (...args: unknown[]) => void
			) => {
				listeners.set(event, [
					...(listeners.get(event) ?? []),
					listener
				]);
			}) as unknown as typeof dataService.on);
			mockGetDevice.mockReturnValue({ id: "device-1", name: "name" });
			mockGetMeasurements.mockReturnValue([measurement]);
			mockGetMeasurement.mockReturnValue(measurement);
			mockReadLatestValue.mockReturnValue(
				new Value("device-1", "1", value, now)
			);
			const service = new AlarmService(services, settings);
			await service.start();
			on.mockRestore();

			const notified: string[] = [];
			service.on(Messages.ALARM_TRIGGERED, (alarm: TriggeredAlarm) => {
				notified.push(alarm.name);
			});

			return {
				service,
				notified,
				names: () => service.getAlarms().map((alarm) => alarm.name),
				send: (event: string, newValue: number | null) => {
					listeners.get(event)?.forEach((listener) => {
						listener(
							"device-1",
							"1",
							new Value("device-1", "1", newValue, Date.now())
						);
					});
				}
			};
		};

		test("Alarms of the same type trigger and clear separately", async () => {
			const { service, names, send } = await startWithAlarms(
				[
					{
						name: "Thawing",
						type: AlarmType.ValueUpperLimit,
						limit: -5
					},
					{
						name: "Warm",
						type: AlarmType.ValueUpperLimit,
						limit: -15
					}
				],
				-20
			);
			expect(names()).toEqual([]);

			send(Messages.VALUE_UPDATED, -10);
			expect(names()).toEqual(["Warm"]);
			send(Messages.VALUE_UPDATED, 0);
			expect(names()).toEqual(["Warm", "Thawing"]);
			send(Messages.VALUE_UPDATED, -10);
			expect(names()).toEqual(["Warm"]);

			await service.stop();
		});

		test("A null value ends limit alarms and does not trigger them", async () => {
			const { service, names, send } = await startWithAlarms(
				[
					{ name: "Low", type: AlarmType.ValueLowerLimit, limit: 5 },
					{ name: "High", type: AlarmType.ValueUpperLimit, limit: -5 }
				],
				3
			);
			expect(names()).toEqual(["High", "Low"]);

			send(Messages.VALUE_UPDATED, null);
			expect(names()).toEqual([]);

			await service.stop();
		});

		test("A null value does not keep a stale alarm away", async () => {
			const { service, names, send } = await startWithAlarms(
				[{ name: "Old", type: AlarmType.Stale, limit: 1000 }],
				20
			);

			vi.advanceTimersByTime(900);
			send(Messages.VALUE_UPDATED, null);
			vi.advanceTimersByTime(100);
			expect(names()).toEqual(["Old"]);
			send(Messages.VALUE_REPEATED, null);
			expect(names()).toEqual(["Old"]);

			await service.stop();
		});

		test("An alarm notifies again only after its minimum interval", async () => {
			const { service, names, notified, send } = await startWithAlarms(
				[
					{
						name: "Hot",
						type: AlarmType.ValueUpperLimit,
						limit: 30,
						minInterval: 10_000
					},
					{
						name: "Warm",
						type: AlarmType.ValueUpperLimit,
						limit: 25
					}
				],
				20
			);
			const cross = () => {
				send(Messages.VALUE_UPDATED, 20);
				expect(names()).toEqual([]);
				send(Messages.VALUE_UPDATED, 31);
				expect(names()).toEqual(["Hot", "Warm"]);
			};

			cross();
			expect(notified).toEqual(["Hot", "Warm"]);

			// Shown as active, but only the alarm without an interval notifies.
			vi.advanceTimersByTime(6000);
			cross();
			expect(notified).toEqual(["Hot", "Warm", "Warm"]);

			// The notification that was left out is not sent later.
			vi.advanceTimersByTime(4000);
			send(Messages.VALUE_UPDATED, 32);
			expect(notified).toEqual(["Hot", "Warm", "Warm"]);

			// The interval counts from the notification that was sent.
			cross();
			expect(notified).toEqual(["Hot", "Warm", "Warm", "Hot", "Warm"]);

			await service.stop();
		});

		test("The minimum interval applies to stale alarms", async () => {
			const { service, names, notified, send } = await startWithAlarms(
				[
					{
						name: "Old",
						type: AlarmType.Stale,
						limit: 1000,
						minInterval: 5000
					}
				],
				20
			);

			vi.advanceTimersByTime(1000);
			expect(notified).toEqual(["Old"]);
			send(Messages.VALUE_REPEATED, 20);
			vi.advanceTimersByTime(1000);
			expect(names()).toEqual(["Old"]);
			expect(notified).toEqual(["Old"]);

			vi.advanceTimersByTime(4000);
			send(Messages.VALUE_REPEATED, 20);
			vi.advanceTimersByTime(1000);
			expect(notified).toEqual(["Old", "Old"]);

			await service.stop();
		});

		test("A repeated value keeps a stale alarm away and clears it", async () => {
			const { service, names, send } = await startWithAlarms(
				[{ name: "Old", type: AlarmType.Stale, limit: 1000 }],
				20
			);

			for (let i = 0; i < 5; i++) {
				vi.advanceTimersByTime(900);
				send(Messages.VALUE_REPEATED, 20);
			}
			expect(names()).toEqual([]);

			vi.advanceTimersByTime(1000);
			expect(names()).toEqual(["Old"]);
			send(Messages.VALUE_REPEATED, 20);
			expect(names()).toEqual([]);

			await service.stop();
		});

		test("A stale limit longer than the longest timer is respected", async () => {
			const day = 86400000;
			const { service, names } = await startWithAlarms(
				[{ name: "Old", type: AlarmType.Stale, limit: 60 * day }],
				20
			);

			vi.advanceTimersByTime(60 * day - 1);
			expect(names()).toEqual([]);
			vi.advanceTimersByTime(1);
			expect(names()).toEqual(["Old"]);

			await service.stop();
		});

		describe("Upper value limit checker", () => {
			test("Value upper limit check", async () => {
				const measurement = new Measurement(
					"device-1",
					"1",
					"meas",
					MeasurementType.Number,
					"",
					"",
					false,
					undefined,
					undefined,
					undefined,
					[
						{
							name: "test",
							type: AlarmType.ValueUpperLimit,
							limit: 50
						}
					]
				);

				const service = new AlarmService(services, settings);

				mockGetDevice.mockReturnValue(
					new Device(
						"device-1",
						IntegrationType.ShellyIntegration,
						DeviceType.ShellyPlugS,
						"name",
						"icon"
					)
				);
				mockGetMeasurements.mockReturnValue([measurement]);
				mockGetMeasurement.mockReturnValue(measurement);
				mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });
				mockReadLatestValue.mockReturnValue(
					new Value("device-1", "1", 60, now)
				);

				await service.start();

				expect(service.getAlarms().length).toBe(1);

				expect(service.getAlarms()).toStrictEqual([
					expect.objectContaining({
						deviceId: "device-1",
						deviceName: "name",
						measurementId: "1",
						measurementName: "meas",
						name: "test",
						time: now,
						type: AlarmType.ValueUpperLimit
					})
				]);

				await service.stop();
			});

			test("Value upper limit alarm is cleared on value change", async () => {
				const measurement = new Measurement(
					"device-1",
					"1",
					"meas",
					MeasurementType.Number,
					"",
					"",
					false,
					undefined,
					undefined,
					undefined,
					[
						{
							name: "test",
							type: AlarmType.ValueUpperLimit,
							limit: 50
						}
					]
				);

				const service = new AlarmService(services, settings);

				mockGetDevice.mockReturnValue(
					new Device(
						"device-1",
						IntegrationType.ShellyIntegration,
						DeviceType.ShellyPlugS,
						"name",
						"icon"
					)
				);
				mockGetMeasurements.mockReturnValue([measurement]);
				mockGetMeasurement.mockReturnValue(measurement);
				mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });
				mockReadLatestValue.mockReturnValue(
					new Value("device-1", "1", 60, now)
				);

				await service.start();

				expect(service.getAlarms().length).toBe(1);

				service
					.getAlarmChecker<ValueUpperLimitAlarmChecker>(
						AlarmType.ValueUpperLimit
					)
					.onValueUpdated(
						"device-1",
						"1",
						new Value("device-1", "1", 40, now)
					);

				expect(service.getAlarms().length).toBe(0);

				await service.stop();
			});

			test("Value upper limit alarm is not re-triggered on value change", async () => {
				const measurement = new Measurement(
					"device-1",
					"1",
					"meas",
					MeasurementType.Number,
					"",
					"",
					false,
					undefined,
					undefined,
					undefined,
					[
						{
							name: "test",
							type: AlarmType.ValueUpperLimit,
							limit: 50
						}
					]
				);

				const service = new AlarmService(services, settings);

				mockGetDevice.mockReturnValue(
					new Device(
						"device-1",
						IntegrationType.ShellyIntegration,
						DeviceType.ShellyPlugS,
						"name",
						"icon"
					)
				);
				mockGetMeasurements.mockReturnValue([measurement]);
				mockGetMeasurement.mockReturnValue(measurement);
				mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });
				mockReadLatestValue.mockReturnValue(
					new Value("device-1", "1", 60, now)
				);

				const mockAlarmsChange = vi.fn();
				service.on(Messages.ALARMS, mockAlarmsChange);

				await service.start();

				expect(service.getAlarms().length).toBe(1);
				expect(service.getAlarms()).toStrictEqual([
					expect.objectContaining({ time: now })
				]);
				expect(mockAlarmsChange).toHaveBeenCalledTimes(1);

				service
					.getAlarmChecker<ValueUpperLimitAlarmChecker>(
						AlarmType.ValueUpperLimit
					)
					.onValueUpdated(
						"device-1",
						"1",
						new Value("device-1", "1", 70, now + 1000)
					);

				expect(service.getAlarms().length).toBe(1);
				expect(service.getAlarms()).toStrictEqual([
					expect.objectContaining({ time: now })
				]);
				expect(mockAlarmsChange).toHaveBeenCalledTimes(1);

				await service.stop();
			});
		});

		describe("Lower value limit checker", () => {
			test("Value lower limit check", async () => {
				const measurement = new Measurement(
					"device-1",
					"1",
					"meas",
					MeasurementType.Number,
					"",
					"",
					false,
					undefined,
					undefined,
					undefined,
					[
						{
							name: "test",
							type: AlarmType.ValueLowerLimit,
							limit: 0
						}
					]
				);

				const service = new AlarmService(services, settings);

				mockGetDevice.mockReturnValue(
					new Device(
						"device-1",
						IntegrationType.ShellyIntegration,
						DeviceType.ShellyPlugS,
						"name",
						"icon"
					)
				);
				mockGetMeasurements.mockReturnValue([measurement]);
				mockGetMeasurement.mockReturnValue(measurement);
				mockGetDeviceAsset.mockReturnValue({ id: "asset-1" });
				mockReadLatestValue.mockReturnValue(
					new Value("device-1", "1", -10, now)
				);

				await service.start();

				expect(service.getAlarms()).toStrictEqual([
					expect.objectContaining({
						deviceId: "device-1",
						deviceName: "name",
						measurementId: "1",
						measurementName: "meas",
						name: "test",
						time: now,
						type: AlarmType.ValueLowerLimit
					})
				]);

				await service.stop();
			});
		});
	});
});
