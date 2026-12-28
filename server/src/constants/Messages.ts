export * from "../../../shared/messages.ts";

// Messages only between the services.
export const DEVICE_UPDATED = "device_updated";
export const MEASUREMENT_UPDATED = "measurement_updated";
// A measurement reported the same value again.
export const VALUE_REPEATED = "value_repeated";
export const ALARM_TRIGGERED = "alarm_triggered";
