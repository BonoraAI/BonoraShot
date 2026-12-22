// BonoraShot: captura de tela com seleção e anotações.
// SPDX-License-Identifier: GPL-3.0-or-later
import Adw from 'gi://Adw?version=1';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import {exit, programArgs, programInvocationName} from 'system';
import * as Acoes from './lib/acoes.js';
import {Config} from './lib/config.js';
import {capturar, permissao, registrar} from './lib/captura.js';
import {Sessao} from './lib/tela.js';
import * as Gnome from './lib/gnome.js';
import {T} from './lib/idioma.js';

const ID = 'br.com.bonora.BonoraShot';
const AQUI = GLib.path_get_dirname(GLib.filename_from_uri(import.meta.url)[0]);
const espera = ms => new Promise(ok => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => { ok(); return GLib.SOURCE_REMOVE; }));

GLib.set_prgname(ID);
GLib.set_application_name('BonoraShot');

const app = new Adw.Application({application_id: ID, flags: Gio.ApplicationFlags.DEFAULT_FLAGS, inactivity_timeout: 600000});
let config, sessao = null, ocupado = false, boasVindas = null, avisadoEm = 0;

const avisar = (titulo, corpo, arquivo = null) => {
    const n = Gio.Notification.new(titulo);
    if (corpo) n.set_body(corpo);
    if (arquivo) {
        n.set_default_action_and_target('app.abrir', new GLib.Variant('s', arquivo));
        n.add_button_with_target(T('Mostrar na pasta'), 'app.mostrar', new GLib.Variant('s', arquivo));
    }
    app.send_notification(arquivo ? 'salvo' : 'aviso', n);
    avisadoEm = GLib.get_monotonic_time();
};
const falhou = (oque, e) => { console.error(`${oque}: ${e.message}`); avisar(oque, e.message); };

async function iniciar(atraso = 0) {
    if (ocupado || sessao) return;
    ocupado = true;
    app.hold();
    try {
        if (await permissao(ID) !== 'yes') { pedirPermissao(); return; }
        // O próprio aviso "Captura salva" não pode sair na captura seguinte.
        for (const n of ['salvo', 'aviso']) app.withdraw_notification(n);
        if (avisadoEm && GLib.get_monotonic_time() - avisadoEm < 10e6) atraso = Math.max(atraso, 350);
        avisadoEm = 0;
        if (atraso) await espera(atraso);
        abrir(await capturar());
    } catch (e) {
        falhou(T('Não consegui capturar a tela'), e);
    } finally {
        ocupado = false;
        app.release();
    }
}

function abrir(imagem) {
    sessao = new Sessao(app, config, imagem, fazer, () => { sessao = null; });
}

async function fazer(id, tela, s) {
    try {
        const imagem = tela.resultado();
        switch (id) {
        case 'copiar':
            Acoes.copiar(imagem);
            s.encerrar();
            break;
        case 'salvar': {
            const pasta = config.pasta;
            concluirSalvar(imagem, GLib.build_filenamev([pasta, Acoes.nomeNovo(pasta, config.dados.formato)]), s);
            break;
        }
        case 'salvarComo':
            escolherArquivo(imagem, tela, s);
            break;
        case 'editar': {
            // O arquivo fica na pasta de capturas para o outro programa poder regravar.
            const pasta = config.pasta, arq = GLib.build_filenamev([pasta, Acoes.nomeNovo(pasta, 'png')]);
            Acoes.salvar(imagem, arq);
            const l = new Gtk.FileLauncher({file: Gio.File.new_for_path(arq), always_ask: true});
            l.launch(tela, null, (o, r) => { try { o.launch_finish(r); s.encerrar(); } catch (e) { GLib.unlink(arq); if (!cancelou(e)) falhou(T('Não consegui abrir o editor'), e); } });
            break;
        }
        case 'imprimir':
            Acoes.imprimir(imagem, tela, (foi, erro) => { if (erro) falhou(T('Não consegui imprimir'), erro); if (foi) s.encerrar(); });
            break;
        case 'enviar':
            await Acoes.enviar(imagem, tela);
            s.encerrar();
            avisar(T('Aperte Ctrl+V na página do prnt.sc'), T('O link aparece ali. A imagem fica pública.'));
            break;
        case 'buscar':
            await Acoes.buscarNoGoogle(imagem, tela);
            s.encerrar();
            break;
        }
    } catch (e) {
        falhou(T('Algo deu errado'), e);
    }
}

const cancelou = e => e.matches?.(Gtk.DialogError, Gtk.DialogError.DISMISSED) || e.matches?.(Gtk.DialogError, Gtk.DialogError.CANCELLED);

function concluirSalvar(imagem, caminho, s) {
    Acoes.salvar(imagem, caminho, config.dados.qualidade);
    s.encerrar();
    if (config.dados.avisar) avisar(T('Captura salva'), GLib.path_get_basename(caminho), caminho);
}

function escolherArquivo(imagem, tela, s) {
    const filtros = new Gio.ListStore({item_type: Gtk.FileFilter});
    const tipos = {png: 'PNG', jpg: 'JPG', bmp: 'BMP'}, {formato} = config.dados;
    for (const f of [formato, ...Object.keys(tipos).filter(t => t !== formato)]) {
        const filtro = new Gtk.FileFilter({name: tipos[f]});
        filtro.add_suffix(f);
        if (f === 'jpg') filtro.add_suffix('jpeg');
        filtros.append(filtro);
    }
    const pasta = config.pasta;
    const d = new Gtk.FileDialog({title: T('Salvar captura'), filters: filtros, initial_folder: Gio.File.new_for_path(pasta), initial_name: Acoes.nomeNovo(pasta, formato)});
    d.save(tela, null, (o, r) => {
        try {
            let caminho = o.save_finish(r).get_path();
            if (!caminho) throw new Error(T('Escolha uma pasta deste computador.'));
            // Sem extensão conhecida, usa o formato preferido, sem passar por cima de outro arquivo.
            if (!Acoes.formatoDe(caminho)) {
                caminho += `.${formato}`;
                if (GLib.file_test(caminho, GLib.FileTest.EXISTS)) throw new Error(T('Já existe %s.', GLib.path_get_basename(caminho)));
            }
            concluirSalvar(imagem, caminho, s);
            config.mudar({pasta: GLib.path_get_dirname(caminho)});
        } catch (e) {
            if (!cancelou(e)) falhou(T('Não consegui salvar'), e);
        }
    });
}

// Primeira vez: o GNOME só mostra o pedido de autorização para o app que está em foco.
function pedirPermissao() {
    if (boasVindas) { boasVindas.present(); return; }
    const botao = new Gtk.Button({label: T('Permitir capturas'), css_classes: ['pill', 'suggested-action'], halign: Gtk.Align.CENTER});
    const pagina = new Adw.StatusPage({icon_name: ID, title: 'BonoraShot',
        description: T('Para capturar a tela, o GNOME precisa da sua autorização. É só na primeira vez.'), child: botao});
    const caixa = new Adw.ToolbarView({content: pagina});
    caixa.add_top_bar(new Adw.HeaderBar());
    const j = boasVindas = new Adw.ApplicationWindow({application: app, title: 'BonoraShot', content: caixa, default_width: 460, default_height: 460, resizable: false});
    j.set_default_widget(botao);
    j.connect('close-request', () => { boasVindas = null; return false; });
    botao.connect('clicked', async () => {
        botao.sensitive = false;
        try {
            await capturar(600); // esta imagem traz a própria janela, então é descartada
            j.close();
            await espera(350);
            iniciar();
        } catch (e) {
            console.error(`Autorização: ${e.message}`);
            pagina.description = T('O GNOME não autorizou a captura. Se você recusou antes, abra Configurações, Aplicativos, BonoraShot e ligue "Capturas de tela".');
            botao.label = T('Tentar de novo');
            botao.sensitive = true;
        }
    });
    j.present();
}

const curto = p => { const casa = GLib.get_home_dir(); return p.startsWith(`${casa}/`) ? `~${p.slice(casa.length)}` : p; };

function preferencias() {
    const d = config.dados;
    const pag = new Adw.PreferencesPage(), salvarG = new Adw.PreferencesGroup({title: T('Salvar')}), usoG = new Adw.PreferencesGroup({title: T('Uso')});
    const formatos = ['png', 'jpg', 'bmp'];
    const fmt = new Adw.ComboRow({title: T('Formato'), model: Gtk.StringList.new(['PNG', 'JPG', 'BMP']), selected: formatos.indexOf(d.formato)});
    const qual = Adw.SpinRow.new_with_range(10, 100, 5);
    qual.title = T('Qualidade do JPG'); qual.value = d.qualidade; qual.sensitive = d.formato === 'jpg';
    fmt.connect('notify::selected', () => { config.mudar({formato: formatos[fmt.selected]}); qual.sensitive = fmt.selected === 1; });
    qual.connect('notify::value', () => config.mudar({qualidade: Math.round(qual.value)}));
    const pasta = new Adw.ActionRow({title: T('Pasta'), subtitle: curto(config.pasta), activatable: true});
    pasta.add_suffix(new Gtk.Image({icon_name: 'folder-open-symbolic'}));
    pasta.connect('activated', () => new Gtk.FileDialog({title: T('Pasta das capturas'), initial_folder: Gio.File.new_for_path(config.pasta)}).select_folder(janela, null, (o, r) => {
        try { const p = o.select_folder_finish(r).get_path(); if (p) { config.mudar({pasta: p}); pasta.subtitle = curto(p); } } catch { /* cancelou */ }
    }));
    for (const l of [fmt, qual, pasta]) salvarG.add(l);
    for (const [chave, title, subtitle] of [['manterArea', T('Lembrar a última área'), T('A captura já abre com a mesma área da anterior')], ['avisar', T('Avisar ao salvar'), T('Mostra uma notificação com o arquivo')]]) {
        const l = new Adw.SwitchRow({title, subtitle, active: d[chave]});
        l.connect('notify::active', () => config.mudar({[chave]: l.active}));
        usoG.add(l);
    }
    if (Gnome.temGnome()) {
        for (const [title, subtitle, ligado, mudar] of [
            [T('Usar a tecla Print'), T('A captura do GNOME passa para Super+Print'), Gnome.atalhoLigado, Gnome.ligarAtalho],
            [T('Abrir sem animação'), T('Liga a extensão do BonoraShot. Vale depois de sair da sessão e entrar de novo'), Gnome.extensaoLigada, Gnome.ligarExtensao],
        ]) {
            const l = new Adw.SwitchRow({title, subtitle, active: ligado()});
            l.connect('notify::active', () => {
                if (l.active === ligado()) return;
                try { mudar(l.active); } catch (e) { falhou(T('Não consegui mudar esta opção'), e); l.active = ligado(); }
            });
            usoG.add(l);
        }
    }
    pag.add(salvarG); pag.add(usoG);
    const caixa = new Adw.ToolbarView({content: pag});
    caixa.add_top_bar(new Adw.HeaderBar());
    const janela = new Adw.ApplicationWindow({application: app, title: T('Preferências do BonoraShot'), default_width: 540, default_height: 640, content: caixa});
    const teclas = new Gtk.EventControllerKey();
    teclas.connect('key-pressed', (_c, k) => { if (k !== Gdk.KEY_Escape) return false; janela.close(); return true; });
    janela.add_controller(teclas);
    janela.present();
}

function mostrarNaPasta(caminho) {
    const file = Gio.File.new_for_path(caminho);
    Gio.DBus.session.call('org.freedesktop.FileManager1', '/org/freedesktop/FileManager1', 'org.freedesktop.FileManager1', 'ShowItems',
        new GLib.Variant('(ass)', [[file.get_uri()], '']), null, Gio.DBusCallFlags.NONE, -1, null, (c, r) => {
            try { c.call_finish(r); } catch { new Gtk.FileLauncher({file}).open_containing_folder(null, null, null); }
        });
}

const acao = (nome, fn, tipo = null) => {
    const a = new Gio.SimpleAction({name: nome, parameter_type: tipo && new GLib.VariantType(tipo)});
    a.connect('activate', (_a, p) => fn(p?.unpack()));
    app.add_action(a);
};

app.connect('startup', () => {
    config = new Config();
    Gtk.IconTheme.get_for_display(Gdk.Display.get_default()).add_search_path(GLib.build_filenamev([AQUI, 'icones']));
    registrar(ID);
    acao('capturar', () => iniciar());
    acao('preferencias', preferencias);
    acao('abrir', c => Gio.AppInfo.launch_default_for_uri_async(Gio.File.new_for_path(c).get_uri(), null, null, null), 's');
    acao('mostrar', mostrarNaPasta, 's');
});
// Aberto pelo ícone: espera a grade de aplicativos sair da frente.
app.connect('activate', () => iniciar(450));

exit(await app.runAsync([programInvocationName, ...programArgs]));
