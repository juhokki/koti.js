# Shelly integration

Discovers Shelly devices on the local network, reads their values and controls them. Uses the [shellies](https://www.npmjs.com/package/shellies) library.

## Configuration

`conf/integrations.json`:

```json
{
	"name": "ShellyIntegration",
	"enabled": true
}
```

The server must be on the same network as the devices.

## Device types

| Type      | Device          | Measurements                              |
| --------- | --------------- | ----------------------------------------- |
| `SHPLG-S` | Shelly Plug S   | `relay0` (on/off, controllable), `power0` |
| `SHBTN-2` | Shelly Button 2 | `inputEventCounter0`, `battery`           |

The device ID must be the ID of the Shelly device. Devices that are not configured are ignored, and their IDs are logged when they are discovered.
