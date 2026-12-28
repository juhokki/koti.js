# Sonoff RF Bridge R2

Sends RF 433Mhz messages to Koti using Sonoff RF Bridge R2 device flashed with ESPHome.

See also:

- [Project overview](../README.md)

## Guide
```
https://www.irrgang.dev/how-to-flash-the-sonoff-rf-bridger2-with-esphome/
```

## Flash from Windows
```
docker run --rm --privileged -v "%cd%":/config -it ghcr.io/esphome/esphome run sonoff-rf-bridge.yaml
```

## secrets.yaml

Copy from secrets.yaml.template to secrets.yaml.

`api_authorization` is `Basic` and the Base64 encoded `username:password` of a Koti.js user with the `api` role.

## Example Koti.js device config

The device ID must be `sonoff-rf-bridge`. The codes are hexadecimal text. `received` counts the received codes, so use it for actions: it changes also when the same code is received again.

```json
{
	"id": "sonoff-rf-bridge",
	"name": "RF Bridge",
	"integration": "RestApiIntegration",
	"type": "SonoffRfBridge",
	"icon": "sensors",
	"measurements": [{ "id": "code" }, { "id": "received" }]
}
```
