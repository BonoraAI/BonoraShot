// A tela congelada: seleção da área, anotações e as duas barras. Uma janela por monitor.
import Gdk from 'gi://Gdk?version=4.0';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk?version=4.0';
import Pango from 'gi://Pango';
import PangoCairo from 'gi://PangoCairo';
import * as G from './geometria.js';
import * as D from './desenho.js';
import {T} from './idioma.js';

const LARANJA = [1, 0.48, 0.1];
const CURSORES = {nw: 'nw-resize', n: 'n-resize', ne: 'ne-resize', e: 'e-resize', se: 'se-resize', s: 's-resize', sw: 'sw-resize', w: 'w-resize'};
const FERRAMENTAS = [
    ['lapis', 'bs-lapis-symbolic', T('Lápis')],
    ['linha', 'bs-linha-symbolic', T('Linha (Shift prende o ângulo)')],
    ['seta', 'bs-seta-symbolic', T('Seta (Shift prende o ângulo)')],
    ['retangulo', 'bs-retangulo-symbolic', T('Retângulo (Shift faz um quadrado)')],
    ['marcador', 'bs-marcador-symbolic', T('Marca-texto')],
    ['texto', 'bs-texto-symbolic', T('Texto')],
];
const ACOES = [
    ['enviar', 'bs-nuvem-symbolic', T('Enviar ao prnt.sc e gerar um link público (Ctrl+D)')],
    ['buscar', 'system-search-symbolic', T('Buscar imagens parecidas (envia a imagem ao Google)')],
    ['imprimir', 'document-print-symbolic', T('Imprimir (Ctrl+P)')],
    ['copiar', 'edit-copy-symbolic', T('Copiar (Ctrl+C)')],
    ['salvarComo', 'document-save-symbolic', T('Salvar (Ctrl+S salva direto na última pasta)')],
    ['fechar', 'window-close-symbolic', T('Fechar (Esc)')],
];
const PALETA = ['#f02929', '#ff7a1a', '#ffd60a', '#2ec27e', '#1fb6d9', '#3584e4', '#9141ac', '#ff5fa2', '#ffffff', '#000000'];

const css = `
window.bs-tela { background: #000; }
.bs-barra { background: rgba(30,30,32,.96); border: 1px solid rgba(255,255,255,.14); border-radius: 10px; padding: 3px; }
.bs-barra button { min-width: 32px; min-height: 32px; padding: 0; border-radius: 7px; color: #f2f2f2; background: transparent; box-shadow: none; }
.bs-barra button:hover { background: rgba(255,255,255,.14); }
.bs-barra button:checked { background: #f26a0a; color: #fff; }
.bs-barra button:disabled { opacity: .35; }
.bs-amostra { border-radius: 99px; border: 2px solid #fff; min-width: 14px; min-height: 14px; }
.bs-cor { min-width: 26px; min-height: 26px; padding: 0; border-radius: 99px; border: 1px solid rgba(127,127,127,.6); }
textview.bs-texto, textview.bs-texto text { background: transparent; padding: 0; margin: 0; }
textview.bs-texto { outline: 1px dashed rgba(255,122,26,.9); outline-offset: 3px; }
.bs-dica { background: rgba(20,20,22,.88); color: #fff; border-radius: 8px; padding: 8px 14px; }
`;
let cssPronto = false;
function prepararCss() {
    if (cssPronto) return;
    const p = new Gtk.CssProvider();
    p.load_from_string(css);
    Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), p, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
    cssPronto = true;
}

export const Tela = GObject.registerClass(class Tela extends Gtk.ApplicationWindow {
    _init(sessao, monitor, origem) {
        const g = monitor.get_geometry();
        super._init({application: sessao.app, title: 'Captura BonoraShot', decorated: false, default_width: g.width, default_height: g.height, css_classes: ['bs-tela']});
        prepararCss();
        this.sessao = sessao;
        this.monitor = monitor;
        this.origem = origem;
        this.L = g.width; this.A = g.height;
        this.area = null; this.anot = []; this.refazer = [];
        this.ferramenta = null; this._gesto = null; this._editor = null;

        this.quadro = new Gtk.DrawingArea({hexpand: true, vexpand: true});
        this.quadro.set_draw_func((_q, cr) => { this._pintar(cr); cr.$dispose(); });
        this.camada = new Gtk.Fixed();
        const pilha = new Gtk.Overlay({child: this.quadro});
        pilha.add_overlay(this.camada);
        // Só os filhos (barras e texto) recebem o mouse. O vazio passa para o quadro.
        this.camada.set_can_target(true);
        this._criarBarras();
        this.dica = new Gtk.Label({label: T('Arraste para escolher a área. Esc cancela.'), css_classes: ['bs-dica'], halign: Gtk.Align.CENTER, valign: Gtk.Align.START, margin_top: 48, can_target: false});
        pilha.add_overlay(this.dica);
        this.set_child(pilha);

        const arrasto = new Gtk.GestureDrag({button: Gdk.BUTTON_PRIMARY});
        arrasto.connect('drag-begin', (e, x, y) => this._comecar(x, y));
        arrasto.connect('drag-update', (e, dx, dy) => this._andar(dx, dy, e.get_current_event_state()));
        arrasto.connect('drag-end', (e, dx, dy) => this._terminar(dx, dy, e.get_current_event_state()));
        arrasto.connect('cancel', () => this._desistirGesto());
        pilha.add_controller(arrasto);
        const mov = new Gtk.EventControllerMotion();
        mov.connect('motion', (_e, x, y) => this._cursor(x, y));
        pilha.add_controller(mov);
        const roda = new Gtk.EventControllerScroll({flags: Gtk.EventControllerScrollFlags.VERTICAL | Gtk.EventControllerScrollFlags.DISCRETE});
        roda.connect('scroll', (_e, _dx, dy) => { this._mudarEspessura(dy < 0 ? 1 : -1); return true; });
        pilha.add_controller(roda);
        const teclas = new Gtk.EventControllerKey({propagation_phase: Gtk.PropagationPhase.CAPTURE});
        teclas.connect('key-pressed', (_e, tecla, _c, estado) => this._tecla(tecla, estado));
        this.add_controller(teclas);
        this.connect('close-request', () => { sessao.encerrar(); return true; });
        this.quadro.set_cursor_from_name('crosshair');
    }

    _criarBarras() {
        const botao = (icone, dica, Tipo = Gtk.Button) => {
            const b = new Tipo({icon_name: icone, tooltip_text: dica, focus_on_click: false, can_focus: false});
            b.update_property([Gtk.AccessibleProperty.LABEL], [dica]);
            return b;
        };
        const barra = o => new Gtk.Box({orientation: o, spacing: 2, css_classes: ['bs-barra'], visible: false, cursor: Gdk.Cursor.new_from_name('default', null)});
        this.barraV = barra(Gtk.Orientation.VERTICAL);
        this.barraH = barra(Gtk.Orientation.HORIZONTAL);
        this.botoes = {};
        for (const [id, icone, dica] of FERRAMENTAS) {
            const b = botao(icone, dica, Gtk.ToggleButton);
            b.connect('clicked', () => this._escolher(this.ferramenta === id ? null : id));
            this.botoes[id] = b;
            this.barraV.append(b);
        }
        this.amostra = new Gtk.DrawingArea({content_width: 16, content_height: 16, halign: Gtk.Align.CENTER, valign: Gtk.Align.CENTER});
        this.amostra.set_draw_func((_a, cr) => {
            const [r, g, b] = this.sessao.cor;
            cr.arc(8, 8, 7, 0, 2 * Math.PI);
            cr.setSourceRGBA(r, g, b, 1); cr.fillPreserve();
            cr.setSourceRGBA(1, 1, 1, 1); cr.setLineWidth(1.5); cr.stroke();
            cr.$dispose();
        });
        const cor = new Gtk.MenuButton({child: this.amostra, tooltip_text: T('Cor'), direction: Gtk.ArrowType.LEFT, popover: this._paleta(), focus_on_click: false, can_focus: false});
        cor.update_property([Gtk.AccessibleProperty.LABEL], [T('Cor')]);
        this.botoes.cor = cor;
        this.barraV.append(cor);
        this.botoes.desfazer = botao('edit-undo-symbolic', T('Desfazer (Ctrl+Z)'));
        this.botoes.desfazer.connect('clicked', () => this._desfazer());
        this.barraV.append(this.botoes.desfazer);
        for (const [id, icone, dica] of ACOES) {
            const b = botao(icone, dica);
            b.connect('clicked', () => this._acao(id));
            this.botoes[id] = b;
            this.barraH.append(b);
        }
        this.camada.put(this.barraV, 0, 0);
        this.camada.put(this.barraH, 0, 0);
    }

    _paleta() {
        const grade = new Gtk.Grid({row_spacing: 6, column_spacing: 6}), pop = new Gtk.Popover({child: grade});
        PALETA.forEach((hex, i) => {
            const cor = new Gdk.RGBA(); cor.parse(hex);
            const circ = new Gtk.DrawingArea({content_width: 22, content_height: 22});
            circ.set_draw_func((_c, cr) => { cr.arc(11, 11, 10, 0, 2 * Math.PI); cr.setSourceRGBA(cor.red, cor.green, cor.blue, 1); cr.fill(); cr.$dispose(); });
            const b = new Gtk.Button({child: circ, css_classes: ['flat', 'circular'], tooltip_text: hex});
            b.connect('clicked', () => { pop.popdown(); this._mudarCor([cor.red, cor.green, cor.blue]); });
            grade.attach(b, i % 5, Math.floor(i / 5), 1, 1);
        });
        const outra = new Gtk.Button({label: T('Outra cor…'), css_classes: ['flat']});
        outra.connect('clicked', () => {
            pop.popdown();
            const [red, green, blue] = this.sessao.cor;
            new Gtk.ColorDialog({title: T('Escolha a cor'), with_alpha: false}).choose_rgba(this, new Gdk.RGBA({red, green, blue, alpha: 1}), null, (d, r) => {
                try { const c = d.choose_rgba_finish(r); this._mudarCor([c.red, c.green, c.blue]); } catch { /* cancelou */ }
            });
        });
        grade.attach(outra, 0, 2, 5, 1);
        return pop;
    }

    // ---------- pintura
    _pintar(cr) {
        const s = this.sessao, r = this.area;
        cr.save();
        cr.scale(1 / s.escala, 1 / s.escala);
        cr.setSourceSurface(s.imagem, -Math.round(this.origem.x * s.escala), -Math.round(this.origem.y * s.escala));
        cr.paint();
        cr.restore();
        cr.setSourceRGBA(0, 0, 0, 0.5);
        cr.setFillRule(1); // o miolo da seleção fica de fora do escurecido
        cr.rectangle(0, 0, this.L, this.A);
        if (r) cr.rectangle(r.x, r.y, r.l, r.a);
        cr.fill();
        if (!r) return;
        cr.save();
        cr.rectangle(r.x, r.y, r.l, r.a); cr.clip();
        for (const a of this.anot) D.desenhar(cr, a);
        if (this._novo) D.desenhar(cr, this._novo);
        cr.restore();
        cr.setLineWidth(1);
        cr.setSourceRGBA(0, 0, 0, 0.7);
        cr.rectangle(r.x - 0.5, r.y - 0.5, r.l + 1, r.a + 1); cr.stroke();
        cr.setSourceRGBA(1, 1, 1, 1); cr.setDash([4, 4], 0);
        cr.rectangle(r.x - 0.5, r.y - 0.5, r.l + 1, r.a + 1); cr.stroke();
        cr.setDash([], 0);
        for (const [x, y] of Object.values(G.alcas(r))) {
            cr.rectangle(Math.round(x) - 3.5, Math.round(y) - 3.5, 7, 7);
            cr.setSourceRGBA(...LARANJA, 1); cr.fillPreserve();
            cr.setSourceRGBA(1, 1, 1, 1); cr.stroke();
        }
        this._medida(cr, r);
    }

    _medida(cr, r) {
        const e = this.sessao.escala, t = PangoCairo.create_layout(cr);
        t.set_font_description(Pango.FontDescription.from_string('Ubuntu Sans, Sans 10'));
        t.set_text(`${Math.round(r.l * e)} × ${Math.round(r.a * e)}`, -1);
        const [l, a] = t.get_pixel_size();
        const x = Math.max(2, Math.min(r.x, this.L - l - 14)), y = r.y - a - 12 >= 0 ? r.y - a - 12 : r.y + 6;
        cr.setSourceRGBA(0, 0, 0, 0.75); cr.rectangle(x, y, l + 12, a + 6); cr.fill();
        cr.setSourceRGBA(1, 1, 1, 1); cr.moveTo(x + 6, y + 3); PangoCairo.show_layout(cr, t);
    }

    atualizar() {
        const pronta = G.valida(this.area) && !(this._gesto && this._gesto.tipo !== 'anotar');
        this.dica.visible = !this.area && !this._gesto && !this.sessao.telas.some(t => t.area);
        for (const b of [this.barraV, this.barraH]) b.visible = pronta;
        if (pronta) {
            const medir = b => { const [, n] = b.get_preferred_size(); return {l: n.width, a: n.height}; };
            const p = G.posicaoBarras(this.area, medir(this.barraV), medir(this.barraH), this.L, this.A);
            this.camada.move(this.barraV, p.v.x, p.v.y);
            this.camada.move(this.barraH, p.h.x, p.h.y);
        }
        for (const [id] of FERRAMENTAS) this.botoes[id].active = this.ferramenta === id;
        this.botoes.desfazer.sensitive = this.anot.length > 0;
        this.amostra.queue_draw();
        this.quadro.queue_draw();
    }

    // ---------- mouse
    _sobreBarra(x, y) {
        for (let w = this.camada.pick(x, y, Gtk.PickFlags.DEFAULT); w; w = w.get_parent()) {
            if (w === this.barraV || w === this.barraH || w === this._editor) return true;
        }
        return false;
    }

    _alvo(x, y) {
        if (!G.valida(this.area)) return 'nova';
        const alca = G.alcaEm(this.area, x, y, 7, !this.ferramenta);
        if (alca) return alca;
        if (!G.contem(this.area, x, y)) return 'nova';
        return this.ferramenta ? 'anotar' : 'mover';
    }

    _cursor(x, y) {
        const alvo = this._alvo(x, y);
        const nome = CURSORES[alvo] ?? {nova: 'crosshair', mover: 'move', anotar: this.ferramenta === 'texto' ? 'text' : 'crosshair'}[alvo];
        if (nome !== this._cursorAtual) this.quadro.set_cursor_from_name(this._cursorAtual = nome);
    }

    _comecar(x, y) {
        this._gesto = null;
        if (this._sobreBarra(x, y)) return;
        const editava = !!this._editor;
        this._fecharTexto(true);
        const alvo = this._alvo(x, y);
        if (alvo === 'anotar') {
            const {cor, espessura: esp} = this.sessao;
            if (this.ferramenta === 'texto') {
                if (!editava) this._abrirTexto(x, y); // o primeiro clique fora só conclui o texto aberto
                return;
            }
            const livre = this.ferramenta === 'lapis' || this.ferramenta === 'marcador';
            this._novo = {tipo: this.ferramenta, cor, esp, ...(livre ? {pts: [[x, y]]} : {x0: x, y0: y, x1: x, y1: y})};
            this._gesto = {tipo: 'anotar', x, y};
        } else {
            this._gesto = {tipo: alvo, x, y, antes: this.area};
            if (alvo === 'nova') this.sessao.focar(this);
        }
        this.atualizar();
    }

    _andar(dx, dy, estado) {
        const g = this._gesto;
        if (!g) return;
        const shift = estado & Gdk.ModifierType.SHIFT_MASK, x = g.x + dx, y = g.y + dy;
        if (g.tipo === 'anotar') {
            const n = this._novo;
            if (n.pts) {
                const [ux, uy] = n.pts[n.pts.length - 1];
                if (Math.hypot(x - ux, y - uy) >= 1.5) n.pts.push([x, y]);
            } else {
                const trava = n.tipo === 'retangulo' ? G.travarQuadrado : G.travarAngulo;
                [n.x1, n.y1] = shift ? trava(n.x0, n.y0, x, y) : [x, y];
            }
            this.quadro.queue_draw();
            return;
        }
        if (g.tipo === 'nova') {
            const [fx, fy] = shift ? G.travarQuadrado(g.x, g.y, x, y) : [x, y];
            this.area = G.limitar(G.normalizar(g.x, g.y, fx, fy), this.L, this.A);
        } else if (g.tipo === 'mover') {
            this.area = G.mover(g.antes, dx, dy, this.L, this.A);
        } else {
            this.area = G.redimensionar(g.antes, g.tipo, dx, dy, this.L, this.A);
        }
        this.atualizar();
    }

    _terminar(dx, dy, estado) {
        const g = this._gesto;
        if (!g) return;
        this._andar(dx, dy, estado);
        this._gesto = null;
        if (g.tipo === 'anotar') {
            const n = this._novo;
            this._novo = null;
            if (n.pts || Math.hypot(n.x1 - n.x0, n.y1 - n.y0) >= 2) this._acrescentar(n);
        } else if (!G.valida(this.area)) {
            this.area = g.antes; // clique sem arrastar não perde a seleção
        } else if (g.tipo === 'nova' && estado & Gdk.ModifierType.CONTROL_MASK) {
            this._acao('copiar');
            return;
        }
        this.atualizar();
    }

    _desistirGesto() {
        const g = this._gesto;
        if (!g) return;
        if (g.tipo === 'anotar') this._novo = null; else this.area = g.antes;
        this._gesto = null;
        this.atualizar();
    }

    // ---------- anotações
    _acrescentar(a) { this.anot.push(a); this.refazer = []; }

    _desfazer() {
        if (this._editor) { this._fecharTexto(false); return; }
        if (this.anot.length) this.refazer.push(this.anot.pop());
        this.atualizar();
    }

    _refazer() {
        if (this.refazer.length) this.anot.push(this.refazer.pop());
        this.atualizar();
    }

    _escolher(id) { this._fecharTexto(true); this.ferramenta = id; this.atualizar(); }

    _mudarCor(cor) {
        this.sessao.mudarEstilo({cor});
        this._estiloTexto();
        this.atualizar();
        this._editor?.grab_focus();
    }

    _mudarEspessura(d) {
        if (!this.ferramenta) return;
        this.sessao.mudarEstilo({espessura: Math.max(1, Math.min(20, this.sessao.espessura + d))});
        if (this._novo) this._novo.esp = this.sessao.espessura;
        this._estiloTexto();
        this._mostrarEspessura();
        this.quadro.queue_draw();
    }

    _mostrarEspessura() {
        const e = this.sessao.espessura;
        this.dica.label = this.ferramenta === 'texto' ? T('Tamanho do texto: %s', D.tamanhoTexto(e)) : T('Espessura: %s', e);
        this.dica.visible = true;
        if (this._relogio) GLib.source_remove(this._relogio);
        this._relogio = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 900, () => { this._relogio = 0; this.dica.visible = false; return GLib.SOURCE_REMOVE; });
    }

    _estiloTexto() {
        if (!this._editor) return;
        const [r, g, b] = this.sessao.cor.map(n => Math.round(n * 255));
        this._cssTexto.load_from_string(`textview.bs-texto { font-family: "Ubuntu Sans", Ubuntu, Sans; font-size: ${D.tamanhoTexto(this.sessao.espessura)}px; font-weight: 400; color: rgb(${r},${g},${b}); caret-color: rgb(${r},${g},${b}); }`);
    }

    _abrirTexto(x, y) {
        x = Math.round(x); y = Math.round(y - D.tamanhoTexto(this.sessao.espessura) * 0.6);
        this._cssTexto ??= new Gtk.CssProvider();
        this._editor = new Gtk.TextView({css_classes: ['bs-texto'], accepts_tab: false, wrap_mode: Gtk.WrapMode.NONE, width_request: 24});
        this._editor.update_property([Gtk.AccessibleProperty.LABEL], [T('Texto da anotação')]);
        this._editorEm = [x, y];
        Gtk.StyleContext.add_provider_for_display(this.get_display(), this._cssTexto, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION + 1);
        this._estiloTexto();
        this.camada.put(this._editor, x, y);
        this._editor.grab_focus();
    }

    _fecharTexto(guardar) {
        const e = this._editor;
        if (!e) return;
        this._editor = null;
        const b = e.get_buffer(), texto = b.get_text(b.get_start_iter(), b.get_end_iter(), false).trimEnd();
        this.set_focus(null);
        this.camada.remove(e);
        Gtk.StyleContext.remove_provider_for_display(this.get_display(), this._cssTexto);
        if (guardar && texto) {
            const [x, y] = this._editorEm;
            this._acrescentar({tipo: 'texto', x, y, texto, cor: this.sessao.cor, esp: this.sessao.espessura});
        }
        this.atualizar();
    }

    // ---------- teclado
    _tecla(tecla, estado) {
        const ctrl = estado & Gdk.ModifierType.CONTROL_MASK, shift = estado & Gdk.ModifierType.SHIFT_MASK;
        const k = Gdk.keyval_to_lower(tecla);
        if (this._editor) {
            if (k === Gdk.KEY_Escape) { this._fecharTexto(false); return true; }
            if (ctrl && (k === Gdk.KEY_Return || k === Gdk.KEY_KP_Enter)) { this._fecharTexto(true); return true; }
            // Dentro do texto, copiar e recortar valem para o trecho selecionado, se houver.
            const trecho = this._editor.get_buffer().get_has_selection();
            if (!ctrl || [Gdk.KEY_a, Gdk.KEY_z, Gdk.KEY_v, Gdk.KEY_y].includes(k) || (trecho && [Gdk.KEY_c, Gdk.KEY_x].includes(k))) return false;
        }
        if (k === Gdk.KEY_Escape) { this._acao('fechar'); return true; }
        if (ctrl) {
            const acao = {[Gdk.KEY_c]: 'copiar', [Gdk.KEY_s]: shift ? 'salvarComo' : 'salvar', [Gdk.KEY_p]: 'imprimir',
                [Gdk.KEY_d]: 'enviar', [Gdk.KEY_e]: 'editar', [Gdk.KEY_x]: 'fechar'}[k];
            if (acao) { this._acao(acao); return true; }
            if (k === Gdk.KEY_a) {
                if (this._gesto) return true;
                this.sessao.focar(this);
                this.area = {x: 0, y: 0, l: this.L, a: this.A}; this.atualizar(); return true;
            }
            if (k === Gdk.KEY_z) { shift ? this._refazer() : this._desfazer(); return true; }
            if (k === Gdk.KEY_y) { this._refazer(); return true; }
        }
        if ((k === Gdk.KEY_Return || k === Gdk.KEY_KP_Enter) && G.valida(this.area)) { this._acao('copiar'); return true; }
        const seta = {[Gdk.KEY_Left]: [-1, 0], [Gdk.KEY_Right]: [1, 0], [Gdk.KEY_Up]: [0, -1], [Gdk.KEY_Down]: [0, 1]}[k];
        if (seta && G.valida(this.area) && !this._gesto) {
            // Setas movem a área. Com Shift, mudam a borda direita ou de baixo. Com Ctrl, de 10 em 10.
            const [dx, dy] = seta.map(n => n * (ctrl ? 10 : 1));
            const nova = shift ? G.redimensionar(this.area, 'se', dx, dy, this.L, this.A) : G.mover(this.area, dx, dy, this.L, this.A);
            if (G.valida(nova)) this.area = nova;
            this.atualizar();
            return true;
        }
        return false;
    }

    _acao(id) {
        if (id !== 'fechar') {
            const dona = this.sessao.telas.find(t => G.valida(t.area));
            if (dona && dona !== this) { dona._acao(id); return; } // o foco pode estar em outro monitor
            if (!dona || this._gesto) return;
            this._fecharTexto(true);
        }
        this.sessao.fazer(id, this);
    }

    resultado() { return D.compor(this.sessao.imagem, this.origem, this.sessao.escala, this.area, this.anot); }

    soltar() {
        if (this._relogio) GLib.source_remove(this._relogio);
        this._relogio = 0;
        this._editor = null;
        this.destroy();
    }
});

// Junta as janelas de todos os monitores numa captura só.
export class Sessao {
    constructor(app, config, imagem, aoFazer, aoFim) {
        this.app = app; this.config = config; this.imagem = imagem;
        this._aoFazer = aoFazer; this._aoFim = aoFim;
        this.cor = config.dados.cor; this.espessura = config.dados.espessura;
        const lista = Gdk.Display.get_default().get_monitors(), mons = [];
        for (let i = 0; i < lista.get_n_items(); i++) mons.push(lista.get_item(i));
        const geo = mons.map(m => m.get_geometry());
        const x0 = Math.min(...geo.map(g => g.x)), y0 = Math.min(...geo.map(g => g.y));
        this.escala = imagem.getWidth() / (Math.max(...geo.map(g => g.x + g.width)) - x0);
        this.telas = [];
        this.telas = mons.map((m, i) => new Tela(this, m, {x: geo[i].x - x0, y: geo[i].y - y0}));
        const {area} = config.dados, dona = config.dados.manterArea && area && this.telas.find(t => t.monitor.get_connector() === area.monitor);
        if (dona) {
            const r = G.limitar(area, dona.L, dona.A);
            if (G.valida(r)) dona.area = r;
        }
        for (const t of this.telas) { t.fullscreen_on_monitor(t.monitor); t.atualizar(); t.present(); }
    }

    // Só existe uma área por vez: começar em um monitor limpa a do outro.
    focar(tela) {
        for (const t of this.telas) if (t !== tela && t.area) { t.area = null; t.anot = []; t.refazer = []; t.atualizar(); }
    }

    mudarEstilo(novo) { Object.assign(this, novo); }

    fazer(id, tela) {
        if (id === 'fechar') this.encerrar(); else this._aoFazer(id, tela, this);
    }

    encerrar() {
        if (!this.telas.length) return;
        const dona = this.telas.find(t => G.valida(t.area));
        this.config.mudar({cor: this.cor, espessura: this.espessura, ...(dona ? {area: {...dona.area, monitor: dona.monitor.get_connector()}} : {})});
        const telas = this.telas;
        this.telas = [];
        for (const t of telas) t.soltar();
        this.imagem = null;
        this._aoFim();
    }
}
