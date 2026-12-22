#!/usr/bin/env bash
# Monta o repositório APT do BonoraShot, com os dados que as lojas de aplicativos leem (AppStream).
# Uso: montar-apt.sh <pasta com os .deb> <pasta de saída> <impressão digital da chave GPG>
set -euo pipefail
[ $# -eq 3 ] || { echo "Uso: $0 <pasta-dos-deb> <saida> <chave>" >&2; exit 2; }
AQUI="$(cd "$(dirname "$0")" && pwd)"
DEBS="$(realpath "$1")"; SAIDA="$(realpath -m "$2")"; CHAVE="$3"
URL="${BONORASHOT_URL:-https://bonoraai.github.io/BonoraShot}"
ARQS="amd64 arm64"; COMP=main; SUITE=stable
[ ! -e "$SAIDA" ] || { echo "A pasta de saída já existe: $SAIDA" >&2; exit 1; }
T="$(mktemp -d)"; trap 'rm -rf -- "$T"' EXIT

mkdir -p "$SAIDA/pool/$COMP" "$SAIDA/dists/$SUITE/$COMP/dep11"
cp "$DEBS"/bonorashot_*_all.deb "$SAIDA/pool/$COMP/"
cd "$SAIDA"; D="dists/$SUITE"

# Lista de pacotes: o mesmo .deb serve para qualquer processador.
for a in all $ARQS; do
  mkdir -p "$D/$COMP/binary-$a"
  apt-ftparchive packages "pool/$COMP" > "$D/$COMP/binary-$a/Packages"
  gzip -9nk "$D/$COMP/binary-$a/Packages"
done

# Catálogo: nome, descrição, imagens e ícone da versão mais nova.
novo=""
for f in "pool/$COMP"/*.deb; do
  if [ -z "$novo" ] || dpkg --compare-versions "$(dpkg-deb -f "$f" Version)" gt "$(dpkg-deb -f "$novo" Version)"; then novo="$f"; fi
done
dpkg-deb -x "$novo" "$T/raiz"
"${APPSTREAM_COMPOSE:-appstreamcli}" ${APPSTREAM_COMPOSE:+--} compose --prefix=/usr --origin=bonorashot --result-root="$T/cat" \
  --data-dir="$T/cat/dados" --icons-dir="$T/cat/icones" --icon-policy=64x64=cached,128x128=cached "$T/raiz"
xml="$(find "$T/cat/dados" -name '*.xml.gz' -print -quit)"
gunzip -c "$xml" | sed 's#^\( *\)<id>br\.com\.bonora\.BonoraShot</id>#&\n\1<pkgname>bonorashot</pkgname>#' > "$T/cat.xml"
grep -q '<pkgname>bonorashot</pkgname>' "$T/cat.xml" || { echo "O catálogo saiu sem o nome do pacote." >&2; exit 1; }
appstreamcli convert "$T/cat.xml" "$T/cat.yml"
for a in $ARQS; do gzip -9nc "$T/cat.yml" > "$D/$COMP/dep11/Components-$a.yml.gz"; cp "$T/cat.yml" "$D/$COMP/dep11/Components-$a.yml"; done
for t in 64x64 128x128; do
  tar --sort=name --owner=0 --group=0 --numeric-owner --mtime='2026-01-01 UTC' -C "$T/cat/icones/$t" -cf "$D/$COMP/dep11/icons-$t.tar" .
  gzip -9nk "$D/$COMP/dep11/icons-$t.tar"
done

apt-ftparchive -o APT::FTPArchive::Release::Origin=BonoraShot -o APT::FTPArchive::Release::Label=BonoraShot \
  -o APT::FTPArchive::Release::Suite=$SUITE -o APT::FTPArchive::Release::Codename=$SUITE \
  -o APT::FTPArchive::Release::Components=$COMP -o APT::FTPArchive::Release::Architectures="all $ARQS" \
  -o APT::FTPArchive::Release::Description="Repositorio oficial do BonoraShot" release "$D" > "$T/Release"
mv "$T/Release" "$D/Release"
gpg --batch --yes -u "$CHAVE" --clearsign -o "$D/InRelease" "$D/Release"
gpg --batch --yes -u "$CHAVE" -abs -o "$D/Release.gpg" "$D/Release"

# Chave pública e receita que a pessoa instala uma vez.
gpg --batch --armor --export "$CHAVE" > bonorashot.asc
{ printf 'Types: deb\nURIs: %s\nSuites: %s\nComponents: %s\nArchitectures: amd64 arm64\nSigned-By:\n' "$URL" "$SUITE" "$COMP"
  sed 's/^$/./; s/^/ /' bonorashot.asc; } > bonorashot.sources
cp "$AQUI/index.html" index.html
touch .nojekyll
echo "Repositório montado: $(basename "$novo")"
