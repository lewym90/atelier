#!/usr/bin/env bash
# Instaluje (albo aktualizuje) serwer Atelier obok istniejących aplikacji.
# Dodaje tylko: /opt/atelier, /var/lib/atelier, /etc/atelier.env, użytkownika i usługę atelier, zegar atelier-narzedzia,
# polecenie atelier oraz własną trasę /etc/caddy/conf.d/atelier.caddy. Niczego innego nie zmienia.
# Przed instalacją zapisuje stan pozostałych aplikacji, po niej porównuje. Gdy coś przestanie działać, sam wyłącza Atelier.
# Klucz AI bierze z Trendo (/root/.trendo-gemini). Nie wyświetla go i nie wysyła nigdzie poza Google.
# Uruchomienie (jako root): curl -fsSL https://raw.githubusercontent.com/lewym90/atelier/main/serwer/install.sh | bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_SUSPEND=1
DIR=/opt/atelier
DANE=/var/lib/atelier
ENVF=/etc/atelier.env

ustaw_tajne() { # $1 haslo|kod, $2 opis
  local H1 H2
  if ! ( : </dev/tty ) 2>/dev/null; then echo "Brak terminala. Ustaw to później poleceniem: atelier $1"; return 0; fi
  exec 3</dev/tty
  while :; do
    read -rsp "$2 (min. 4 znaki): " H1 <&3; echo
    [ "${#H1}" -ge 4 ] || { echo "Za krótkie, spróbuj jeszcze raz."; continue; }
    read -rsp "Wpisz jeszcze raz: " H2 <&3; echo
    [ "$H1" = "$H2" ] && break
    echo "Wpisy się różnią, spróbuj jeszcze raz."
  done
  exec 3<&-
  printf '%s' "$H1" | runuser -u atelier -- env ATELIER_DANE="$DANE" "$DIR/node/bin/node" --no-warnings "$DIR/app/ustaw.mjs" "$1"
}
ustaw_jawne() { runuser -u atelier -- env ATELIER_DANE="$DANE" "$DIR/node/bin/node" --no-warnings "$DIR/app/ustaw.mjs" "$1" "$2" </dev/null; }

# pobiera plik z GitHuba i sprawdza sumę kontrolną; $1 adres, $2 adres sum (albo pusty), $3 nazwa w sumach, $4 cel
pobierz_sprawdz() {
  local URL=$1 SUMY=$2 NAZWA=$3 CEL=$4 T
  T=$(mktemp -d)
  curl -fsSL --retry 3 "$URL" -o "$T/plik"
  if [ -n "$SUMY" ]; then
    curl -fsSL --retry 3 "$SUMY" -o "$T/sumy"
    local OCZ; OCZ=$(grep -E "[ *]$NAZWA\$" "$T/sumy" | head -1 | cut -d' ' -f1)
    [ -z "$OCZ" ] && OCZ=$(head -1 "$T/sumy" | cut -d' ' -f1)
    [ "$(sha256sum "$T/plik" | cut -d' ' -f1)" = "$OCZ" ] || { rm -rf "$T"; echo "STOP: suma kontrolna $NAZWA się nie zgadza."; return 1; }
  fi
  mv "$T/plik" "$CEL"; rm -rf "$T"
}

# --- ochrona pozostałych aplikacji: stan przed instalacją i po niej ---
zly_kod() { case "$1" in 000|502|503|504) return 0 ;; *) return 1 ;; esac; }
adresy() { # wszystkie trasy z conf.d (poza Atelier) i znane adresy
  { cat /etc/caddy/Caddyfile /etc/caddy/conf.d/*.caddy 2>/dev/null | grep -oE '^[[:space:]]*(handle_path|handle|route)[[:space:]]+/[A-Za-z0-9_/.-]+' \
      | awk '{print $2}' | sed 's:/*$:/:' | grep -v '^/atelier-api/' | sed "s#^#https://$HOST#" || true
    printf '%s\n' "https://$HOST/" "https://planer.$HOST/" "https://dom.$HOST/"; } | sort -u
}
kod_adresu() { local k; k=$(curl -s -o /dev/null -w '%{http_code}' --max-time 12 "$1" 2>/dev/null) || true; echo "${k:-000}"; }
uslugi() { # stale działające usługi; bez jednorazowych zadań z zegarów
  local u; systemctl list-units --type=service --state=running --no-legend --plain 2>/dev/null | awk '{print $1}' | grep -vE '^(atelier|user@|getty|serial-getty|session-|apt-|unattended|packagekit|fwupd)' \
    | while read -r u; do [ "$(systemctl show -p UnitFileState --value "$u" 2>/dev/null </dev/null)" = enabled ] && echo "$u"; done || true
}
zapisz_stan() { local a; uslugi > "$STAN/uslugi"; adresy | while read -r a; do echo "$(kod_adresu "$a") $a"; done > "$STAN/adresy"; }
co_padlo() { # wypisuje tylko to, co działało przed instalacją, a teraz nie działa
  local u k a n
  while read -r u; do systemctl is-active --quiet "$u" </dev/null || echo "usługa $u"; done < "$STAN/uslugi"
  while read -r k a; do zly_kod "$k" && continue; n=$(kod_adresu "$a"); if zly_kod "$n"; then echo "$a (było $k, jest $n)"; fi; done < "$STAN/adresy"
}
wycofaj() { # wyłącza Atelier i zdejmuje trasę; dane i hasło zostają
  rm -f /etc/caddy/conf.d/atelier.caddy
  systemctl reload caddy 2>/dev/null || true
  systemctl disable --now atelier atelier-narzedzia.timer >/dev/null 2>&1 || true
}

main() {
[ "$(id -u)" -eq 0 ] || { echo "Uruchom jako root (sudo)."; exit 1; }
command -v caddy >/dev/null || { echo "STOP: ten skrypt wymaga działającego Caddy."; exit 2; }
CF=/etc/caddy/Caddyfile
grep -q 'conf.d' "$CF" || { echo "STOP: Caddyfile nie wczytuje conf.d. Nic nie zmieniam."; exit 2; }
IP=$(curl -4fsS https://api.ipify.org)
HOST="${IP//./-}.sslip.io"
WOLNE=$(df --output=avail -B1 / | tail -1)
[ "$WOLNE" -gt $((4 * 1024 * 1024 * 1024)) ] || { echo "STOP: na dysku jest mniej niż 4 GB wolnego. Nic nie zmieniam."; exit 2; }
# nazwy muszą być wolne albo nasze
if [ ! -f "$ENVF" ]; then
  for X in "$DIR" "$DANE" /usr/local/bin/atelier /etc/systemd/system/atelier.service /etc/caddy/conf.d/atelier.caddy; do
    if [ -e "$X" ] && ! grep -qs instalator-atelier "$DIR/.znak" && [ ! -x "$DIR/bin/yt-dlp" ]; then echo "STOP: $X już istnieje i nie pochodzi z tego instalatora. Nic nie zmieniam."; exit 2; fi
  done
fi
if grep -ls 'atelier-api' "$CF" /etc/caddy/conf.d/*.caddy 2>/dev/null | grep -qv '/conf.d/atelier.caddy$'; then echo "STOP: trasa /atelier-api jest już zajęta. Nic nie zmieniam."; exit 2; fi
caddy validate --config "$CF" --adapter caddyfile >/dev/null 2>&1 || { echo "STOP: obecna konfiguracja Caddy ma błąd jeszcze przed instalacją. Nic nie zmieniam."; exit 2; }
RAM=$(awk '/^MemAvailable/ {print int($2/1024)}' /proc/meminfo)
if [ "$RAM" -lt 700 ] && ! systemctl is-active --quiet atelier; then echo "STOP: wolne jest tylko $RAM MB pamięci, a Atelier potrzebuje zapasu 700 MB. Nic nie zmieniam."; exit 2; fi
STAN=$(mktemp -d); trap 'rm -rf "$STAN"' EXIT
echo "Zapisuję stan Twoich aplikacji przed instalacją..."
zapisz_stan
echo "Zapisane: usługi $(wc -l < "$STAN/uslugi"), adresy $(wc -l < "$STAN/adresy")."
mkdir -p "$DIR/bin" "$DANE"; echo instalator-atelier > "$DIR/.znak"

# --- port: raz wybrany zostaje w /etc/atelier.env ---
if [ -f "$ENVF" ] && grep -q '^PORT=' "$ENVF"; then PORT=$(grep '^PORT=' "$ENVF" | cut -d= -f2)
else
  PORT=19020
  while ss -ltnH "( sport = :$PORT )" | grep -q .; do PORT=$((PORT+1)); done
fi

case "$(uname -m)" in x86_64) ARCH=x64; YT=yt-dlp_linux; DENO=deno-x86_64-unknown-linux-gnu.zip ;;
  aarch64|arm64) ARCH=arm64; YT=yt-dlp_linux_aarch64; DENO=deno-aarch64-unknown-linux-gnu.zip ;;
  *) echo "STOP: nieznany procesor $(uname -m)"; exit 2 ;; esac

# --- ffmpeg (Łącznik zwykle już go zainstalował) i unzip; doinstalowywane tylko, jeśli ich brak ---
BRAK=()
command -v ffmpeg >/dev/null && command -v ffprobe >/dev/null || BRAK+=(ffmpeg)
command -v unzip >/dev/null || BRAK+=(unzip)
if [ ${#BRAK[@]} -gt 0 ]; then
  echo "Doinstalowuję: ${BRAK[*]} (inne aplikacje nic nie tracą)..."
  apt-get update -qq >/dev/null 2>&1 || true
  timeout 900 apt-get install -y -qq --no-install-recommends --no-remove "${BRAK[@]}" >/dev/null 2>&1 || { echo "STOP: nie udało się zainstalować: ${BRAK[*]}"; exit 2; }
fi

# --- własny Node 24 (nie dotyka systemowego ani innych aplikacji) ---
NODE="$DIR/node/bin/node"
if [ ! -x "$NODE" ] && [ -x /opt/wir/node/bin/node ] && [ "$(/opt/wir/node/bin/node -p 'process.versions.node.split(".")[0]')" -ge 24 ]; then
  cp -r /opt/wir/node "$DIR/node"
fi
if [ ! -x "$NODE" ] || [ "$("$NODE" -p 'process.versions.node.split(".")[0]')" -lt 24 ]; then
  echo "Pobieram Node.js 24 (tylko dla Atelier)..."
  TMPN=$(mktemp -d)
  curl -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt -o "$TMPN/SUMS"
  FILE=$(grep -o "node-v[0-9.]*-linux-$ARCH.tar.xz" "$TMPN/SUMS" | head -1)
  curl -fsSL "https://nodejs.org/dist/latest-v24.x/$FILE" -o "$TMPN/$FILE"
  (cd "$TMPN" && grep " $FILE\$" SUMS | sha256sum -c - >/dev/null) || { echo "STOP: suma kontrolna Node się nie zgadza."; exit 2; }
  rm -rf "$DIR/node"; mkdir -p "$DIR/node"
  tar -xJf "$TMPN/$FILE" -C "$DIR/node" --strip-components=1
  rm -rf "$TMPN"
fi
echo "Node: $("$NODE" -v)"

# --- yt-dlp (samodzielny plik, bez Pythona) ---
echo "Pobieram najnowszy yt-dlp..."
pobierz_sprawdz "https://github.com/yt-dlp/yt-dlp/releases/latest/download/$YT" \
  "https://github.com/yt-dlp/yt-dlp/releases/latest/download/SHA2-256SUMS" "$YT" "$DIR/bin/yt-dlp.nowy"
chmod 755 "$DIR/bin/yt-dlp.nowy"
if "$DIR/bin/yt-dlp.nowy" --version >/dev/null 2>&1; then mv -f "$DIR/bin/yt-dlp.nowy" "$DIR/bin/yt-dlp"
else rm -f "$DIR/bin/yt-dlp.nowy"; [ -x "$DIR/bin/yt-dlp" ] || { echo "STOP: yt-dlp nie uruchamia się na tym serwerze."; exit 2; }; fi
echo "yt-dlp: $("$DIR/bin/yt-dlp" --version)"

# --- deno (YouTube wymaga go do odszyfrowania filmów) ---
[ ! -x "$DIR/bin/deno" ] && [ -x /opt/wir/bin/deno ] && cp /opt/wir/bin/deno "$DIR/bin/deno"
if [ ! -x "$DIR/bin/deno" ] || [ "${ATELIER_NOWE_DENO:-0}" = 1 ]; then
  echo "Pobieram deno (potrzebny do YouTube)..."
  TMPD=$(mktemp -d)
  if pobierz_sprawdz "https://github.com/denoland/deno/releases/latest/download/$DENO" \
      "https://github.com/denoland/deno/releases/latest/download/$DENO.sha256sum" "$DENO" "$TMPD/deno.zip" \
     && unzip -oq "$TMPD/deno.zip" -d "$TMPD" && "$TMPD/deno" --version >/dev/null 2>&1; then
    install -m 755 "$TMPD/deno" "$DIR/bin/deno"
  else echo "UWAGA: deno się nie zainstalował – TikTok/Instagram działają, YouTube może nie."; fi
  rm -rf "$TMPD"
fi

# --- kod serwera z GitHuba ---
echo "Pobieram najnowszą wersję Atelier z GitHuba..."
TMP=$(mktemp -d)
curl -fsSL https://codeload.github.com/lewym90/atelier/tar.gz/main | tar -xz -C "$TMP"
rm -rf "$DIR/app"; mkdir -p "$DIR/app"
cp -r "$TMP"/atelier-main/serwer/. "$DIR/app/"
rm -rf "$TMP"

# --- konto systemowe i dane ---
id atelier >/dev/null 2>&1 || useradd --system --no-create-home --home-dir "$DANE" --shell /usr/sbin/nologin atelier
mkdir -p "$DANE/cache" "$DANE/deno"
chown -R atelier:atelier "$DANE"; chmod 750 "$DANE"
KLUCZ=""
[ -s /root/.trendo-gemini ] && KLUCZ=$(tr -d '\r\n ' < /root/.trendo-gemini)
[ -z "$KLUCZ" ] && [ -f "$ENVF" ] && KLUCZ=$(grep '^GEMINI_KEY=' "$ENVF" | cut -d= -f2- || true)
( umask 077; printf 'PORT=%s\nATELIER_DANE=%s\nATELIER_YTDLP=%s\nGEMINI_KEY=%s\n' "$PORT" "$DANE" "$DIR/bin/yt-dlp" "$KLUCZ" > "$ENVF" )
[ -n "$KLUCZ" ] && echo "Klucz AI: wzięty z Trendo" || echo "UWAGA: nie znalazłem klucza AI Trendo (/root/.trendo-gemini). Aplikacja zadziała bez funkcji AI."

cat > /etc/systemd/system/atelier.service <<EOF
[Unit]
Description=Atelier — makijaż, śledztwa i rolki
After=network-online.target
[Service]
User=atelier
Group=atelier
EnvironmentFile=$ENVF
Environment=PATH=$DIR/bin:/usr/local/bin:/usr/bin:/bin
Environment=HOME=$DANE
Environment=XDG_CACHE_HOME=$DANE/cache
Environment=DENO_DIR=$DANE/deno
WorkingDirectory=$DIR/app
ExecStart=$NODE --no-warnings $DIR/app/atelier.mjs
Restart=always
RestartSec=5
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=$DANE
ProtectHome=true
PrivateTmp=true
MemoryMax=900M
MemorySwapMax=300M
OOMScoreAdjust=800
TasksMax=300
CPUQuota=$(( $(nproc) > 1 ? ($(nproc) - 1) * 100 : 60 ))%
Nice=10
CPUWeight=40
IOWeight=40
[Install]
WantedBy=multi-user.target
EOF

# --- nocna aktualizacja yt-dlp (serwisy ciągle coś zmieniają) ---
cat > /etc/systemd/system/atelier-narzedzia.service <<EOF
[Unit]
Description=Atelier — aktualizacja yt-dlp
After=network-online.target
[Service]
Type=oneshot
Nice=15
ExecStart=$DIR/bin/yt-dlp --ignore-config -U
EOF
cat > /etc/systemd/system/atelier-narzedzia.timer <<'EOF'
[Unit]
Description=Atelier — codzienna aktualizacja yt-dlp
[Timer]
OnCalendar=*-*-* 04:17
RandomizedDelaySec=30min
Persistent=true
[Install]
WantedBy=timers.target
EOF

# --- polecenie atelier ---
cat > /usr/local/bin/atelier <<EOF
#!/usr/bin/env bash
# Atelier — polecenia serwera. Uruchamiaj jako root.
set -euo pipefail
DIR=$DIR; DANE=$DANE
$(declare -f ustaw_tajne ustaw_jawne)
[ "\$(id -u)" -eq 0 ] || { echo "Uruchom jako root (sudo)."; exit 1; }
PORT=\$(grep '^PORT=' $ENVF | cut -d= -f2)
case "\${1:-pomoc}" in
  stan)
    systemctl is-active --quiet atelier && echo "Usługa: działa" || echo "Usługa: NIE działa (atelier dziennik)"
    curl -fsS --max-time 10 "http://127.0.0.1:\$PORT/zdrowie"; echo
    echo "Filmy: \$(du -sh \$DANE/pliki 2>/dev/null | cut -f1)   wolne na dysku: \$(df -h --output=avail / | tail -1 | tr -d ' ')" ;;
  haslo) ustaw_tajne haslo "Nowe hasło do Atelier" ;;
  kod) ustaw_tajne kod "Nowy kod do kulis (tylko dla Ciebie)" ;;
  imie) ustaw_jawne imie "\${2:-}" ;;
  limit) ustaw_jawne limit "\${2:-}" ;;
  klucz)
    [ -s /root/.trendo-gemini ] || { echo "Nie ma pliku /root/.trendo-gemini."; exit 1; }
    K=\$(tr -d '\r\n ' < /root/.trendo-gemini); T=\$(mktemp); grep -v '^GEMINI_KEY=' $ENVF > "\$T"; printf 'GEMINI_KEY=%s\n' "\$K" >> "\$T"
    install -m 600 "\$T" $ENVF; rm -f "\$T"; systemctl restart atelier; echo "Klucz AI odświeżony z Trendo." ;;
  ciasteczka)
    if [ "\${2:-}" = "usun" ]; then rm -f \$DANE/ciasteczka.txt; echo "Ciasteczka usunięte."; exit 0; fi
    echo "Wklej zawartość pliku cookies.txt (format Netscape), potem Enter i Ctrl+D:"
    T=\$(mktemp); cat > "\$T"
    grep -qE '^(# Netscape|[^#].*\s(TRUE|FALSE)\s)' "\$T" || { rm -f "\$T"; echo "To nie wygląda na plik cookies.txt. Nic nie zmieniam."; exit 1; }
    install -o atelier -g atelier -m 600 "\$T" \$DANE/ciasteczka.txt; rm -f "\$T"; echo "Ciasteczka zapisane." ;;
  wylacz) systemctl disable --now atelier atelier-narzedzia.timer >/dev/null 2>&1 || true; rm -f /etc/caddy/conf.d/atelier.caddy; systemctl reload caddy; echo "Atelier wyłączone. Dane zostały. Powrót: ta sama linia instalacji." ;;
  aktualizuj) curl -fsSL https://raw.githubusercontent.com/lewym90/atelier/main/serwer/install.sh | bash ;;
  dziennik) journalctl -u atelier -n "\${2:-40}" --no-pager ;;
  *) cat <<'POMOC'
atelier stan              – czy działa, wersje, miejsce na dysku
atelier haslo             – zmiana hasła do aplikacji
atelier kod               – zmiana kodu do kulis (listy)
atelier imie Imię         – imię w powitaniu
atelier limit 6           – miesięczny limit na AI w dolarach
atelier klucz             – ponowne wczytanie klucza AI z Trendo
atelier ciasteczka        – wklej cookies.txt, gdy Instagram blokuje
atelier aktualizuj        – nowa wersja z GitHuba
atelier wylacz            – wyłączenie Atelier, dane zostają
atelier dziennik [n]      – ostatnie wpisy dziennika
POMOC
  ;;
esac
EOF
chmod 755 /usr/local/bin/atelier

# --- trasa w Caddy: tylko własny plik w conf.d ---
WC=/etc/caddy/conf.d/atelier.caddy
printf 'handle_path /atelier-api/* {\n\treverse_proxy 127.0.0.1:%s\n}\n' "$PORT" > "$WC"
chown --reference="$CF" "$WC"; chmod 644 "$WC"
if ! caddy validate --config "$CF" --adapter caddyfile >/dev/null 2>&1; then rm -f "$WC"; echo "STOP: Caddy nie przyjął trasy. Wycofałem ją, nic się nie zmieniło."; exit 2; fi

systemctl daemon-reload
systemctl enable atelier >/dev/null 2>&1
systemctl enable --now atelier-narzedzia.timer >/dev/null 2>&1
systemctl restart atelier
if ! systemctl reload caddy; then
  rm -f "$WC"; systemctl reload caddy 2>/dev/null || true
  echo "STOP: Caddy nie przeładował konfiguracji. Wycofałem trasę Atelier, Twoje aplikacje działają jak wcześniej."
  journalctl -u caddy -n 3 --no-pager | cut -c1-200; exit 2
fi

sleep 3
echo; echo "Porównuję Twoje aplikacje ze stanem sprzed instalacji..."
PADLO=""
for _ in 1 2 3 4; do PADLO=$(co_padlo); [ -z "$PADLO" ] && break; sleep 8; done
if [ -n "$PADLO" ]; then
  wycofaj; sleep 5
  echo "STOP: po instalacji przestało odpowiadać:"; sed 's/^/  /' <<<"$PADLO"
  echo "Wyłączyłem Atelier i zdjąłem jego trasę."
  PADLO=$(co_padlo)
  if [ -z "$PADLO" ]; then echo "Wszystko znowu działa jak przed instalacją."; else echo "Nadal nie odpowiada (wklej mi to):"; sed 's/^/  /' <<<"$PADLO"; fi
  exit 3
fi
echo "Bez zmian: wszystko, co działało przed instalacją, działa nadal."
while read -r K A; do zly_kod "$K" && echo "  (nie odpowiadało już wcześniej: $A)"; done < "$STAN/adresy" || true

echo
if curl -fsS --max-time 20 "https://$HOST/atelier-api/zdrowie" -o /tmp/atelier-zdrowie.json; then
  echo "Status: OK  $(cat /tmp/atelier-zdrowie.json)"
  if grep -q '"haslo":false' /tmp/atelier-zdrowie.json; then
    echo; echo "Teraz trzy krótkie pytania. Haseł nie widać przy wpisywaniu, to normalne."
    ustaw_tajne haslo "1/3 Hasło do aplikacji, które wpisze ona"
    ustaw_tajne kod "2/3 Twój tajny kod do pisania listów, inny niż hasło"
    if ( : </dev/tty ) 2>/dev/null; then read -rp "3/3 Jej imię do powitania: " IMIE </dev/tty; ustaw_jawne imie "$IMIE"; fi
  else
    echo "Hasło jest już ustawione. Zmienisz je poleceniem: atelier haslo"
  fi
else
  echo "Status: BŁĄD, https://$HOST/atelier-api/zdrowie nie odpowiada."
  journalctl -u atelier -n 15 --no-pager
fi
echo; echo "Wolne miejsce na dysku: $(df -h --output=avail / | tail -1 | tr -d ' ')"
echo "Aplikacja: https://lewym90.github.io/atelier/"
echo; echo "ATELIER GOTOWE"
}
main </dev/null
