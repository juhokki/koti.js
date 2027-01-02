# Matter server

Runs the [Open Home Foundation Matter server](https://github.com/matter-js/matterjs-server), which the [Matter integration](../server/src/service/integration/matter/README.md) of Koti.js connects to. This package only locks its version and starts it.

See also:

- [Project overview](../README.md)

## Install

- cd matter-server
- npm ci
- npm run start
- optional: create systemd service file

Pair the devices in the dashboard of the server, by default at `http://localhost:5580`.

## Options

All are optional and given as environment variables. `npm run start -- --help` lists the rest.

| Variable            | Description                                                                            |
| ------------------- | -------------------------------------------------------------------------------------- |
| `STORAGE_PATH`      | Folder of the paired devices and keys, `~/.matter_server` by default                   |
| `LISTEN_ADDRESS`    | Address for the dashboard and Koti.js to connect to, all network interfaces by default |
| `PORT`              | 5580 by default                                                                        |
| `PRIMARY_INTERFACE` | Network interface used for the devices, e.g. `eth0`                                    |
| `BLUETOOTH_ADAPTER` | ID of the Bluetooth adapter for pairing new devices, e.g. `0` for `hci0`               |
| `LOG_LEVEL`         | `info` by default                                                                      |

- Back up the storage folder. Without it, every device has to be paired again. Before changing `STORAGE_PATH` of a server in use, stop it and move the folder to the new place.
- Anyone who can connect to the server can control the devices. If Koti.js runs on the same computer, `LISTEN_ADDRESS=127.0.0.1` blocks others. The dashboard then opens only on that computer, for example through an SSH tunnel: `ssh -L 5580:127.0.0.1:5580 user@server`.

## systemd service file

```
sudo nano /etc/systemd/system/matter-server.service
```

```
[Unit]
Description=Matter server
After=network-online.target
Wants=network-online.target

[Service]
WorkingDirectory=/home/koti/koti.js/matter-server
ExecStart=node index.ts
Environment=STORAGE_PATH=/home/koti/.matter_server
Environment=LISTEN_ADDRESS=127.0.0.1
Restart=on-failure
User=koti

[Install]
WantedBy=multi-user.target
```

```
sudo systemctl daemon-reload
sudo systemctl enable matter-server.service
sudo systemctl start matter-server.service
```
