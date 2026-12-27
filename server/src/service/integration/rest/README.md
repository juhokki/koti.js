# REST API integration

Receives values that other programs post to the server, such as [ruuvi-sensor](../../../../../ruuvi-sensor/), [python-ruuvi-sensor](../../../../../python-ruuvi-sensor/) and [rtl433-doorbell-relay](../../../../../rtl433-doorbell-relay/).

## Configuration

`conf/integrations.json`:

```json
{
	"name": "RestApiIntegration",
	"enabled": true
}
```

## Device types

| Type       | Measurements                                                       |
| ---------- | ------------------------------------------------------------------ |
| `RuuviTag` | `temperature`, `humidity`, `pressure`, `battery`                   |
| `RuuviAir` | `temperature`, `humidity`, `pressure`, `pm25`, `co2`, `voc`, `nox` |
| `Doorbell` | `ring`                                                             |

## Posting values

1. Log in with `POST /user/login` and the body `{ "username": "...", "password": "..." }`. The response is a token.
2. Send the values with `POST /api/values` and the header `Authorization: Bearer <token>`:

```json
[{ "deviceId": "my-ruuvitag", "measurementId": "temperature", "value": 21.5 }]
```

`time` (milliseconds since the epoch) is optional and defaults to the time of the request.
