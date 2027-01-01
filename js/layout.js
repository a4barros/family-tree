// Motor de layout: data -> [{ id, x, y }]
// Descendentes embaixo, ancestrais acima. A geração de uma pessoa é a
// distância até o descendente mais distante (sem filhos = geração 0, linha de baixo).
const Layout = {
    GAP_X: 290,
    GAP_Y: 150,

    compute(data) {
        const filhos = Model.childrenMap(data);
        const gen = {};
        const geracao = id => gen[id] ??= Math.max(-1, ...(filhos[id] || []).map(geracao)) + 1;
        data.pessoas.forEach(p => geracao(p.id));

        const maxGen = Math.max(0, ...Object.values(gen));
        const x = {};
        const result = [];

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
                result.push({ id, x: pos[i], y: (maxGen - g) * Layout.GAP_Y });
            });
        }
        return result;
    },
};
