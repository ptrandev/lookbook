# Maintain Lookbook

Use this guide when you need to update, move, remove, or fix a Lookbook install.

## Update

Start on the computer where your agent runs. Use [uv](https://docs.astral.sh/uv/) to upgrade the Lookbook command, then copy the skills to the same folder you used during setup.

```sh
uv tool upgrade lookbook-closet
```

Use the [skill copy command](setup.md#5-copy-the-skills-and-start-the-page) for your agent. Restart the page after each upgrade, wherever you run it.

| Page host | Restart or update |
| --- | --- |
| [Linux service](service.md#linux) | `systemctl --user restart lookbook.service` |
| [macOS launch agent](service.md#macos) | `launchctl kickstart -k "gui/$(id -u)/com.ptrandev.lookbook"` |
| [Docker Compose](docker.md#compose) | Run `docker compose pull`, then `docker compose up -d --no-build` from the Compose folder. |
| [Unraid](docker.md#unraid) | Update Lookbook on the Docker tab. |

If you started the container with `docker run`, pull the new image before you stop and remove the container.

```sh
docker pull ghcr.io/ptrandev/lookbook:latest
docker stop lookbook
docker rm lookbook
```

Start the replacement with the [same Docker command](docker.md#docker-run), using the same closet and login settings.

Check that the page answers at `/health` after you restart it. If you're using Docker, wait until the container reports `healthy`.

## Move to another computer

Stop the old page and pause edits so the files stay the same during the move. Copy the whole closet folder or clone its private backup.

On the new computer, [install the command and select the copied closet](setup.md#2-install-lookbook-and-select-the-closet). Then [copy the skills and start the page](setup.md#5-copy-the-skills-and-start-the-page). If the new page needs a password, ask the owner to set it there.

Run `lookbook check` to check the copied files. Open the new page to make sure it shows the closet you moved.

## Uninstall

Start by stopping and removing the service or container for the page.

| Page host | What to do |
| --- | --- |
| Linux | Run `systemctl --user disable --now lookbook.service`. Remove the unit from `~/.config/systemd/user/`. |
| macOS | Run `launchctl bootout "gui/$(id -u)/com.ptrandev.lookbook"`. Remove the property list from `~/Library/LaunchAgents/`. |
| Compose | Run `docker compose down` from the Compose folder. |
| Docker run | Run `docker stop lookbook`, then `docker rm lookbook`. |
| Unraid | Remove Lookbook on the Docker tab. |

Remove `lookbook` and `lookbook-outfit` from your agent's skills folder. If you created a password file, remove it too, then uninstall the command.

```sh
uv tool uninstall lookbook-closet
```

Keep the closet and its backup unless the owner asks you to delete them.

## Problems

| Message | What to do |
| --- | --- |
| `no closet found here or in ~/lookbook-closet` | Create a closet with `lookbook init` or set `LOOKBOOK_CLOSET` to the existing folder. |
| `holds a closet already` | Select that folder with `--closet` or `LOOKBOOK_CLOSET`. |
| `cutouts need the photo parts of lookbook, which are not installed` | Run `lookbook doctor` for the install command with `[photos]`. |
| `no city has the name` | Search by city and region or country. |
| `the weather service does not answer` | Retry when the computer can reach Open-Meteo. |
| `the weather service has no forecast for that day` | Use a date within about two weeks or ask the owner for a forecast. |
| `--host 0.0.0.0 makes the closet available to other devices` | Choose a [network setup](service.md#access-from-another-device) and restart. Set `LOOKBOOK_PASSWORD` for a login, or use `--no-login` or `LOOKBOOK_LOGIN=off` for open access. For local access, use `127.0.0.1`. |
| `LOOKBOOK_PASSWORD is set, but the login is off` | Remove the password to keep login off. To require a password, remove both `--no-login` and `LOOKBOOK_LOGIN=off`. |
| `This server doesn't accept this host name` | Use the machine's IP address, or add the name to `LOOKBOOK_HOSTS` and restart. |
| `Wrong password.` | Check the password in the service settings. If you changed it there, restart the service. |
| `Too many failed attempts.` | Wait for the number of seconds shown before trying again. |
| `cannot read LOOKBOOK_PASSWORD_FILE` | Make sure that Docker can read the password file at its path inside the container. |
| `its cutout is missing` | Run `lookbook photo ID --recut`. Open the new cutout. |
| `This branch has no remote, so nothing was sent.` | Link the branch to the private remote with `git push -u origin HEAD`. |
