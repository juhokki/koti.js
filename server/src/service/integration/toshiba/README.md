# Toshiba AC integration

Reads the state of Toshiba air conditioners and heat pumps from the Toshiba Home AC Control cloud service.

**This integration is not finished.** It reads the power state once, when the server starts. It does not update the state after that, and it cannot control devices.

## Configuration

`conf/integrations.json`:

```json
{
	"name": "ToshibaAcIntegration",
	"enabled": true,
	"username": "...",
	"password": "...",
	"deviceId": "...",
	"sasToken": "...",
	"energyConsumptionUpdateInterval": 600000,
	"stateUpdateInterval": 1800000
}
```

- `username`, `password`: Toshiba Home AC Control account
- `deviceId`: ID that this client is registered with in the service
- `sasToken`: token received when the client is registered. The integration does not start without it.
- `energyConsumptionUpdateInterval`, `stateUpdateInterval`: not used yet

Register the client with the username, password and device ID from `conf/integrations.json`:

```bash
cd server/scripts
node toshiba-ac-register-device.ts
```

## Device types

| Type        | Measurements |
| ----------- | ------------ |
| `ToshibaAc` | `power`      |

The device ID must be the ID of the air conditioner in the Toshiba service.
