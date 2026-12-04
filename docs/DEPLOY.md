# Deploying NEXUS-CS to your VPS

The site is static files plus one small Node process for the tutor. nginx serves the files and forwards `/api/tutor`.

## 1. One-time server setup
```bash
# on the VPS (Ubuntu/Debian)
sudo apt install -y nginx nodejs rsync          # Node 18 or newer
sudo mkdir -p /var/www/nexus-cs /opt/nexus-cs
sudo chown "$USER" /var/www/nexus-cs

# tutor service
sudo git clone https://github.com/VritantaNextgen/Nexus-OS /opt/nexus-cs   # or copy server/ there
sudo cp /opt/nexus-cs/deploy/nexus-tutor.service /etc/systemd/system/
sudo install -m 600 /dev/null /etc/nexus-tutor.env
sudoedit /etc/nexus-tutor.env      # ANTHROPIC_API_KEY=..., ALLOWED_ORIGIN=https://learn.your-domain.com, TRUST_PROXY=1
sudo systemctl daemon-reload && sudo systemctl enable --now nexus-tutor
curl -s localhost:8787/api/tutor   # {"ok":true,"ready":true}

# web server
sudo cp /opt/nexus-cs/deploy/nginx.conf.example /etc/nginx/sites-available/nexus-cs
sudoedit /etc/nginx/sites-available/nexus-cs       # set server_name
sudo ln -s /etc/nginx/sites-available/nexus-cs /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d learn.your-domain.com      # TLS
```

## 2. Automatic deploys from GitHub
In the repo: Settings → Secrets and variables → Actions.

| type | name | value |
|---|---|---|
| variable | `DEPLOY_ENABLED` | `true` |
| variable | `SITE_URL` | `https://learn.your-domain.com` |
| secret | `VPS_HOST` | server hostname or IP |
| secret | `VPS_USER` | SSH user that owns `/var/www/nexus-cs` |
| secret | `VPS_PATH` | `/var/www/nexus-cs` |
| secret | `VPS_SSH_KEY` | a private key whose public half is in that user's `~/.ssh/authorized_keys` (make a dedicated deploy key) |
| secret | `ANTHROPIC_API_KEY` | optional: lets the daily papers job write one-line summaries |

From then on every push to `main`, and every daily papers refresh, builds and rsyncs `dist/` to the server.

## 3. Without a server
`python3 tools/build.py` produces a fully static `dist/` that any static host can serve. Without `/api/tutor` the tutor buttons simply stay hidden; everything else works.
