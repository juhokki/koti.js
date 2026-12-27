# Matter integration

Reads and controls Matter devices through a Matter server. The server in [matter-server](../../../../../matter-server/) can be used. The connection is restored automatically if it is lost.

## Configuration

`conf/integrations.json`:

```json
{
	"name": "MatterIntegration",
	"enabled": true,
	"serverUrl": "http://localhost:5580",
	"websocketUrl": "ws://localhost:5580/ws"
}
```

- `serverUrl`: address of the Matter server, shown in the system view
- `websocketUrl`: address that the integration connects to

## Device types

| Type          | Measurements (all controllable)                                                                                |
| ------------- | -------------------------------------------------------------------------------------------------------------- |
| `MatterLight` | `1-6-0` (on/off), `1-8-0` (brightness), `1-768-0` (hue), `1-768-1` (saturation), `1-768-7` (color temperature) |

The device ID must be the node ID of the device on the Matter server, for example `"1"`. Measurement IDs have the format `endpoint-cluster-attribute`.

Devices must be paired with the Matter server first. Koti.js does not pair them.
