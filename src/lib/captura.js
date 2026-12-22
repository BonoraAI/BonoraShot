// Pede a imagem da tela ao GNOME, pelo caminho oficial (portal), com autorização do usuário.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Cairo from 'cairo';
import {T} from './idioma.js';

const PORTAL = 'org.freedesktop.portal.Desktop', OBJ = '/org/freedesktop/portal/desktop';
const LOJA = 'org.freedesktop.impl.portal.PermissionStore', OBJ_LOJA = '/org/freedesktop/impl/portal/PermissionStore';
let contador = 0;

const chamar = (dest, obj, iface, metodo, args) => new Promise((ok, erro) => {
    Gio.DBus.session.call(dest, obj, iface, metodo, args, null, Gio.DBusCallFlags.NONE, 10000, null, (c, r) => {
        try { ok(c.call_finish(r)); } catch (e) { erro(e); }
    });
});

// 'yes', 'no' ou null (nunca perguntado)
export async function permissao(appId) {
    try {
        const r = await chamar(LOJA, OBJ_LOJA, LOJA, 'Lookup', new GLib.Variant('(ss)', ['screenshot', 'screenshot']));
        return r.recursiveUnpack()[0][appId]?.[0] ?? null;
    } catch {
        return null;
    }
}

export async function registrar(appId) {
    try {
        await chamar(PORTAL, OBJ, 'org.freedesktop.host.portal.Registry', 'Register', new GLib.Variant('(sa{sv})', [appId, {}]));
    } catch (e) {
        console.debug(`Registro no portal: ${e.message}`); // o GTK pode já ter registrado esta conexão
    }
}

// Devolve a imagem (cairo). O arquivo que o portal cria é apagado logo após a leitura.
export async function capturar(limite = 20) {
    const con = Gio.DBus.session, ficha = `bonorashot${++contador}`;
    const pedido = `${OBJ}/request/${con.get_unique_name().slice(1).replaceAll('.', '_')}/${ficha}`;
    let sinal = 0, relogio = 0;
    const resposta = new Promise((ok, erro) => {
        sinal = con.signal_subscribe(PORTAL, 'org.freedesktop.portal.Request', 'Response', pedido, null,
            Gio.DBusSignalFlags.NONE, (_c, _s, _o, _i, _n, p) => ok(p.recursiveUnpack()));
        relogio = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, limite, () => {
            relogio = 0;
            erro(new Error(T('O GNOME não respondeu ao pedido de captura.')));
            return GLib.SOURCE_REMOVE;
        });
    });
    try {
        const envio = chamar(PORTAL, OBJ, 'org.freedesktop.portal.Screenshot', 'Screenshot', new GLib.Variant('(sa{sv})', ['', {
            handle_token: new GLib.Variant('s', ficha), interactive: new GLib.Variant('b', false),
        }]));
        const [[codigo, dados]] = await Promise.all([resposta, envio]);
        if (codigo !== 0 || !dados.uri) throw new Error(T('A captura não foi autorizada.'));
        const arq = Gio.File.new_for_uri(dados.uri);
        try {
            return Cairo.ImageSurface.createFromPNG(arq.get_path());
        } finally {
            try { arq.delete(null); } catch (e) { console.warn(`Sobrou um arquivo temporário: ${e.message}`); }
        }
    } finally {
        con.signal_unsubscribe(sinal);
        if (relogio) GLib.source_remove(relogio);
    }
}
