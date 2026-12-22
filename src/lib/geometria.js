// Contas da área selecionada. Sem dependência de tela, para poder testar sozinho.
export const TAM_MIN = 3;

export function normalizar(x0, y0, x1, y1) {
    const x = Math.round(Math.min(x0, x1)), y = Math.round(Math.min(y0, y1));
    return {x, y, l: Math.round(Math.max(x0, x1)) - x, a: Math.round(Math.max(y0, y1)) - y};
}

export function limitar(r, L, A) {
    const x = Math.max(0, Math.min(r.x, L)), y = Math.max(0, Math.min(r.y, A));
    return {x, y, l: Math.max(0, Math.min(r.x + r.l, L) - x), a: Math.max(0, Math.min(r.y + r.a, A) - y)};
}

export const valida = r => !!r && r.l >= TAM_MIN && r.a >= TAM_MIN;
export const contem = (r, x, y) => x >= r.x && x < r.x + r.l && y >= r.y && y < r.y + r.a;

export function alcas(r) {
    const mx = r.x + r.l / 2, my = r.y + r.a / 2, d = r.x + r.l, b = r.y + r.a;
    return {nw: [r.x, r.y], n: [mx, r.y], ne: [d, r.y], e: [d, my], se: [d, b], s: [mx, b], sw: [r.x, b], w: [r.x, my]};
}

// Qual alça está sob o ponto. Com bordas=true, a borda inteira serve de alça.
export function alcaEm(r, x, y, tol = 7, bordas = true) {
    for (const nome of ['nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w']) {
        const [ax, ay] = alcas(r)[nome];
        if (Math.abs(x - ax) <= tol && Math.abs(y - ay) <= tol) return nome;
    }
    if (!bordas) return null;
    const t = tol - 2, naV = y >= r.y && y <= r.y + r.a, naH = x >= r.x && x <= r.x + r.l;
    if (naH && Math.abs(y - r.y) <= t) return 'n';
    if (naH && Math.abs(y - r.y - r.a) <= t) return 's';
    if (naV && Math.abs(x - r.x) <= t) return 'w';
    if (naV && Math.abs(x - r.x - r.l) <= t) return 'e';
    return null;
}

export function redimensionar(r, alca, dx, dy, L, A) {
    let x0 = r.x, y0 = r.y, x1 = r.x + r.l, y1 = r.y + r.a;
    if (alca.includes('w')) x0 += dx;
    if (alca.includes('e')) x1 += dx;
    if (alca.includes('n')) y0 += dy;
    if (alca.includes('s')) y1 += dy;
    return limitar(normalizar(x0, y0, x1, y1), L, A);
}

export function mover(r, dx, dy, L, A) {
    return {
        ...r,
        x: Math.round(Math.max(0, Math.min(r.x + dx, L - r.l))),
        y: Math.round(Math.max(0, Math.min(r.y + dy, A - r.a))),
    };
}

// Shift: linha presa em ângulos de 45 graus e retângulo com lados iguais.
export function travarAngulo(x0, y0, x1, y1) {
    const dist = Math.hypot(x1 - x0, y1 - y0), passo = Math.PI / 4;
    const ang = Math.round(Math.atan2(y1 - y0, x1 - x0) / passo) * passo;
    return [x0 + dist * Math.cos(ang), y0 + dist * Math.sin(ang)];
}

export function travarQuadrado(x0, y0, x1, y1) {
    const t = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    return [x0 + (x1 < x0 ? -t : t), y0 + (y1 < y0 ? -t : t)];
}

// Barra de ferramentas à direita da área e barra de ações embaixo, sempre dentro da tela e sem se cobrirem.
export function posicaoBarras(r, v, h, L, A, folga = 8) {
    const prender = (n, max) => Math.round(Math.max(0, Math.min(n, max)));
    let vx = r.x + r.l + folga;
    if (vx + v.l > L) vx = r.x - folga - v.l;
    if (vx < 0) vx = r.x + r.l - folga - v.l;
    let hy = r.y + r.a + folga;
    if (hy + h.a > A) hy = r.y - folga - h.a;
    if (hy < 0) hy = r.y + r.a - folga - h.a;
    const V = {x: prender(vx, L - v.l), y: prender(r.y + r.a - v.a, A - v.a)};
    const H = {x: prender(r.x + r.l - h.l, L - h.l), y: prender(hy, A - h.a)};
    const batem = V.x < H.x + h.l + folga && H.x < V.x + v.l + folga && V.y < H.y + h.a + folga && H.y < V.y + v.a + folga;
    if (batem) {
        if (H.y - folga - v.a >= 0) V.y = H.y - folga - v.a;
        else if (V.x - folga - h.l >= 0) H.x = V.x - folga - h.l;
        else H.x = prender(V.x + v.l + folga, L - h.l);
    }
    return {v: V, h: H};
}
