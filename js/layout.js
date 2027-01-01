// Motor de layout: data -> [{ id, x, y }]
// Descendentes embaixo, ancestrais acima. A geração de uma pessoa é a
// distância até o descendente mais distante (sem filhos = geração 0, linha de baixo).
const Layout = {
    GAP_X: 290,
    GAP_Y: 200,          // distância entre a linha de baixo e a de cima
    GAP_Y_FATOR: 0.85,   // cada linha para cima reduz o gap por este fator
    GAP_Y_MIN: 100,

    compute(data) {
        const filhos = Model.childrenMap(data);
        const gen = {};
        const geracao = id => gen[id] ??= Math.max(-1, ...(filhos[id] || []).map(geracao)) + 1;
        data.pessoas.forEach(p => geracao(p.id));

        const maxGen = Math.max(0, ...Object.values(gen));
        const x = {};
        const result = [];

        // y de cada geração: gaps maiores perto da linha de baixo, menores para cima
        const alturas = [0];
        for (let g = 1; g <= maxGen; g++) {
            const gap = Math.max(Layout.GAP_Y_MIN, Layout.GAP_Y * Layout.GAP_Y_FATOR ** (g - 1));
            alturas[g] = alturas[g - 1] + gap;
        }

        for (let g = 0; g <= maxGen; g++) {
            const linha = data.pessoas.filter(p => gen[p.id] === g).map(p => p.id);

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
                proximo += Layout.GAP_X;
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
                result.push({ id, x: pos[i], y: alturas[maxGen] - alturas[g] });
            });
        }
        return result;
    },
};
