#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
RENDER_DIR="$ROOT_DIR/rendered"

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run this script with sudo."
  exit 1
fi

if [[ ! -f "$ROOT_DIR/.env" ]]; then
  echo "Missing $ROOT_DIR/.env. Copy .env.example first."
  exit 1
fi

set -a
source "$ROOT_DIR/.env"
set +a

apt-get update
apt-get install -y gnupg2 wget lsb-release gettext-base ca-certificates

if [[ ! -f /etc/apt/sources.list.d/freeswitch.list ]]; then
  wget -O - https://files.freeswitch.org/repo/deb/debian-release/fsstretch-archive-keyring.asc | apt-key add -
  echo "deb http://files.freeswitch.org/repo/deb/debian-release/ $(lsb_release -sc) main" > /etc/apt/sources.list.d/freeswitch.list
  echo "deb-src http://files.freeswitch.org/repo/deb/debian-release/ $(lsb_release -sc) main" >> /etc/apt/sources.list.d/freeswitch.list
fi

apt-get update
apt-get install -y freeswitch-meta-all

"$SCRIPT_DIR/render-config.sh" "$RENDER_DIR"

backup_dir="/etc/freeswitch.backup.$(date +%Y%m%d%H%M%S)"
if [[ -d /etc/freeswitch ]]; then
  cp -a /etc/freeswitch "$backup_dir"
  echo "Backed up existing /etc/freeswitch to $backup_dir"
fi

cp "$RENDER_DIR/vars.xml" /etc/freeswitch/vars.xml
cp "$RENDER_DIR/autoload_configs/sofia.conf.xml" /etc/freeswitch/autoload_configs/sofia.conf.xml
cp "$RENDER_DIR/sip_profiles/external.xml" /etc/freeswitch/sip_profiles/external.xml
cp "$RENDER_DIR/dialplan/default/privacy_call.xml" /etc/freeswitch/dialplan/default/privacy_call.xml
cp "$RENDER_DIR/directory/default/1000.xml" /etc/freeswitch/directory/default/1000.xml

systemctl enable freeswitch
systemctl restart freeswitch

echo
echo "FreeSWITCH pilot install complete."
echo "Next steps:"
echo "  1. Verify TLS certificates and SIP profile paths"
echo "  2. Open firewall ports 5061/tcp and ${FREESWITCH_RTP_START:-16384}-${FREESWITCH_RTP_END:-32768}/udp"
echo "  3. Test with two clients before using the main server"
