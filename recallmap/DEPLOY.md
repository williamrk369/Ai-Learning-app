# Deploying RecallMap to a VPS

This guide takes you from "no server" to `https://your-domain` serving the
RecallMap page. Every command is explained. Do the steps in order.

**How it fits together**

```
Browser ──HTTPS──▶ Caddy (ports 80/443, gets the certificate)
                     │  private Docker network
                     ▼
                   app (Next.js on port 3000, not reachable from outside)
```

Lines that start with `local$` run on **your own computer**. Lines that start
with `server$` run **on the VPS**. Don't type the `local$` / `server$` part.

---

## Step 1 — Create an SSH key on your computer

An SSH key is a pair of files: a **private key** (stays on your computer,
never share it) and a **public key** (you give this to the server). It's how
you log in without a password, and it's far harder to break than a password.

macOS, Linux, and Windows 10/11 (PowerShell) all have the same command:

```bash
local$ ssh-keygen -t ed25519 -C "recallmap-vps"
```

- `ssh-keygen` — the tool that makes key pairs.
- `-t ed25519` — use the Ed25519 algorithm (modern, short, secure).
- `-C "recallmap-vps"` — a comment/label so you can recognise the key later.

Press **Enter** to accept the default location (`~/.ssh/id_ed25519`). When
asked for a passphrase, **set one** — it encrypts the private key, so a stolen
laptop doesn't mean a stolen server.

Now print the **public** key so you can copy it:

```bash
local$ cat ~/.ssh/id_ed25519.pub
```

- `cat` prints a file. The `.pub` file is the public half — safe to share.

(Windows PowerShell: `Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub`.)

Copy the whole line (starts with `ssh-ed25519 ...`).

---

## Step 2 — Rent the VPS

Any of these work; pick one near your users. Approximate plans with
**4 vCPU / 8 GB RAM**:

| Provider     | Plan name (look for)          |
| ------------ | ----------------------------- |
| Hetzner Cloud | CX32 / CPX31 (cheapest option) |
| DigitalOcean | Basic Droplet 4 vCPU / 8 GB   |
| Vultr        | Cloud Compute 4 vCPU / 8 GB   |
| Akamai/Linode | Shared 8 GB                   |

When creating the server choose:

1. **Image / OS:** Ubuntu **24.04 LTS** (LTS = long-term support, gets
   security updates until 2029; this guide assumes it).
2. **Region:** closest to you / your users.
3. **Authentication:** **SSH key** → paste the public key from Step 1.
   (Don't pick "password".)
4. **IPv4:** yes. IPv6: yes if offered (free).
5. **Backups:** optional, but cheap insurance.
6. Give it a name, e.g. `recallmap-prod`, and create it.

Write down the server's **public IPv4 address** (e.g. `203.0.113.10`). Below
it's called `SERVER_IP`.

---

## Step 3 — First login

```bash
local$ ssh root@SERVER_IP
```

- `ssh` opens an encrypted remote shell.
- `root@SERVER_IP` — log in as user `root` on that address. Your key is used
  automatically.

The first time, it asks *"Are you sure you want to continue connecting?"* —
type `yes`. That saves the server's fingerprint so future connections can
detect impostors.

### Update the system

```bash
server$ apt update && apt upgrade -y
```

- `apt update` — downloads the latest list of available packages.
- `&&` — run the next command only if the first one succeeded.
- `apt upgrade -y` — installs all available updates; `-y` answers "yes".

If it says a reboot is required: `reboot`, wait 30 s, then `ssh root@SERVER_IP` again.

---

## Step 4 — Create a normal user (don't work as root)

`root` can do anything, so mistakes are costly and it's the account attackers
try first. Create your own user with `sudo` rights:

```bash
server$ adduser deploy
```

- Creates user `deploy` with a home folder `/home/deploy`. It asks for a
  password — set a strong one (used for `sudo`, not for SSH login). Other
  questions (name, phone…) can be left blank with Enter.

```bash
server$ usermod -aG sudo deploy
```

- `usermod` modifies a user. `-aG sudo` **a**ppends them to the **G**roup
  `sudo`, which lets them run admin commands with `sudo`.

```bash
server$ rsync --archive --chown=deploy:deploy ~/.ssh /home/deploy
```

- Copies root's `.ssh` folder (which contains your public key in
  `authorized_keys`) to the new user, so your key works for `deploy` too.
- `--archive` keeps permissions; `--chown=deploy:deploy` makes `deploy` the
  owner (SSH refuses keys owned by the wrong user).

**Test it in a second terminal before going further** (keep the root one open
as a safety net):

```bash
local$ ssh deploy@SERVER_IP
```

```bash
server$ sudo whoami
```

- `sudo` runs a command as root (asks for `deploy`'s password). It should print
  `root`. If so, your user works.

From now on, work as `deploy`.

---

## Step 5 — Lock down SSH

Turn off password logins and direct root logins. Bots try thousands of
passwords per day against every public server; with this, they can't even try.

```bash
server$ sudo nano /etc/ssh/sshd_config.d/99-hardening.conf
```

- `nano` is a simple text editor. Files in `sshd_config.d/` are extra SSH
  server settings that survive system upgrades.

Paste:

```
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
```

- No logging in as root, no passwords, keys only.

Save: **Ctrl+O**, **Enter**, then exit: **Ctrl+X**.

```bash
server$ sudo sshd -t
```

- Checks the SSH config for errors. No output = good. **Don't continue if it
  prints an error** — you could lock yourself out.

```bash
server$ sudo systemctl restart ssh
```

- `systemctl` controls background services; this restarts SSH with the new
  settings. Existing sessions stay connected.

**Test again from a new local terminal** with `ssh deploy@SERVER_IP`. It must
still work. Also check `ssh root@SERVER_IP` is now refused
(`Permission denied`). Only then close the old sessions.

---

## Step 6 — Firewall

A firewall blocks every port except the ones you list. We need just three:
SSH (22), HTTP (80) and HTTPS (443).

```bash
server$ sudo ufw allow OpenSSH
```

- `ufw` = "Uncomplicated Firewall", Ubuntu's front-end for the kernel firewall.
- Allows port 22. **Do this first**, or enabling the firewall cuts off your
  SSH session.

```bash
server$ sudo ufw allow 80/tcp
```

```bash
server$ sudo ufw allow 443/tcp
```

```bash
server$ sudo ufw allow 443/udp
```

- 80 is plain HTTP: Let's Encrypt uses it to verify you own the domain, and
  Caddy uses it to redirect visitors to HTTPS. 443/tcp is HTTPS. 443/udp is
  HTTP/3 (faster on mobile networks).

```bash
server$ sudo ufw enable
```

- Turns the firewall on (and on every boot). Answer `y`.

```bash
server$ sudo ufw status verbose
```

- Shows the rules. You should see 22, 80, 443 allowed and
  `Default: deny (incoming)`.

> **Docker note:** ports that Docker publishes skip UFW's rules. That's why
> `docker-compose.yml` publishes **only** 80 and 443 (Caddy) and keeps the
> app's port 3000 private. If you later add a database, don't add a `ports:`
> line for it.

Optional but recommended — the provider's own **cloud firewall** (Hetzner /
DigitalOcean / Vultr all have one, free) with the same three ports gives a
second layer.

### Automatic security updates

```bash
server$ sudo apt install -y unattended-upgrades
```

```bash
server$ sudo dpkg-reconfigure --priority=low unattended-upgrades
```

- Installs and enables automatic installation of security patches. Choose
  **Yes** when asked.

---

## Step 7 — Point your domain at the server

Do this now: DNS changes can take minutes to hours to spread, and Caddy can
only get a certificate once they have.

At your domain registrar / DNS provider (Namecheap, Cloudflare, Porkbun,
GoDaddy…), open the DNS settings for your domain and add:

| Type   | Name / Host | Value               | TTL      |
| ------ | ----------- | ------------------- | -------- |
| `A`    | `@`         | `SERVER_IP` (IPv4)  | 300 / Auto |
| `A`    | `www`       | `SERVER_IP` (IPv4)  | 300 / Auto |
| `AAAA` | `@`         | server's IPv6       | 300 / Auto |
| `AAAA` | `www`       | server's IPv6       | 300 / Auto |

- `A` maps a name to an IPv4 address; `AAAA` to an IPv6 address. Only add
  AAAA records if your server has IPv6 — a wrong AAAA record breaks
  certificates.
- `@` means the bare domain (`example.com`); `www` means `www.example.com`.
- TTL is how long resolvers cache the answer; 300 s makes fixes take effect
  quickly.
- Delete any old `A`/`AAAA`/`CNAME` records for `@` or `www` that point
  elsewhere (e.g. a registrar "parking" page).
- **Cloudflare users:** set the records to **DNS only** (grey cloud) for now,
  so Caddy can get its certificate directly.

Want the site on a subdomain like `app.example.com`? Use Name `app` instead of
`@`, and the `www` redirect in the Caddyfile won't apply (you can delete that
block).

Check it from your computer:

```bash
local$ nslookup yourdomain.com
```

- Asks DNS for the domain's address. When it returns `SERVER_IP`, you're
  ready. (macOS/Linux can also use `dig +short yourdomain.com`.)

---

## Step 8 — Install Docker on the server

These are Docker's official install steps for Ubuntu. They add Docker's own
package source so you get current versions.

```bash
server$ sudo apt install -y ca-certificates curl git
```

- Tools needed next: CA certificates (to trust HTTPS), `curl` (downloads
  files), `git` (fetches your code).

```bash
server$ sudo install -m 0755 -d /etc/apt/keyrings
```

- Creates the folder where package-signing keys are stored, with standard
  permissions (`0755` = owner can write, everyone can read).

```bash
server$ sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
```

- Downloads Docker's signing key. apt uses it to verify packages really come
  from Docker. `-fsSL` = fail on errors, silent, show errors, follow redirects.

```bash
server$ sudo chmod a+r /etc/apt/keyrings/docker.asc
```

- Makes the key readable by **a**ll users (apt needs to read it).

```bash
server$ echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list
```

- Writes one line telling apt where Docker's packages live.
  `$(dpkg --print-architecture)` fills in your CPU type (e.g. `amd64`);
  `$(... $VERSION_CODENAME)` fills in your Ubuntu codename (`noble`).
  `sudo tee` writes it to a root-owned file.

```bash
server$ sudo apt update
```

```bash
server$ sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

- Installs the Docker engine, its CLI, the container runtime, the image
  builder, and **Docker Compose** (runs multi-container setups from
  `docker-compose.yml`).

```bash
server$ sudo usermod -aG docker deploy
```

- Lets `deploy` run `docker` without `sudo`. (Membership in the `docker` group
  is effectively root access — only give it to accounts you trust.)

Log out and back in so the new group applies:

```bash
server$ exit
```

```bash
local$ ssh deploy@SERVER_IP
```

```bash
server$ docker run --rm hello-world
```

- Downloads and runs a tiny test container; `--rm` deletes it afterwards. You
  should see "Hello from Docker!".

---

## Step 9 — Get the code onto the server

```bash
server$ git clone https://github.com/williamrk369/Ai-Learning-app.git
```

- Copies the repository into a new folder `Ai-Learning-app`. (The repo is
  public, so no credentials are needed. If you make it private later, use a
  GitHub *deploy key* instead.)

If the code hasn't been merged into `main` yet, switch to the branch it's on:

```bash
server$ cd Ai-Learning-app && git checkout claude/busy-bell-4gnu7g
```

- `cd` changes folder; `git checkout <branch>` switches to that branch.

```bash
server$ cd ~/Ai-Learning-app/recallmap
```

- The Next.js app, Dockerfile, `docker-compose.yml` and `Caddyfile` all live
  here.

### Configure your domain

```bash
server$ cp .env.example .env
```

```bash
server$ nano .env
```

- Copies the example settings file, then opens it. Set:

```
DOMAIN=yourdomain.com
ACME_EMAIL=you@yourmail.com
```

- `DOMAIN` — the bare domain you pointed at the server in Step 7 (no
  `https://`, no `www`).
- `ACME_EMAIL` — Let's Encrypt emails you here if a certificate is about to
  expire (normally Caddy renews it automatically, so you shouldn't get any).

Save with Ctrl+O, Enter, Ctrl+X. `.env` is git-ignored, so it never ends up
in the repo.

---

## Step 10 — Launch

```bash
server$ docker compose up -d --build
```

- `docker compose` reads `docker-compose.yml`.
- `up` creates and starts both services (`app` and `caddy`).
- `--build` builds the app image from the `Dockerfile` first (takes ~1–2 min
  the first time).
- `-d` = detached: runs in the background so you get your terminal back.

```bash
server$ docker compose ps
```

- Lists the containers. Both should be `running` / `Up`.

```bash
server$ docker compose logs -f caddy
```

- Shows Caddy's log and keeps following it (`-f`). Look for
  `certificate obtained successfully`. Press **Ctrl+C** to stop watching
  (the containers keep running).

Open `https://yourdomain.com` on your phone. You should see the Coming-soon
page with a padlock. `http://` and `www.` addresses redirect to it.

The `restart: unless-stopped` setting means both containers come back
automatically after a reboot or crash.

---

## Updating the site later

After you push new code to GitHub:

```bash
server$ cd ~/Ai-Learning-app && git pull
```

- Downloads and applies the latest commits on the current branch.

```bash
server$ cd recallmap && docker compose up -d --build
```

- Rebuilds the app image and replaces the running container. Caddy keeps its
  certificates (they're stored in the `caddy_data` volume).

```bash
server$ docker image prune -f
```

- Deletes old, unused images so the disk doesn't fill up. `-f` skips the
  "are you sure?" prompt.

---

## Useful commands

| Command | What it does |
| ------- | ------------ |
| `docker compose logs -f app` | Follow the Next.js logs |
| `docker compose restart caddy` | Restart Caddy (e.g. after editing `Caddyfile`) |
| `docker compose down` | Stop and remove the containers (volumes/certs are kept) |
| `df -h` | Free disk space |
| `htop` | Live CPU/RAM usage (`sudo apt install htop`) |

**Never run `docker compose down -v`** unless you mean it: `-v` deletes the
volumes, including the certificates. Let's Encrypt limits how many
certificates you can get per week, so re-issuing too often can lock you out
for days.

---

## Troubleshooting

**Caddy log says the certificate failed / "timeout during connect" / "NXDOMAIN"**
- DNS isn't pointing at the server yet: re-check Step 7 with `nslookup`.
- Port 80 or 443 is blocked: check `sudo ufw status` and your provider's cloud
  firewall.
- A stale `AAAA` record points somewhere else: remove it.
- Cloudflare proxy (orange cloud) is on: switch to DNS only.
- Fix the cause, then `docker compose restart caddy`.

**`docker compose up` says `Set DOMAIN in .env`**
- You're not in the `recallmap` folder, or `.env` is missing/misspelled.

**Can't SSH in any more**
- Use your provider's web **console** (in its dashboard) to log in and fix
  `/etc/ssh/sshd_config.d/99-hardening.conf` or `ufw` rules.

**Site shows "502 Bad Gateway"**
- The app container isn't running: `docker compose ps` and
  `docker compose logs app`.
