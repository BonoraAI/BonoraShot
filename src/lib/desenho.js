// Desenha as anotações. A mesma função serve para a tela e para a imagem final.
import Cairo from 'cairo';
import Pango from 'gi://Pango';
import PangoCairo from 'gi://PangoCairo';

export const FONTE = 'Ubuntu Sans, Ubuntu, Sans';
export const tamanhoTexto = esp => 10 + esp * 4;
export const larguraMarcador = esp => 8 + esp * 4;

function traco(cr, pts) {
    cr.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 1) cr.lineTo(pts[0][0] + 0.01, pts[0][1]);
    // Curva pelos pontos médios: tira as quinas do traço à mão livre.
    for (let i = 1; i < pts.length - 1; i++) {
        const [px, py] = pts[i], mx = (px + pts[i + 1][0]) / 2, my = (py + pts[i + 1][1]) / 2;
        const [ax, ay] = cr.getCurrentPoint();
        cr.curveTo(ax + 2 / 3 * (px - ax), ay + 2 / 3 * (py - ay), mx + 2 / 3 * (px - mx), my + 2 / 3 * (py - my), mx, my);
    }
    if (pts.length > 1) cr.lineTo(...pts[pts.length - 1]);
    cr.stroke();
}

export function desenhar(cr, a) {
    const [r, g, b] = a.cor;
    cr.save();
    cr.setSourceRGBA(r, g, b, 1);
    cr.setLineWidth(a.esp);
    cr.setLineCap(Cairo.LineCap.ROUND);
    cr.setLineJoin(Cairo.LineJoin.ROUND);
    switch (a.tipo) {
    case 'lapis':
        traco(cr, a.pts);
        break;
    case 'marcador':
        cr.setSourceRGBA(r, g, b, 0.4);
        cr.setLineWidth(larguraMarcador(a.esp));
        traco(cr, a.pts);
        break;
    case 'linha':
        cr.moveTo(a.x0, a.y0); cr.lineTo(a.x1, a.y1); cr.stroke();
        break;
    case 'seta': {
        const ang = Math.atan2(a.y1 - a.y0, a.x1 - a.x0), dist = Math.hypot(a.x1 - a.x0, a.y1 - a.y0);
        const ponta = Math.min(8 + a.esp * 3, Math.max(dist, 1)), ab = 0.45;
        cr.moveTo(a.x0, a.y0);
        cr.lineTo(a.x1 - ponta * 0.8 * Math.cos(ang), a.y1 - ponta * 0.8 * Math.sin(ang));
        cr.stroke();
        cr.setLineWidth(1);
        cr.moveTo(a.x1, a.y1);
        cr.lineTo(a.x1 - ponta * Math.cos(ang - ab), a.y1 - ponta * Math.sin(ang - ab));
        cr.lineTo(a.x1 - ponta * Math.cos(ang + ab), a.y1 - ponta * Math.sin(ang + ab));
        cr.closePath(); cr.fillPreserve(); cr.stroke();
        break;
    }
    case 'retangulo':
        cr.setLineJoin(Cairo.LineJoin.MITER);
        cr.rectangle(Math.min(a.x0, a.x1), Math.min(a.y0, a.y1), Math.abs(a.x1 - a.x0), Math.abs(a.y1 - a.y0));
        cr.stroke();
        break;
    case 'texto': {
        const layout = PangoCairo.create_layout(cr), f = Pango.FontDescription.from_string(FONTE);
        f.set_absolute_size(tamanhoTexto(a.esp) * Pango.SCALE);
        layout.set_font_description(f);
        layout.set_text(a.texto, -1);
        cr.moveTo(a.x, a.y);
        PangoCairo.show_layout(cr, layout);
        break;
    }
    }
    cr.restore();
}

// Recorta a área da captura, com as anotações, em pixels reais.
export function compor(imagem, origem, escala, area, anotacoes) {
    const l = Math.max(1, Math.round(area.l * escala)), al = Math.max(1, Math.round(area.a * escala));
    const s = new Cairo.ImageSurface(Cairo.Format.RGB24, l, al), cr = new Cairo.Context(s);
    const px = Math.round((origem.x + area.x) * escala), py = Math.round((origem.y + area.y) * escala);
    cr.setSourceSurface(imagem, -px, -py);
    cr.paint();
    cr.scale(escala, escala);
    cr.translate(-area.x, -area.y);
    for (const a of anotacoes) desenhar(cr, a);
    cr.$dispose();
    s.flush();
    return s;
}
