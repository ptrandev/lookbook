# Run the page in Docker

Use [Docker](https://docs.docker.com/) if you want to run the Lookbook page in a container. Install the Lookbook command where your agent runs, and give the agent and container write access to the same closet folder. The default image serves the page, and the agent's install removes the backgrounds from photos.

## Folder access

Docker mounts the host folder at `/closet` and sets up a new closet if the folder is empty. If you already have a closet, mount the folder that contains `wardrobe.json`.

Set `PUID` and `PGID` to the numeric IDs of the user and group that can write to the folder. If you own it on the Docker host, run `id -u` and `id -g` to get those IDs. The defaults, `99` and `100`, are for [Unraid](https://unraid.net/).

The container can change the owner of a new, empty folder that belongs to root. For a closet you already have, set its permissions on the host.

The container listens on all its IPv4 addresses. Set a password or turn login off before you start it. The examples publish port 8765 on the host, so choose who can reach it using the [network guide](service.md#access-from-another-device).

For access from the Docker host alone, publish `127.0.0.1:8765:8765`. For Tailscale access, replace `127.0.0.1` in that mapping with the host's Tailscale address. With login off, anyone who can reach the published port can see the closet and change outfits and the avatar.

## Compose

To use [Docker Compose](https://docs.docker.com/compose/), save [compose.yaml](https://raw.githubusercontent.com/ptrandev/lookbook/main/compose.yaml) on the Docker host. Create a `.env` file next to it with mode `600`, and replace the example folder and IDs with yours.

Ask the owner to fill in `LOOKBOOK_PASSWORD` in the `.env` file. If the password contains a dollar sign, wrap it in single quotes.

```dotenv
LOOKBOOK_CLOSET_DIR=/srv/lookbook-closet
PUID=1000
PGID=1000
LOOKBOOK_PASSWORD=
```

To run without a login, leave `LOOKBOOK_PASSWORD` empty and set `LOOKBOOK_LOGIN=off` in `.env`. With login off, put any additional names you use to open the page in `LOOKBOOK_HOSTS`, separated by commas.

```sh
docker compose pull
docker compose up -d --no-build
```

## Docker run

Create a password file on the Docker host before you start the container. Ask the owner to put the password by itself on one line in that file.

```sh
mkdir -p "$HOME/lookbook-closet" "$HOME/.config/lookbook"
touch "$HOME/.config/lookbook/password"
chmod 600 "$HOME/.config/lookbook/password"
```

```sh
docker run -d --name lookbook --restart unless-stopped \
  -p 8765:8765 \
  --mount "type=bind,src=$HOME/lookbook-closet,dst=/closet" \
  --mount "type=bind,src=$HOME/.config/lookbook/password,dst=/run/lookbook-password,readonly" \
  -e LOOKBOOK_PASSWORD_FILE=/run/lookbook-password \
  -e "PUID=$(id -u)" -e "PGID=$(id -g)" \
  --read-only --tmpfs /tmp --security-opt no-new-privileges:true \
  --cap-drop ALL --cap-add SETUID --cap-add SETGID --cap-add CHOWN \
  ghcr.io/ptrandev/lookbook:latest
```

`LOOKBOOK_PASSWORD_FILE` points to the mounted password file inside the container. If you set `LOOKBOOK_PASSWORD` too, the container uses that value first.

To run without a login, leave out the password file mount and `LOOKBOOK_PASSWORD_FILE` and pass `-e LOOKBOOK_LOGIN=off`. If you use extra host names, pass `-e LOOKBOOK_HOSTS=closet.example.com` with your own name.

## Unraid

Save the [Lookbook template](https://raw.githubusercontent.com/ptrandev/lookbook/main/unraid/lookbook.xml) as `/boot/config/plugins/dockerMan/templates-user/my-lookbook.xml`. On the Docker tab, choose Add Container and select Lookbook. Set Closet folder to a private share, or keep `/mnt/user/appdata/lookbook/closet` if only the host needs file access.

Ask the owner to set Password or choose `off` for Login and leave Password empty. If you use a custom name with Login off, set Extra host names. Apply the template and open WebUI from the container menu.

If your agent runs in a virtual machine on the same server, mount the share there with write access. Set `LOOKBOOK_CLOSET` in your agent's environment to the mount path.

## Check the page

Check that the page answers and that Docker reports the container as healthy. Run both commands from the Docker host.

```sh
curl -fsS http://127.0.0.1:8765/health
docker inspect --format '{{.State.Health.Status}}' lookbook
```

`/health` checks that the server answers. If you published the port on a specific address, use that address in the health check. When Docker reports `healthy`, open the page, sign in if you set a password, and check that you can see your closet. If the container fails, read `docker logs lookbook`.

See [update and uninstall steps](maintain.md) when you need to replace or remove the container.
