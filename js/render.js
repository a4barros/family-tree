// Renderizador SVG: desenha pessoas e conexões, com zoom (roda) e arraste.
const Render = {
    W: 170,
    H: 80,
    view: { x: 0, y: 0, w: 800, h: 600 },

    init(svg, onSelect) {
        Render.svg = svg;
        Render.onSelect = onSelect;

        svg.addEventListener('wheel', e => {
            e.preventDefault();
            const f = e.deltaY > 0 ? 1.1 : 1 / 1.1;
            const r = svg.getBoundingClientRect();
            const v = Render.view;
            const mx = v.x + (e.clientX - r.left) / r.width * v.w;
            const my = v.y + (e.clientY - r.top) / r.height * v.h;
            v.x = mx - (mx - v.x) * f;
            v.y = my - (my - v.y) * f;
            v.w *= f;
            v.h *= f;
            Render.applyView();
        }, { passive: false });

        let drag = null;
        svg.addEventListener('pointerdown', e => {
            if (e.target.closest('.node')) return;
            drag = { x: e.clientX, y: e.clientY };
            svg.setPointerCapture(e.pointerId);
        });
        svg.addEventListener('pointermove', e => {
            if (!drag) return;
            const r = svg.getBoundingClientRect();
            Render.view.x -= (e.clientX - drag.x) * Render.view.w / r.width;
            Render.view.y -= (e.clientY - drag.y) * Render.view.h / r.height;
            drag = { x: e.clientX, y: e.clientY };
            Render.applyView();
        });
        svg.addEventListener('pointerup', () => drag = null);
    },

    applyView() {
        const v = Render.view;
        Render.svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
    },

    fit() {
        const pts = Render.lastLayout || [];
        if (!pts.length) return;
        const r = Render.svg.getBoundingClientRect();
        const pad = 60;
        const minX = Math.min(...pts.map(p => p.x)) - Render.W / 2 - pad;
        const maxX = Math.max(...pts.map(p => p.x)) + Render.W / 2 + pad;
        const minY = Math.min(...pts.map(p => p.y)) - Render.H / 2 - pad - 10;
        const maxY = Math.max(...pts.map(p => p.y)) + Render.H / 2 + pad;
        const escala = Math.max((maxX - minX) / r.width, (maxY - minY) / r.height);
        const w = escala * r.width, h = escala * r.height;
        Render.view = { x: (minX + maxX) / 2 - w / 2, y: (minY + maxY) / 2 - h / 2, w, h };
        Render.applyView();
    },

    // SVG autônomo (estilos embutidos, enquadrado em toda a árvore) como texto
    exportSvg() {
        const pts = Render.lastLayout || [];
        if (!pts.length) return null;
        const pad = 40;
        const minX = Math.min(...pts.map(p => p.x)) - Render.W / 2 - pad;
        const maxX = Math.max(...pts.map(p => p.x)) + Render.W / 2 + pad;
        const minY = Math.min(...pts.map(p => p.y)) - Render.H / 2 - pad - 10;
        const maxY = Math.max(...pts.map(p => p.y)) + Render.H / 2 + pad;
        const w = maxX - minX, h = maxY - minY;

        const css = getComputedStyle(document.documentElement);
        const v = n => css.getPropertyValue(n).trim();
        const clone = Render.svg.cloneNode(true);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.setAttribute('viewBox', `${minX} ${minY} ${w} ${h}`);
        clone.setAttribute('width', w);
        clone.setAttribute('height', h);
        clone.removeAttribute('style');

        const ns = 'http://www.w3.org/2000/svg';
        const style = document.createElementNS(ns, 'style');
        style.textContent = `
            text { font: 15px system-ui, sans-serif; fill: ${v('--fg')}; text-anchor: middle; }
            .node rect { fill: ${v('--surface')}; stroke: ${v('--line')}; }
            .node.selected rect { stroke: ${v('--accent')}; stroke-width: 2; }
            .node .date { fill: ${v('--muted')}; font-size: 12px; }
            .node .kin { fill: ${v('--accent')}; font-size: 12px; }
            .edge { fill: none; stroke-width: 1.5; }
            .edge.pai { stroke: ${v('--pai')}; }
            .edge.mae { stroke: ${v('--mae')}; }`;
        const bg = document.createElementNS(ns, 'rect');
        for (const [k, val] of Object.entries({ x: minX, y: minY, width: w, height: h, fill: v('--bg') })) bg.setAttribute(k, val);
        clone.prepend(bg);
        clone.prepend(style);
        return new XMLSerializer().serializeToString(clone);
    },

    // "01/01/1990 · 36 anos" ou, com falecimento, "1930 – 1990 · 60 anos"
    info(p) {
        if (!p.nascimento) return '';
        const idade = Model.idade(p);
        const anos = idade === null ? '' : ` · ${idade} ${idade === 1 ? 'ano' : 'anos'}`;
        if (p.falecimento) return `${p.nascimento.slice(0, 4)} – ${p.falecimento.slice(0, 4)}${anos}`;
        return Model.formatarData(p.nascimento) + anos;
    },

    // Quebra o nome em até 2 linhas que caibam na largura (reticências se exceder)
    quebrar(nome, largura, maxLinhas = 2) {
        const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        Render.svg.appendChild(t);
        const cabe = s => (t.textContent = s, t.getComputedTextLength() <= largura);
        const linhas = [];
        let atual = '';
        for (const palavra of nome.split(/\s+/)) {
            const teste = atual ? atual + ' ' + palavra : palavra;
            if (!atual || cabe(teste)) atual = teste;
            else { linhas.push(atual); atual = palavra; }
        }
        linhas.push(atual);
        if (linhas.length > maxLinhas) {
            let ultima = linhas.slice(maxLinhas - 1).join(' ');
            while (ultima.length > 1 && !cabe(ultima + '…')) ultima = ultima.slice(0, -1);
            linhas.length = maxLinhas - 1;
            linhas.push(ultima + '…');
        }
        t.remove();
        return linhas;
    },

    draw(data, layout, selectedId, labels = {}) {
        Render.lastLayout = layout;
        const pos = Object.fromEntries(layout.map(p => [p.id, p]));
        const ns = 'http://www.w3.org/2000/svg';
        const el = (tag, attrs, text) => {
            const e = document.createElementNS(ns, tag);
            for (const k in attrs) e.setAttribute(k, attrs[k]);
            if (text !== undefined) e.textContent = text;
            return e;
        };

        Render.svg.replaceChildren();

        for (const r of data.relacionamentos) {
            const a = pos[r.origem], b = pos[r.destino];
            if (!a || !b) continue;
            const y1 = a.y + Render.H / 2, y2 = b.y - Render.H / 2, m = (y1 + y2) / 2;
            Render.svg.appendChild(el('path', { class: 'edge ' + r.tipo, d: `M${a.x} ${y1} V${m} H${b.x} V${y2}` }));
        }

        for (const p of data.pessoas) {
            const c = pos[p.id];
            const g = el('g', { class: 'node' + (p.id === selectedId ? ' selected' : '') });
            g.appendChild(el('rect', { x: c.x - Render.W / 2, y: c.y - Render.H / 2, width: Render.W, height: Render.H, rx: 6 }));
            const info = Render.info(p);
            const linhas = Render.quebrar(p.nome, Render.W - 16);
            const altura = linhas.length * 17 + (info ? 15 : 0);
            const topo = c.y - altura / 2;
            const nome = el('text', { x: c.x, y: topo + 13 });
            linhas.forEach((l, i) => nome.appendChild(el('tspan', { x: c.x, dy: i ? 17 : 0 }, l)));
            g.appendChild(nome);
            if (info) g.appendChild(el('text', { class: 'date', x: c.x, y: topo + linhas.length * 17 + 11 }, info));
            if (labels[p.id]) g.appendChild(el('text', { class: 'kin', x: c.x, y: c.y - Render.H / 2 - 6 }, labels[p.id]));
            g.addEventListener('click', e => Render.onSelect(p.id, e.detail));
            Render.svg.appendChild(g);
        }
    },
};
