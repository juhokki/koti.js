# OpenWeather integration

Reads the current weather of one location from [OpenWeather](https://openweathermap.org/). Requires an OpenWeather API key.

## Configuration

`conf/integrations.json`:

```json
{
	"name": "OpenWeatherIntegration",
	"enabled": true,
	"updateInterval": 900000,
	"apiKey": "...",
	"location": "Helsinki,FI"
}
```

- `updateInterval`: time between updates in milliseconds
- `location`: city name, optionally with a country code

## Device types

| Type          | Measurements                                                    |
| ------------- | --------------------------------------------------------------- |
| `OpenWeather` | `temperature`, `temperature_feels_like`, `humidity`, `pressure` |

The device ID can be chosen freely.
