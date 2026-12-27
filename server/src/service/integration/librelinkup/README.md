# LibreLinkUp integration

Reads the latest glucose measurement from LibreLinkUp, the follower app for FreeStyle Libre sensors. Uses an unofficial API, which may change without notice. Do not use the values for treatment decisions.

## Configuration

`conf/integrations.json`:

```json
{
	"name": "LibreLinkUpIntegration",
	"enabled": true,
	"username": "...",
	"password": "...",
	"updateInterval": 300000
}
```

- `username`, `password`: LibreLinkUp account. If it follows several people, the first one is used.
- `updateInterval`: time between updates in milliseconds

## Device types

| Type          | Measurements                                |
| ------------- | ------------------------------------------- |
| `LibreLinkUp` | `value`, `isHigh`, `isLow`, `trend`, `date` |

The device ID can be chosen freely.
