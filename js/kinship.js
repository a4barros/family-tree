// Parentescos inferidos em relação a uma pessoa: { id: "Tio" }.
// O gênero só é conhecido para quem é pai/mãe de alguém (pelo tipo do relacionamento).
const Kinship = {
    compute(data, selId) {
        const pais = {}, filhos = {}, genero = {};
        for (const r of data.relacionamentos) {
            (pais[r.destino] ||= []).push(r.origem);
            (filhos[r.origem] ||= []).push(r.destino);
            genero[r.origem] = r.tipo === 'pai' ? 'm' : 'f';
        }
        const P = id => pais[id] || [];
        const F = id => filhos[id] || [];
        const flat = (ids, fn) => [...new Set(ids.flatMap(fn))];

        // [masculino, feminino, desconhecido]
        const rotulo = (id, [m, f, n]) => genero[id] === 'm' ? m : genero[id] === 'f' ? f : n;

        const labels = {};
        const add = (ids, nomes) => ids.forEach(id => {
            if (id !== selId && !labels[id]) labels[id] = rotulo(id, nomes);
        });

        const meusPais = P(selId);
        const irmaos = flat(meusPais, F).filter(id => id !== selId);
        const completos = irmaos.filter(id => {
            const a = new Set(P(id)), b = new Set(meusPais);
            return a.size === b.size && [...a].every(x => b.has(x));
        });
        const meios = irmaos.filter(id => !completos.includes(id));
        const tios = flat(meusPais, p => flat(P(p), F).filter(id => id !== p));
        const primos = flat(tios, F);

        add(meusPais, ['Pai', 'Mãe', 'Pai/Mãe']);
        add(F(selId), ['Filho', 'Filha', 'Filho(a)']);
        add(flat(meusPais, P), ['Avô', 'Avó', 'Avô/Avó']);
        add(flat(F(selId), F), ['Neto', 'Neta', 'Neto(a)']);
        add(completos, ['Irmão', 'Irmã', 'Irmão(ã)']);
        add(meios, ['Meio-irmão', 'Meia-irmã', 'Meio-irmão(ã)']);
        add(tios, ['Tio', 'Tia', 'Tio(a)']);
        add(flat(irmaos, F), ['Sobrinho', 'Sobrinha', 'Sobrinho(a)']);
        add(primos, ['Primo', 'Prima', 'Primo(a)']);
        return labels;
    },
};
