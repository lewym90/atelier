#!/usr/bin/env bash
# Zwalnia miejsce na serwerze bez ruszania danych i kopii zapasowych:
# 1. stare dzienniki systemu (zostaje ostatnie 50 MB) i pobrane paczki instalacyjne,
# 2. biblioteki do kart graficznych w lektorze Nawigacji (/opt/nav-tts/venv), których serwer bez karty nie używa.
# Nowy zestaw bibliotek powstaje obok, jest sprawdzany prawdziwym zdaniem i dopiero wtedy zastępuje stary.
# Gdy po podmianie lektor nie mówi, stary zestaw wraca. Usuwany jest dopiero po udanej próbie.
# Uruchomienie (jako root): curl -fsSL https://raw.githubusercontent.com/lewym90/atelier/main/serwer/zwolnij-miejsce.sh | bash
set -euo pipefail
T=/opt/nav-tts; STARY=$T/venv; NOWY=$T/venv-nowy; ODLOZONY=$T/venv-stary; PROBA=""; PID=""
wolne() { df --output=avail -m / | tail -1 | tr -d ' '; }
sprzatnij() { [ -n "$PID" ] && kill "$PID" 2>/dev/null; [ -n "$PROBA" ] && rm -rf "$PROBA"; [ -d "$STARY" ] && rm -rf "$NOWY"; return 0; }
mowi() { # $1 port; zdanie jest za każdym razem inne, żeby nie odpowiedziała pamięć nagrań
  local f; f=$(mktemp)
  curl -fsS --max-time 240 -o "$f" "http://127.0.0.1:$1/nav-tts?v=ewa&t=Pr%C3%B3ba%20lektora%20numer%20$(date +%s)" 2>/dev/null && [ "$(stat -c %s "$f")" -gt 20000 ] && [ "$(head -c 4 "$f")" = RIFF ]
  local w=$?; rm -f "$f"; return $w
}
marek() { # głos Microsoftu; $1 port
  local n; n=$(curl -fsS --max-time 60 -o /dev/null -w '%{size_download}' "http://127.0.0.1:$1/nav-tts?v=marek&t=Pr%C3%B3ba%20Marka%20numer%20$(date +%s)" 2>/dev/null) && [ "$n" -gt 2000 ]
}
glosy() { mowi "$1" && { [ "$MAREK" = 0 ] || marek "$1" || { sleep 5; marek "$1"; }; }; }
czekaj() { local i; for i in $(seq 1 60); do curl -fsS --max-time 3 "http://127.0.0.1:$1/nav-tts/health" >/dev/null 2>&1 && return 0; sleep 1; done; return 1; }

main() {
[ "$(id -u)" -eq 0 ] || { echo "Uruchom jako root (sudo)."; exit 1; }
PRZED=$(wolne); echo "Wolne przed: $PRZED MB"
echo "1/2 Stare dzienniki i pobrane paczki..."
journalctl --vacuum-size=50M >/dev/null 2>&1 || true
apt-get clean >/dev/null 2>&1 || true
echo "Wolne: $(wolne) MB"

echo "2/2 Lektor Nawigacji..."
if command -v nvidia-smi >/dev/null 2>&1 || ls /dev/nvidia* >/dev/null 2>&1; then echo "STOP: ten serwer ma kartę graficzną. Lektora nie ruszam."; exit 0; fi
[ -x "$STARY/bin/python" ] && systemctl is-active --quiet nav-tts || { echo "STOP: lektor nie działa jeszcze przed zmianą. Nie ruszam go."; exit 0; }
[ ! -e "$ODLOZONY" ] || { echo "STOP: istnieje $ODLOZONY z poprzedniej próby. Wklej mi ten komunikat."; exit 2; }
LISTA=$("$STARY/bin/python" -m pip freeze 2>/dev/null)
grep -qiE '^nvidia-|^triton==' <<<"$LISTA" || { echo "Lektor nie ma już bibliotek do kart graficznych. Nic do zrobienia."; exit 0; }
[ "$(wolne)" -gt 2500 ] || { echo "STOP: za mało miejsca na bezpieczną podmianę ($(wolne) MB, potrzeba 2500). Lektora nie ruszam."; exit 2; }
PORT=$(grep '^NAV_TTS_PORT=' /etc/nav-tts.env | cut -d= -f2)
trap sprzatnij EXIT
PROBA=$(mktemp -d)
mowi "$PORT" || { echo "STOP: Ewa nie odpowiada jeszcze przed zmianą. Lektora nie ruszam."; exit 2; }
MAREK=0; marek "$PORT" && MAREK=1 || true
echo "  Ewa mówi, Marek $([ "$MAREK" = 1 ] && echo też || echo "nie odpowiada już teraz"). Buduję lekką wersję obok (kilka minut)..."
rm -rf "$NOWY"; python3 -m venv "$NOWY"
# te same wersje co teraz, tylko torch w odmianie bez kart graficznych
TORCH=$(grep -i '^torch==' <<<"$LISTA" | sed 's/+.*//')
grep -viE '^(nvidia-|cuda-|triton==|torch==)' <<<"$LISTA" > "$PROBA/lista"
"$NOWY/bin/pip" install -q --no-cache-dir --index-url https://download.pytorch.org/whl/cpu --extra-index-url https://pypi.org/simple "$TORCH+cpu" >"$PROBA/pip" 2>&1 \
  && "$NOWY/bin/pip" install -q --no-cache-dir -r "$PROBA/lista" >>"$PROBA/pip" 2>&1 \
  || { tail -5 "$PROBA/pip"; echo "STOP: nie udało się zbudować lekkiej wersji. Stary lektor działa bez zmian."; exit 2; }
if "$NOWY/bin/pip" freeze | grep -qiE '^nvidia-'; then echo "STOP: lekka wersja znowu pobrała biblioteki do kart. Stary lektor działa bez zmian."; exit 2; fi
P2=19480; while ss -ltnH "( sport = :$P2 )" | grep -q .; do P2=$((P2+1)); done
( set -a; . /etc/nav-tts.env; set +a; NAV_TTS_PORT=$P2 NAV_TTS_CACHE="$PROBA/nagrania" exec "$NOWY/bin/python" "$T/nav-tts.py" >"$PROBA/dziennik" 2>&1 ) & PID=$!
czekaj $P2 && glosy $P2 || { tail -5 "$PROBA/dziennik"; echo "STOP: lekka wersja nie przeszła próby mowy. Stary lektor działa bez zmian."; exit 2; }
kill "$PID" 2>/dev/null || true; wait "$PID" 2>/dev/null || true; PID=""
echo "  Lekka wersja mówi. Podmieniam..."
systemctl stop nav-tts
mv "$STARY" "$ODLOZONY"; mv "$NOWY" "$STARY"
grep -rlIF "$NOWY" "$STARY/bin" "$STARY/pyvenv.cfg" | xargs -r sed -i "s#$NOWY#$STARY#g" # skróty (pip) pamiętają poprzedni folder
systemctl start nav-tts || true
if czekaj "$PORT" && glosy "$PORT" && "$STARY/bin/pip" --version >/dev/null 2>&1; then
  rm -rf "$ODLOZONY"; echo "  Lektor Nawigacji działa na lekkiej wersji."
else
  systemctl stop nav-tts || true; rm -rf "$STARY"; mv "$ODLOZONY" "$STARY"; systemctl start nav-tts || true
  czekaj "$PORT" && echo "STOP: po podmianie coś nie zagrało, wróciła stara wersja i działa." || echo "STOP: wróciła stara wersja, ale lektor nie odpowiada. Wklej mi: journalctl -u nav-tts -n 20"
  exit 3
fi
echo; echo "Wolne przed: $PRZED MB, teraz: $(wolne) MB"; echo "MIEJSCE ZWOLNIONE"
}
main </dev/null
