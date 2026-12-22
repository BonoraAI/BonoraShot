// Ligação com o GNOME: a tecla Print e a extensão. Nada aqui muda sem a pessoa pedir.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {T} from './idioma.js';

const SHELL = 'org.gnome.shell', TECLAS = 'org.gnome.shell.keybindings', MIDIA = 'org.gnome.settings-daemon.plugins.media-keys';
const ATALHO = '/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/bonorashot/';
const EXTENSAO = 'bonorashot@bonoraai.github.io';
const NOVO = ['<Super>Print'];
const guardado = () => GLib.build_filenamev([GLib.get_user_config_dir(), 'bonorashot', 'atalho.json']);

const existe = id => !!Gio.SettingsSchemaSource.get_default()?.lookup(id, true);
const igual = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const trocar = (s, chave, lista) => { if (!s.set_strv(chave, lista)) throw new Error(`${chave}: ${T('Não consegui mudar esta opção')}`); };
const com = (l, item) => l.includes(item) ? l : [...l, item];
const sem = (l, item) => l.filter(x => x !== item);

export const temGnome = () => existe(SHELL) && existe(TECLAS) && existe(MIDIA) && existe(`${MIDIA}.custom-keybinding`);

export const atalhoLigado = () => new Gio.Settings({schema_id: MIDIA}).get_strv('custom-keybindings').includes(ATALHO);

export function ligarAtalho(ligar) {
    const teclas = new Gio.Settings({schema_id: TECLAS}), midia = new Gio.Settings({schema_id: MIDIA});
    const nosso = Gio.Settings.new_with_path(`${MIDIA}.custom-keybinding`, ATALHO), lista = midia.get_strv('custom-keybindings');
    if (ligar) {
        if (!atalhoLigado()) {
            // Guarda o atalho da pessoa antes de mudar. null = estava no padrão do sistema.
            const antes = teclas.get_user_value('show-screenshot-ui')?.deepUnpack() ?? null;
            GLib.mkdir_with_parents(GLib.path_get_dirname(guardado()), 0o700);
            GLib.file_set_contents(guardado(), JSON.stringify(antes));
        }
        trocar(teclas, 'show-screenshot-ui', NOVO);
        nosso.set_string('name', T('BonoraShot: capturar tela'));
        nosso.set_string('command', 'gapplication action br.com.bonora.BonoraShot capturar');
        nosso.set_string('binding', 'Print');
        trocar(midia, 'custom-keybindings', com(lista, ATALHO));
    } else {
        trocar(midia, 'custom-keybindings', sem(lista, ATALHO));
        for (const k of ['name', 'command', 'binding']) nosso.reset(k);
        // Só devolve o atalho do GNOME se ele ainda estiver como o BonoraShot deixou.
        if (GLib.file_test(guardado(), GLib.FileTest.EXISTS)) {
            if (igual(teclas.get_strv('show-screenshot-ui'), NOVO)) {
                let antes = null;
                try { antes = JSON.parse(new TextDecoder().decode(GLib.file_get_contents(guardado())[1])); } catch { /* volta ao padrão */ }
                if (Array.isArray(antes)) trocar(teclas, 'show-screenshot-ui', antes.filter(t => typeof t === 'string'));
                else teclas.reset('show-screenshot-ui');
            }
            GLib.unlink(guardado());
        }
    }
    Gio.Settings.sync();
}

export const extensaoLigada = () => new Gio.Settings({schema_id: SHELL}).get_strv('enabled-extensions').includes(EXTENSAO);

export function ligarExtensao(ligar) {
    const s = new Gio.Settings({schema_id: SHELL});
    trocar(s, 'enabled-extensions', (ligar ? com : sem)(s.get_strv('enabled-extensions'), EXTENSAO));
    if (ligar) trocar(s, 'disabled-extensions', sem(s.get_strv('disabled-extensions'), EXTENSAO));
    Gio.Settings.sync();
}
