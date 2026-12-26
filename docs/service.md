# Run the page as a service

A service keeps Lookbook running on Linux or macOS and starts it again if it stops. If you're running the page in a container, use the [Docker guide](docker.md).

## Access from another device

Keep the default address, `127.0.0.1`, if you only open the page on the computer running it. Lookbook serves plain HTTP, so keep port 8765 off the public internet.

For another device, pick one of the setups below. In the Linux unit, change the flags in `ExecStart`. On macOS, make the same changes in `ProgramArguments`, with a separate `<string>` for each flag and value.

### Tailscale only, without a login

For one person, use [Tailscale](https://tailscale.com/) so you can open the page from devices on your private network. Run this on the machine serving the page to find its Tailscale address.

```sh
tailscale ip -4
```

Set `--host <the machine's Tailscale address> --no-login` and leave the password unset. Open that address on port 8765 from a device that can reach it over Tailscale.

### Home network, with a password

Set `--host 0.0.0.0` and follow the password steps for your operating system below. If you're switching to a password, remove `--no-login` and `LOOKBOOK_LOGIN=off`. This listens on all IPv4 interfaces. Open the machine's home network address on port 8765 and sign in.

### Home network, without a login

Set `--host 0.0.0.0 --no-login` and leave the password unset. Anyone on your Wi-Fi who can reach the page can see your clothes, photos, outfits, and activity, and save or delete outfits or change the avatar.

You can set `LOOKBOOK_LOGIN=off` in the service environment in place of `--no-login`. If you're switching login off, remove the password from the service settings before you restart it.

With login off, IP addresses, names without a dot, and names ending in `.local`, `.lan`, `.home.arpa`, or `.ts.net` work by default. To use another name, add it to `LOOKBOOK_HOSTS` in the service environment. Separate multiple names with commas.

## Linux

On Linux, [systemd](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html) reads a unit file, which tells it how to start Lookbook. Start by making the configuration folders and finding the path to the command.

```sh
mkdir -p ~/.config/systemd/user ~/.config/lookbook
command -v lookbook
```

If you're using a password, create the environment file with mode `600` so only its owner can read and write it. Ask the owner to add a line starting with `LOOKBOOK_PASSWORD=` and to quote the password if it contains spaces.

```sh
touch ~/.config/lookbook/server.env
chmod 600 ~/.config/lookbook/server.env
```

Save this as `~/.config/systemd/user/lookbook.service`. Replace the path to the command with the one you found above, and use the closet path and host for your setup. In the unit, `%h` stands for your home directory.

```ini
[Unit]
Description=Lookbook

[Service]
Type=simple
Environment="LOOKBOOK_CLOSET=%h/lookbook-closet"
EnvironmentFile=-%h/.config/lookbook/server.env
ExecStart=%h/.local/bin/lookbook serve --no-open --host 127.0.0.1
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
```

`loginctl enable-linger` lets your user services start at boot and keeps them running after you log out. Load the unit and start Lookbook.

```sh
loginctl enable-linger "$USER"
systemctl --user daemon-reload
systemctl --user enable lookbook.service
systemctl --user restart lookbook.service
systemctl --user is-active lookbook.service
```

When the service is running, `is-active` prints `active`. After you edit the unit, reload it and restart the service.

## macOS

A [launch agent](https://developer.apple.com/library/archive/documentation/MacOSX/Conceptual/BPSystemStartup/Chapters/CreatingLaunchdJobs.html) is a service that runs in your login session. Start by making the configuration folders and finding the Lookbook command.

```sh
mkdir -p ~/Library/LaunchAgents ~/.config/lookbook
command -v lookbook
```

If you're using a password, create this file and ask the owner to put the password by itself on one line. Keep the file outside your closet.

```sh
touch ~/.config/lookbook/password
chmod 600 ~/.config/lookbook/password
```

Save this property list, the launch agent's configuration file, as `~/Library/LaunchAgents/com.ptrandev.lookbook.plist`. Use the path from `command -v lookbook` in place of `/usr/local/bin/lookbook`. Change the closet path and flags to match your setup.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.ptrandev.lookbook</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/sh</string>
    <string>-c</string>
    <string>
export LOOKBOOK_CLOSET="$HOME/lookbook-closet"
if [ -f "$HOME/.config/lookbook/password" ]; then
  LOOKBOOK_PASSWORD=$(cat "$HOME/.config/lookbook/password") || exit 1
  export LOOKBOOK_PASSWORD
fi
exec "$0" serve --no-open "$@"
    </string>
    <string>/usr/local/bin/lookbook</string>
    <string>--host</string>
    <string>127.0.0.1</string>
  </array>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
</dict>
</plist>
```

Check that `plutil` prints `OK` before loading the property list. After editing a loaded property list, [unload the service](maintain.md#uninstall) with the command in the macOS row, then load it again.

```sh
plist="$HOME/Library/LaunchAgents/com.ptrandev.lookbook.plist"
plutil -lint "$plist"
launchctl bootstrap "gui/$(id -u)" "$plist"
```

## Check the page

Use the address you open in your browser. The example is for a local install. Use the machine's Tailscale or home network address for the other setups.

```sh
curl -fsS http://127.0.0.1:8765/health
```

`/health` returns `{"ok":true}` when the server answers. Open the page on a device you want to use, sign in if you set a password, and check that your closet appears.

If you're checking the API, `GET /api/session` shows whether the page needs a login. `GET /api/state` returns the closet data, and the page sends changes to `/api/outfits` and `/api/avatar`. When a password is set, those data routes need a browser session or an `Authorization: Bearer <password>` header.
