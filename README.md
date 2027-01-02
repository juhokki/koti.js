# Koti.js

Koti.js is a home automation platform for monitoring sensors, controlling devices, and building practical automations around real household data.

It combines a Node.js backend, a React frontend, and multiple hardware bridges so Bluetooth, RF, and network-connected devices can be used through one interface.

Project page: https://juhokki.github.io/koti.js/

## Features

- [Matter devices](server/src/service/integration/matter/README.md)
- [OpenWeather integration](server/src/service/integration/openweather/README.md)
- [REST API](server/src/service/integration/rest/README.md)
- RuuviTag sensors through [ruuvi-sensor](ruuvi-sensor/) or [python-ruuvi-sensor](python-ruuvi-sensor/)
- 433 MHz communication through [rtl433-doorbell-relay](rtl433-doorbell-relay/) and [sonoff-rf-bridge-r2](sonoff-rf-bridge-r2/)
- [Shelly devices](server/src/service/integration/shelly/README.md)
- [Toshiba heat pump integration](server/src/service/integration/toshiba/README.md) (not finished)
- [Electricity price](server/src/service/integration/electricityprice/README.md)
- [LibreLinkUp glucose readings](server/src/service/integration/librelinkup/README.md)
- [Analytics](#analytics): ask an AI about your home, and let it look for anomalies.
- A shared multi-user shopping list with real-time WebSocket updates.
- A recipe feature with integration to shopping list.

## Quick Start

1. Install dependencies:

```bash
cd server && npm install
cd ../frontend && npm install
```

2. Configure server:

- Copy `server/conf.templates/*` into `server/conf/` and fill in environment-specific values.

3. Build frontend and start server:

```bash
cd frontend && npm run build
cd ..
cd server && npm run start
```

4. Open the web app and create the first admin user. Do this before making the server reachable from the internet, as anyone who opens the login page can create it while there are no users.

5. Add optional bridges on devices (Raspberry Pi or similar):

- `ruuvi-sensor` (or `python-ruuvi-sensor`)
- `rtl433-doorbell-relay`
- `sonoff-rf-bridge-r2`

## Analytics

A view where you can ask an AI about your home, such as how the temperatures have changed during the week. The AI also checks the data regularly and lists what it finds, such as a freezer that is slowly warming or a sensor that has stopped reporting. It can only read data, not control devices.

Set it up under `AnalyticsService` in `server/conf/services.json`. The section is required: Koti does not start without it. Leave `apiKey` empty to keep the feature off.

| Setting              | Description                                                                                    |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| `provider`           | `anthropic` (Claude), `google` (Gemini 3 or later) or `openai-compatible`, e.g. a local Ollama |
| `model`              | ID of the model, e.g. `claude-opus-5-6`                                                        |
| `apiKey`             | API key of the provider. Optional for `openai-compatible`                                      |
| `baseUrl`            | Address of the service, only for `openai-compatible`                                           |
| `checkModel`         | Another model of the same provider for the checks. Optional                                    |
| `checkIntervalHours` | Time between the checks, 6 by default. 0 turns them off, and admins can still start one        |
| `maxDailyQuestions`  | Questions of each user in a day, 50 by default                                                 |
| `file`               | Where the findings are saved                                                                   |

Things to know before turning it on:

- Data needed for the answers and checks is sent to the provider. It can include all measurements, also glucose readings, and warnings and errors in the server log.
- All users can ask about all of this data, also the log and the metrics that only admins see in the system view.
- Questions and checks cost money with most providers. Set a spending limit with the provider.

## Project Structure

- `server/`: API and core automation logic
- `frontend/`: browser UI
- `matter-server/`: server for Matter devices
- `ruuvi-sensor/`: Bluetooth sensor ingestion client
- `python-ruuvi-sensor/`: Python port of `ruuvi-sensor`
- `rtl433-doorbell-relay/`: 433 MHz doorbell event relay
- `sonoff-rf-bridge-r2/`: Sonoff RF Bridge configuration
- `docs/`: project page, published with GitHub Pages

## Additional Insights

- The project is intentionally modular: data producers (sensor/relay clients) can run independently and post events to the same API.
- Configuration templates are used across modules to keep deployment repeatable.
- Systemd service examples are documented in module READMEs for always-on device and server workloads.

## License

[MIT](LICENSE)
