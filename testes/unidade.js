// Testes rápidos do BonoraShot, sem abrir janela. Uso: gjs -m testes/unidade.js
import Cairo from 'cairo';
import GLib from 'gi://GLib';
import GdkPixbuf from 'gi://GdkPixbuf';
import {exit} from 'system';
import * as G from '../src/lib/geometria.js';
import * as D from '../src/lib/desenho.js';
import * as A from '../src/lib/acoes.js';
import {INGLES, T} from '../src/lib/idioma.js';
let ruins = 0, total = 0;
const ok = (nome, c, extra = '') => { total++; if (!c) { ruins++; print(`FALHOU ${nome} ${extra}`); } };
const igual = (nome, a, b) => ok(nome, JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} != ${JSON.stringify(b)}`);
const r = {x: 100, y: 100, l: 200, a: 100};
igual('arrasto ao contrario', G.normalizar(50, 60, 10, 20), {x: 10, y: 20, l: 40, a: 40});
igual('limite da tela', G.limitar({x: -10, y: 5, l: 50, a: 500}, 100, 100), {x: 0, y: 5, l: 40, a: 95});
ok('area minima', !G.valida({x: 0, y: 0, l: 2, a: 50}) && !G.valida(null) && G.valida(r));
for (const [n, [x, y]] of Object.entries(G.alcas(r))) igual(`alca ${n}`, G.alcaEm(r, x, y), n);
igual('borda', G.alcaEm(r, 150, 101), 'n');
igual('borda desligada', G.alcaEm(r, 150, 101, 7, false), null);
igual('miolo', G.alcaEm(r, 250, 130), null);
igual('redimensionar', G.redimensionar(r, 'se', 10, -20, 1000, 1000), {x: 100, y: 100, l: 210, a: 80});
igual('redimensionar cruzando', G.redimensionar(r, 'w', 250, 0, 1000, 1000), {x: 300, y: 100, l: 50, a: 100});
igual('mover preso na tela', G.mover(r, 5000, -5000, 1000, 1000), {x: 800, y: 0, l: 200, a: 100});
igual('angulo', G.travarAngulo(0, 0, 100, 4).map(Math.round), [100, 0]);
igual('quadrado', G.travarQuadrado(10, 10, 0, 40), [-20, 40]);
// Barras: em qualquer área, ficam dentro da tela e não se cobrem.
const v = {l: 40, a: 280}, h = {l: 180, a: 40}, L = 1920, H = 1080;
for (let i = 0; i < 20000; i++) {
    const q = G.limitar(G.normalizar(...[L, H, L, H].map(n => Math.random() < 0.15 ? (Math.random() < 0.5 ? 0 : n) : Math.random() * n)), L, H);
    if (!G.valida(q)) continue;
    const p = G.posicaoBarras(q, v, h, L, H);
    const dentro = p.v.x >= 0 && p.v.y >= 0 && p.v.x + v.l <= L && p.v.y + v.a <= H && p.h.x >= 0 && p.h.y >= 0 && p.h.x + h.l <= L && p.h.y + h.a <= H;
    const batem = p.v.x < p.h.x + h.l && p.h.x < p.v.x + v.l && p.v.y < p.h.y + h.a && p.h.y < p.v.y + v.a;
    if (!dentro || batem) { ok('barras', false, JSON.stringify({q, p, dentro, batem})); break; }
}
// Imagem final: recorte, escala e cor nos pontos certos, em cada formato.
const tela = new Cairo.ImageSurface(Cairo.Format.RGB24, 400, 200), cr = new Cairo.Context(tela);
cr.setSourceRGB?.(1, 1, 1); cr.setSourceRGBA(1, 1, 1, 1); cr.paint();
cr.setSourceRGBA(0, 0, 1, 1); cr.rectangle(100, 40, 20, 20); cr.fill(); cr.$dispose();
const vermelho = [1, 0, 0], area = {x: 50, y: 20, l: 100, a: 60};
const anot = [
    {tipo: 'linha', cor: vermelho, esp: 4, x0: 60, y0: 60, x1: 100, y1: 60}, {tipo: 'seta', cor: vermelho, esp: 3, x0: 110, y0: 25, x1: 140, y1: 25},
    {tipo: 'retangulo', cor: vermelho, esp: 2, x0: 110, y0: 50, x1: 140, y1: 70}, {tipo: 'lapis', cor: vermelho, esp: 3, pts: [[60, 70], [70, 74], [80, 70]]},
    {tipo: 'marcador', cor: [1, 1, 0], esp: 3, pts: [[60, 45], [90, 45]]}, {tipo: 'texto', cor: [0, 0, 0], esp: 1, x: 75, y: 22, texto: 'Ação'},
];
const img = D.compor(tela, {x: 0, y: 0}, 2, area, anot);
igual('tamanho em pixels reais', [img.getWidth(), img.getHeight()], [200, 120]);
const dir = GLib.dir_make_tmp('bs-teste-XXXXXX');
for (const ext of ['png', 'jpg', 'bmp']) {
    const c = `${dir}/t.${ext}`;
    A.salvar(img, c, 95);
    const [inf] = GdkPixbuf.Pixbuf.get_file_info(c), p = GdkPixbuf.Pixbuf.new_from_file(c), n = p.get_n_channels(), b = p.get_pixels(), st = p.get_rowstride();
    const cor = (x, y) => [0, 1, 2].map(i => b[y * st + x * n + i]);
    const perto = (a, e) => a.every((k, i) => Math.abs(k - e[i]) < 60);
    igual(`${ext} formato`, inf.get_name(), {png: 'png', jpg: 'jpeg', bmp: 'bmp'}[ext]);
    ok(`${ext} recorte azul`, perto(cor(10, 10), [0, 0, 255]), cor(10, 10));
    ok(`${ext} linha`, perto(cor(60, 80), [255, 0, 0]), cor(60, 80));
    ok(`${ext} fundo`, perto(cor(195, 115), [255, 255, 255]), cor(195, 115));
    GLib.unlink(c);
}
let deu = false; try { A.salvar(img, `${dir}/nao-existe/a.png`); } catch { deu = true; } ok('pasta inexistente avisa', deu);
GLib.file_set_contents(`${dir}/${A.nomeNovo(dir, 'png', GLib.DateTime.new_local(2026, 1, 2, 3, 4, 5))}`, 'x');
igual('nome repetido', A.nomeNovo(dir, 'png', GLib.DateTime.new_local(2026, 1, 2, 3, 4, 5)), `${T('Captura de tela de %s', '2026-01-02 03-04-05')} (1).png`);
GLib.unlink(`${dir}/${T('Captura de tela de %s', '2026-01-02 03-04-05')}.png`); GLib.rmdir(dir);
igual('extensao', ['a.JPEG', 'b.png', 'c.txt', 'd'].map(A.formatoDe), ['jpg', 'png', null, null]);
// Todo texto da tela tem versão em inglês, e nenhum sobra na lista.
const raiz = GLib.path_get_dirname(GLib.path_get_dirname(GLib.filename_from_uri(import.meta.url)[0])), usados = new Set();
for (const f of ['bonorashot', 'lib/tela', 'lib/acoes', 'lib/captura', 'lib/config', 'lib/gnome'])
    for (const m of new TextDecoder().decode(GLib.file_get_contents(`${raiz}/src/${f}.js`)[1]).matchAll(/\bT\('([^']+)'/g)) usados.add(m[1]);
igual('textos sem ingles', [...usados].filter(t => !INGLES[t]), []);
igual('textos sem uso', Object.keys(INGLES).filter(t => !usados.has(t)), []);
igual('partes trocaveis', Object.entries(INGLES).filter(([a, b]) => a.includes('%s') !== b.includes('%s')), []);
igual('idioma', T('Copiar (Ctrl+C)'), GLib.getenv('LANGUAGE')?.startsWith('pt') ? 'Copiar (Ctrl+C)' : 'Copy (Ctrl+C)');
print(`${total - ruins} de ${total} conferencias certas`);
exit(ruins ? 1 : 0);
