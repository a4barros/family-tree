// Motor de layout: data -> [{ id, x, y }]
// Descendentes embaixo, ancestrais acima. A geração de uma pessoa é a
// distância até o descendente mais distante (sem filhos = geração 0, linha de baixo).
const Layout = {
    // Os gaps começam na geração mais antiga (topo) e aumentam a cada linha para baixo.
    GAP_X_MIN: 100,      // gap horizontal do topo (deve ser > largura do nó)
    GAP_X_MAX: 1000,
    GAP_X_FATOR: 2,
    GAP_Y_MIN: 120,      // gap vertical do topo
    GAP_Y_MAX: 120,
    GAP_Y_FATOR: 1,

    compute(data) {
        const filhos = Model.childrenMap(data);
        const gen = {};
        const geracao = id => gen[id] ??= Math.max(-1, ...(filhos[id] || []).map(geracao)) + 1;
        data.pessoas.forEach(p => geracao(p.id));

        const maxGen = Math.max(0, ...Object.values(gen));
        const x = {};
        const result = [];

        // y de cada geração, medido a partir do topo (mais antiga) com gaps crescentes
        const alturas = [];
        alturas[maxGen] = 0;
        for (let g = maxGen - 1; g >= 0; g--) {
            const gap = Math.min(Layout.GAP_Y_MAX, Layout.GAP_Y_MIN * Layout.GAP_Y_FATOR ** (maxGen - 1 - g));
            alturas[g] = alturas[g + 1] + gap;
        }

        for (let g = 0; g <= maxGen; g++) {
            const linha = data.pessoas.filter(p => gen[p.id] === g).map(p => p.id);
            const gapX = Math.min(Layout.GAP_X_MAX, Layout.GAP_X_MIN * Layout.GAP_X_FATOR ** (maxGen - g));

            // posição desejada: média dos filhos já posicionados
            let proximo = 0;
            const desejado = {};
            for (const id of linha) {
                const fs = (filhos[id] || []).filter(f => x[f] !== undefined);
                desejado[id] = fs.length ? fs.reduce((s, f) => s + x[f], 0) / fs.length : null;
            }
            linha.sort((a, b) => (desejado[a] ?? Infinity) - (desejado[b] ?? Infinity));

            // espalha da esquerda para a direita sem sobrepor
            const pos = [];
            for (const id of linha) {
                const d = desejado[id];
                proximo = Math.max(proximo, d ?? proximo);
                pos.push(proximo);
                proximo += gapX;
            }
            // recentraliza a linha em relação ao desejado
            const comDesejo = linha.filter(id => desejado[id] !== null);
            if (comDesejo.length) {
                const media = comDesejo.reduce((s, id) => s + desejado[id], 0) / comDesejo.length;
                const mediaPos = comDesejo.reduce((s, id) => s + pos[linha.indexOf(id)], 0) / comDesejo.length;
                pos.forEach((_, i) => pos[i] += media - mediaPos);
            }
            linha.forEach((id, i) => {
                x[id] = pos[i];
                result.push({ id, x: pos[i], y: alturas[g] });
            });
        }
        return result;
    },
};
