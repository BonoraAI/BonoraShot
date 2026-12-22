// Preferências, guardadas em ~/.config/bonorashot/config.json
import GLib from 'gi://GLib';
import {T} from './idioma.js';

const PADRAO = {
    pasta: '', formato: 'png', qualidade: 90, manterArea: false, avisar: true,
    cor: [0.94, 0.16, 0.16], espessura: 3, area: null,
};
const caminho = () => GLib.build_filenamev([GLib.get_user_config_dir(), 'bonorashot', 'config.json']);

export class Config {
    constructor() {
        this.dados = {...PADRAO};
        try {
            const lido = JSON.parse(new TextDecoder().decode(GLib.file_get_contents(caminho())[1]));
            for (const [k, v] of Object.entries(lido)) {
                if (k in PADRAO && (PADRAO[k] === null || typeof v === typeof PADRAO[k])) this.dados[k] = v;
            }
        } catch (e) {
            if (!e.matches?.(GLib.FileError, GLib.FileError.NOENT)) console.warn(`Preferências ignoradas: ${e.message}`);
        }
        const d = this.dados;
        if (!['png', 'jpg', 'bmp'].includes(d.formato)) d.formato = 'png';
        if (!Array.isArray(d.cor) || d.cor.length !== 3 || !d.cor.every(n => n >= 0 && n <= 1)) d.cor = PADRAO.cor;
        d.espessura = Math.max(1, Math.min(20, Math.round(d.espessura) || 3));
        d.qualidade = Math.max(10, Math.min(100, Math.round(d.qualidade) || 90));
    }

    mudar(novos) {
        Object.assign(this.dados, novos);
        try {
            GLib.mkdir_with_parents(GLib.path_get_dirname(caminho()), 0o700);
            GLib.file_set_contents(caminho(), JSON.stringify(this.dados, null, 1));
        } catch (e) {
            console.warn(`Não consegui guardar as preferências: ${e.message}`);
        }
    }

    // Última pasta usada, se ainda existir. Senão, a pasta de capturas do GNOME.
    get pasta() {
        if (this.dados.pasta && GLib.file_test(this.dados.pasta, GLib.FileTest.IS_DIR)) return this.dados.pasta;
        const base = GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_PICTURES) ?? GLib.get_home_dir();
        const p = GLib.build_filenamev([base, T('Capturas de tela')]);
        GLib.mkdir_with_parents(p, 0o755);
        return p;
    }
}
