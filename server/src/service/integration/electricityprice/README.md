# Electricity price integration

Reads electricity spot prices, including tax, from [spot-hinta.fi](https://spot-hinta.fi/). No account is needed.

Prices are fetched on start and on the configured schedule. The current price is updated every 15 minutes from the fetched prices.

## Configuration

`conf/integrations.json`:

```json
{
	"name": "ElectricityPriceIntegration",
	"enabled": true,
	"region": "FI",
	"cron": "0 20 * * *"
}
```

- `region`: price region
- `cron`: when to fetch prices. Fetch at least once a day, after the next day's prices are published.

## Device types

| Type               | Measurements (c/kWh)                                        |
| ------------------ | ----------------------------------------------------------- |
| `ElectricityPrice` | `currentPrice`, `averagePriceToday`, `averagePriceTomorrow` |

The device ID can be chosen freely.
