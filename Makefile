# make install [PREFIX=/usr/local] [DESTDIR=]   make check   make deb
VERSAO = 1.0.0
ID = br.com.bonora.BonoraShot
EXT = bonorashot@bonoraai.github.io
PREFIX ?= /usr/local
SHARE = $(DESTDIR)$(PREFIX)/share
TROCAR = sed -e 's|@PREFIX@|$(PREFIX)|g' -e 's|@VERSAO@|$(VERSAO)|g'

all:

install:
	install -d $(DESTDIR)$(PREFIX)/bin $(SHARE)/bonorashot/lib $(SHARE)/bonorashot/icones/hicolor/scalable/actions \
	  $(SHARE)/applications $(SHARE)/dbus-1/services $(SHARE)/metainfo $(SHARE)/man/man1 \
	  $(SHARE)/icons/hicolor/scalable/apps $(SHARE)/gnome-shell/extensions/$(EXT)
	$(TROCAR) dados/bonorashot.in > $(DESTDIR)$(PREFIX)/bin/bonorashot
	chmod 755 $(DESTDIR)$(PREFIX)/bin/bonorashot
	install -m644 src/*.js $(SHARE)/bonorashot/
	install -m644 src/lib/*.js $(SHARE)/bonorashot/lib/
	install -m644 src/icones/hicolor/scalable/actions/*.svg $(SHARE)/bonorashot/icones/hicolor/scalable/actions/
	$(TROCAR) dados/$(ID).service.in > $(SHARE)/dbus-1/services/$(ID).service
	chmod 644 $(SHARE)/dbus-1/services/$(ID).service
	install -m644 dados/$(ID).desktop $(SHARE)/applications/
	install -m644 dados/$(ID).metainfo.xml $(SHARE)/metainfo/
	install -m644 dados/$(ID).svg $(SHARE)/icons/hicolor/scalable/apps/
	install -m644 dados/bonorashot.1 $(SHARE)/man/man1/
	install -m644 extensao/extension.js extensao/metadata.json $(SHARE)/gnome-shell/extensions/$(EXT)/

uninstall:
	rm -rf $(SHARE)/bonorashot $(SHARE)/gnome-shell/extensions/$(EXT)
	rm -f $(DESTDIR)$(PREFIX)/bin/bonorashot $(SHARE)/dbus-1/services/$(ID).service $(SHARE)/applications/$(ID).desktop \
	  $(SHARE)/metainfo/$(ID).metainfo.xml $(SHARE)/icons/hicolor/scalable/apps/$(ID).svg $(SHARE)/man/man1/bonorashot.1

check:
	LC_ALL=pt_BR.UTF-8 LANGUAGE=pt_BR gjs -m testes/unidade.js
	LC_ALL=en_US.UTF-8 LANGUAGE=en gjs -m testes/unidade.js
	appstreamcli validate --no-net dados/$(ID).metainfo.xml
	desktop-file-validate dados/$(ID).desktop
	sh -n dados/bonorashot.in

# Fonte original (sem debian/) e pacote, na pasta dist/. Usa o último commit.
dist:
	rm -rf dist && mkdir dist
	git archive --prefix=bonorashot-$(VERSAO)/ HEAD ':!debian' | gzip -9n > dist/bonorashot_$(VERSAO).orig.tar.gz

deb: dist
	tar -C dist -xzf dist/bonorashot_$(VERSAO).orig.tar.gz
	git archive HEAD debian | tar -C dist/bonorashot-$(VERSAO) -x
	cd dist/bonorashot-$(VERSAO) && dpkg-buildpackage -us -uc $(DEBFLAGS)

.PHONY: all install uninstall check dist deb
