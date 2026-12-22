#!/usr/bin/env bash
# Testa o BonoraShot em um GNOME isolado, com pasta pessoal própria, sem tocar na sessão aberta.
# Uso: [DEB=pacote.deb] testes/rodar.sh <pasta-das-imagens> <cenario> [largura x altura ...]
# Com DEB, usa os arquivos do pacote (só os caminhos /usr são trocados). Sem DEB, usa "make install".
set -uo pipefail
P="$(realpath "$(dirname "$0")/..")"; DEB="${DEB:+$(realpath "$DEB")}"
IMGDIR="$(mkdir -p "$1" && realpath "$1")" CENARIO="$2"; shift 2
MONITORES=""; for m in "${@:-1920x1080}"; do MONITORES+=" --virtual-monitor $m"; done
T=$(mktemp -d); trap 'pkill -f -- "$T/" 2>/dev/null; fusermount3 -uq "$T/run/doc" 2>/dev/null; rm -rf "$T"' EXIT
export P IMGDIR CENARIO MONITORES T
mkdir -p "$T"/{cfg,cache,data,run,home/Imagens,home/Desktop}; chmod 700 "$T/run"
if [ -n "$DEB" ]; then
  dpkg-deb -x "$DEB" "$T"
  sed -i "s#/usr/share/bonorashot#$T/usr/share/bonorashot#g" "$T/usr/bin/bonorashot" "$T"/usr/share/dbus-1/services/*.service
else
  make -s -C "$P" install PREFIX="$T/usr" || exit 1
fi
echo 'XDG_PICTURES_DIR="$HOME/Imagens"' > "$T/cfg/user-dirs.dirs"
export HOME="$T/home" XDG_CONFIG_HOME="$T/cfg" XDG_DATA_HOME="$T/data" XDG_CACHE_HOME="$T/cache" XDG_RUNTIME_DIR="$T/run"
export PATH="$T/usr/bin:$PATH" XDG_DATA_DIRS="$T/usr/share:${XDG_DATA_DIRS:-/usr/local/share:/usr/share}"
export LANG="${IDIOMA:-pt_BR.UTF-8}" LANGUAGE= LC_ALL= XDG_CURRENT_DESKTOP=ubuntu:GNOME WAYLAND_DISPLAY=wayland-9 NO_AT_BRIDGE=1
unset DISPLAY GSETTINGS_BACKEND
timeout 110 dbus-run-session -- /usr/bin/python3 "$P/testes/cenario.py" >"$T/saida" 2>"$T/erros"; r=$?; cat "$T/saida"; grep -a -A8 Traceback "$T/erros"
grep -aE "JS ERROR|bonorashot|BonoraShot|Gjs-CRITICAL|Gtk-CRITICAL|Gtk-WARNING" "$T/erros" "$T/log" | grep -v DING | sed -E "s/^[^ ]*\/(log|erros)://; s/[0-9]{4,}//g" | sort | uniq -c | head -20
[ -n "${VERLOG:-}" ] && grep -a -A6 'JS ERROR' "$T/log" | grep -v DING | head -30
exit $r
