# REST API integration

Receives values that other programs post to the server, such as [ruuvi-sensor](../../../../../ruuvi-sensor/), [python-ruuvi-sensor](../../../../../python-ruuvi-sensor/), [rtl433-doorbell-relay](../../../../../rtl433-doorbell-relay/) and [sonoff-rf-bridge-r2](../../../../../sonoff-rf-bridge-r2/).

## Configuration

`conf/integrations.json`:

```json
{
	"name": "RestApiIntegration",
	"enabled": true
}
```

## Device types

| Type             | Measurements                                                       |
| ---------------- | ------------------------------------------------------------------ |
| `RuuviTag`       | `temperature`, `humidity`, `pressure`, `battery`                   |
| `RuuviAir`       | `temperature`, `humidity`, `pressure`, `pm25`, `co2`, `voc`, `nox` |
| `Doorbell`       | `ring`                                                             |
| `SonoffRfBridge` | `sync`, `low`, `high`, `code`, `received`                          |

## Posting values

Send the values with `POST /api/values` and HTTP Basic authentication. Use an account with the `api` role, which can only send values:

```json
[{ "deviceId": "my-ruuvitag", "measurementId": "temperature", "value": 21.5 }]
```

`time` (milliseconds since the epoch) is optional and defaults to the time of the request.
