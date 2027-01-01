// Modelo de dados: { pessoas: [{id, nome, nascimento?, falecimento?}], relacionamentos: [{origem, destino, tipo}] }
// origem é sempre o pai/mãe e destino é sempre o filho(a).
const Model = {
    empty() {
        return { pessoas: [], relacionamentos: [] };
    },

    // Lança Error com mensagem legível se os dados forem inválidos.
    validate(data) {
        if (!data || !Array.isArray(data.pessoas) || !Array.isArray(data.relacionamentos)) {
            throw new Error('Formato inválido: esperado "pessoas" e "relacionamentos".');
        }
        const ids = new Set();
        for (const p of data.pessoas) {
            if (!p.id || typeof p.nome !== 'string') throw new Error('Toda pessoa precisa de "id" e "nome".');
            if (ids.has(p.id)) throw new Error(`Id duplicado: ${p.id}`);
            ids.add(p.id);
        }
        const tem = new Set();
        for (const r of data.relacionamentos) {
            if (!ids.has(r.origem) || !ids.has(r.destino)) throw new Error(`Relacionamento com pessoa inexistente: ${r.origem} -> ${r.destino}`);
            if (r.tipo !== 'pai' && r.tipo !== 'mae') throw new Error(`Tipo inválido: ${r.tipo} (use "pai" ou "mae")`);
            if (r.origem === r.destino) throw new Error('Uma pessoa não pode ser pai/mãe de si mesma.');
            const k = r.destino + ':' + r.tipo;
            if (tem.has(k)) throw new Error(`${r.destino} já tem ${r.tipo}.`);
            tem.add(k);
        }
        Model.checkCycles(data);
    },

    checkCycles(data) {
        const filhos = Model.childrenMap(data);
        const estado = {};
        const visit = id => {
            if (estado[id] === 1) throw new Error('Ciclo detectado nos relacionamentos.');
            if (estado[id] === 2) return;
            estado[id] = 1;
            (filhos[id] || []).forEach(visit);
            estado[id] = 2;
        };
        data.pessoas.forEach(p => visit(p.id));
    },

    // id do pai/mãe -> [ids dos filhos]
    childrenMap(data) {
        const m = {};
        for (const r of data.relacionamentos) (m[r.origem] ||= []).push(r.destino);
        return m;
    },

    // "1990-01-31" -> "31/01/1990" (o JSON continua em ISO)
    formatarData(iso) {
        if (!iso) return '';
        const [a, m, d] = iso.split('-');
        return `${d}/${m}/${a}`;
    },

    // "31/01/1990" -> "1990-01-31"; vazio -> ''; lança Error se inválida
    lerData(br) {
        br = br.trim();
        if (!br) return '';
        const m = br.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        const iso = m && `${m[3]}-${m[2]}-${m[1]}`;
        const d = m && new Date(iso + 'T00:00:00');
        if (!m || isNaN(d) || d.getDate() !== +m[1]) throw new Error(`Data inválida: ${br} (use DD/MM/AAAA)`);
        return iso;
    },

    // Idade em anos: até o falecimento (se houver) ou até hoje. null sem nascimento.
    idade(p) {
        if (!p.nascimento) return null;
        const n = new Date(p.nascimento + 'T00:00:00');
        const fim = p.falecimento ? new Date(p.falecimento + 'T00:00:00') : new Date();
        if (isNaN(n) || isNaN(fim)) return null;
        let anos = fim.getFullYear() - n.getFullYear();
        if (fim.getMonth() < n.getMonth() || (fim.getMonth() === n.getMonth() && fim.getDate() < n.getDate())) anos--;
        return anos;
    },

    newId(data) {
        let n = data.pessoas.length + 1;
        while (data.pessoas.some(p => p.id === 'p' + n)) n++;
        return 'p' + n;
    },

    removePessoa(data, id) {
        data.pessoas = data.pessoas.filter(p => p.id !== id);
        data.relacionamentos = data.relacionamentos.filter(r => r.origem !== id && r.destino !== id);
    },
};
