# FreeSWITCH Pilot Server Bundle

Ky folder eshte nje pike nisjeje per `CALL APP` me `SIP + SRTP + relay` mbi `FreeSWITCH`.

Qellimi i ketij bundle:

- te pergatise nje server pilot per `2-10` pajisje
- te mbaje konfigurimin minimal dhe te kuptueshem
- te mos e prezantoje kete si konfigurim final production-hardening

## Cfare perfshin

- `scripts/install-ubuntu.sh`
  - instalim bazik ne Ubuntu
  - renderim i template-ve ne `/etc/freeswitch`
- `scripts/render-config.sh`
  - gjeneron konfigurimet nga `.env`
- `config-template/`
  - template XML per `vars`, `sofia`, `external profile`, dhe nje dialplan te thjeshte
- `.env.example`
  - vlerat qe duhet te plotesosh para instalimit

## Cfare duhet para instalimit

- Ubuntu LTS ne server
- nje domain ose subdomain, p.sh. `sip.example.com`
- porte te hapura ne firewall:
  - `5061/tcp` per SIP over TLS
  - `16384-32768/udp` per RTP/SRTP
- certifikata TLS ne server

## Cfare ben ky konfigurim

- perdor `SIP over TLS`
- synon `SRTP` per audio
- mban nje profil te vetem `external`
- vendos nje extension demo `1000`
- vendos nje bridge demo `7000`

Ky eshte vetem server pilot. Per production do te duhen edhe:

- autentikim me te forte se password statik
- rate limiting
- monitorim
- rotacion kredencialesh
- log retention i kufizuar
- certifikata reale dhe pinning ne klient

## Si perdoret

1. Kopjo `.env.example` ne `.env`
2. Ploteso variablat
3. Dergo folderin ne server
4. Ne server:

```bash
cd deploy/freeswitch
chmod +x scripts/*.sh
sudo ./scripts/install-ubuntu.sh
```

## Shenime te rendesishme

- Ky bundle eshte menduar per `pilot` ose `lab`.
- Rruga me e sigurt eshte ta provosh fillimisht ne nje `VPS test`, jo direkt ne serverin kryesor.
- `SIP over TLS` eshte hop-by-hop; mos e konsidero si garantim absolut `end-to-end` per signaling.
- `FreeSWITCH` duhet testuar me kujdes qe media te ndjeke rrugen e pritur ne rrjetin tend.
