// SPDX-License-Identifier: GPL-3.0-or-later
// A tela do BonoraShot é uma foto da própria tela: com a animação normal de janela, ela "pularia" ao abrir.
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const APP = 'br.com.bonora.BonoraShot', TITULO = 'Captura BonoraShot';

export default class Captura extends Extension {
    enable() {
        // 'map' chega antes ao gerenciador do GNOME. Por isso o preparo é feito quando a janela é criada.
        global.display.connectObject('window-created', (_d, win) => this._preparar(win), this);
    }

    _preparar(win) {
        const ator = win.get_compositor_private();
        if (!ator) return;
        const abrir = () => { if (this._eDaCaptura(win)) Main.wm.skipNextEffect(ator); };
        abrir();
        win.connectObject('notify::wm-class', abrir, 'notify::title', abrir,
            'shown', () => { if (this._eDaCaptura(win) && !win.has_focus() && !this._outraEmFoco()) Main.activateWindow(win); },
            'unmanaging', () => { if (this._eDaCaptura(win)) Main.wm.skipNextEffect(ator); }, this);
    }

    // Só a tela cheia da captura. As preferências e a tela de autorização seguem com a animação normal.
    _eDaCaptura(win) {
        return win.get_wm_class() === APP && win.get_title() === TITULO;
    }

    _outraEmFoco() {
        const f = global.display.focus_window;
        return !!f && this._eDaCaptura(f);
    }

    disable() {
        global.display.disconnectObject(this);
        for (const a of global.get_window_actors()) a.meta_window.disconnectObject(this);
    }
}
