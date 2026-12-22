// O que fazer com a imagem pronta: copiar, salvar, imprimir, buscar no Google e enviar ao prnt.sc.
import Gdk from 'gi://Gdk?version=4.0';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import Soup from 'gi://Soup?version=3.0';
import {T} from './idioma.js';

// PNG em memória, passando por um arquivo temporário privado (a biblioteca só grava em arquivo).
export function paraPng(imagem) {
    const dir = GLib.dir_make_tmp('bonorashot-XXXXXX'), arq = GLib.build_filenamev([dir, 'i.png']);
    try {
        imagem.writeToPNG(arq);
        return GLib.Bytes.new(GLib.file_get_contents(arq)[1]);
    } finally {
        GLib.unlink(arq);
        GLib.rmdir(dir);
    }
}

export function copiar(imagem) {
    const area = Gdk.Display.get_default().get_clipboard();
    if (!area.set_content(Gdk.ContentProvider.new_for_bytes('image/png', paraPng(imagem))))
        throw new Error(T('A área de transferência recusou a imagem.'));
}

export function nomeNovo(pasta, ext, agora = GLib.DateTime.new_now_local()) {
    const base = T('Captura de tela de %s', agora.format('%Y-%m-%d %H-%M-%S'));
    for (let i = 0; ; i++) {
        const nome = `${base}${i ? ` (${i})` : ''}.${ext}`;
        if (!GLib.file_test(GLib.build_filenamev([pasta, nome]), GLib.FileTest.EXISTS)) return nome;
    }
}

export function formatoDe(caminho) {
    const m = /\.(png|jpe?g|bmp)$/i.exec(caminho);
    return m ? m[1].toLowerCase().replace('jpeg', 'jpg') : null;
}

export function salvar(imagem, caminho, qualidade = 90) {
    const fmt = formatoDe(caminho) ?? 'png', png = paraPng(imagem);
    let dados = png.toArray();
    if (fmt !== 'png') {
        const pix = GdkPixbuf.Pixbuf.new_from_stream(Gio.MemoryInputStream.new_from_bytes(png), null);
        const jpg = fmt === 'jpg';
        dados = pix.save_to_bufferv(jpg ? 'jpeg' : 'bmp', jpg ? ['quality'] : [], jpg ? [String(qualidade)] : [])[1];
    }
    // Grava inteiro ou não grava: uma falha não estraga o arquivo que já existia.
    Gio.File.new_for_path(caminho).replace_contents(dados, null, false, Gio.FileCreateFlags.NONE, null);
}

export function imprimir(imagem, janela, aoTerminar) {
    const op = new Gtk.PrintOperation({n_pages: 1, job_name: 'BonoraShot', embed_page_setup: true, allow_async: true});
    const l = imagem.getWidth(), a = imagem.getHeight(), pagina = new Gtk.PageSetup();
    if (l > a) pagina.set_orientation(Gtk.PageOrientation.LANDSCAPE);
    op.set_default_page_setup(pagina);
    op.connect('draw-page', (_o, ctx) => {
        const cr = ctx.get_cairo_context(), W = ctx.get_width(), H = ctx.get_height();
        // Cabe na folha sem ampliar além de 96 pontos por polegada.
        const e = Math.min(W / l, H / a, ctx.get_dpi_x() / 96);
        cr.translate((W - l * e) / 2, 0);
        cr.scale(e, e);
        cr.setSourceSurface(imagem, 0, 0);
        cr.paint();
        cr.$dispose();
    });
    op.connect('done', (_o, res) => {
        let erro = null;
        if (res === Gtk.PrintOperationResult.ERROR) {
            try { op.get_error(); } catch (e) { erro = e; }
            erro ??= new Error(T('A impressão falhou.'));
        }
        aoTerminar(res === Gtk.PrintOperationResult.APPLY, erro);
    });
    op.run(Gtk.PrintOperationAction.PRINT_DIALOG, janela);
}

const abrirNoNavegador = (url, janela) => new Promise((ok, erro) => Gio.AppInfo.launch_default_for_uri_async(url, janela.get_display().get_app_launch_context(), null, (_o, r) => {
    try { Gio.AppInfo.launch_default_for_uri_finish(r); ok(url); } catch (e) { erro(e); }
}));

// O prnt.sc só recebe imagens pelo navegador. A própria página envia o que for colado nela e mostra o link.
export function enviar(imagem, janela) {
    copiar(imagem);
    return abrirNoNavegador('https://prnt.sc/', janela);
}

// O navegador abre uma página local, usada uma vez, que envia a imagem para a busca do Google.
let servidor = null;
export function paginaBusca(png, destino = 'https://lens.google.com/v3/upload') {
    return `<!doctype html><html><meta charset="utf-8"><title>${T('Buscando no Google')}</title>
<body style="font:16px sans-serif;background:#1e1e1e;color:#eee;display:grid;place-items:center;height:90vh">${T('Enviando a imagem para a busca do Google…')}
<form method="post" enctype="multipart/form-data" action="${destino}" hidden><input type="file" name="encoded_image"></form>
<script>const b=Uint8Array.from(atob("${GLib.base64_encode(png.toArray())}"),c=>c.charCodeAt(0));
const d=new DataTransfer();d.items.add(new File([b],"captura.png",{type:"image/png"}));
const f=document.forms[0];f.encoded_image.files=d.files;f.submit();</script></body></html>`;
}

export function buscarNoGoogle(imagem, janela) {
    servidor?.disconnect();
    const html = new TextEncoder().encode(paginaBusca(paraPng(imagem)));
    const s = servidor = new Soup.Server(), rota = `/${GLib.uuid_string_random()}`;
    const fechar = () => { s.disconnect(); if (servidor === s) servidor = null; };
    s.add_handler(null, (_s, msg, caminho) => {
        if (caminho !== rota || msg.get_method() !== 'GET') { msg.set_status(404, null); return; }
        const h = msg.get_response_headers();
        h.append('Cache-Control', 'no-store');
        h.append('Referrer-Policy', 'no-referrer');
        msg.set_status(200, null);
        msg.set_response('text/html; charset=utf-8', Soup.MemoryUse.COPY, html);
        msg.connect('finished', () => GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { fechar(); return GLib.SOURCE_REMOVE; }));
    });
    s.listen_local(0, Soup.ServerListenOptions.IPV4_ONLY);
    GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 60, () => { fechar(); return GLib.SOURCE_REMOVE; });
    const url = `http://127.0.0.1:${s.get_uris()[0].get_port()}${rota}`;
    return abrirNoNavegador(url, janela).catch(e => { fechar(); throw e; });
}
