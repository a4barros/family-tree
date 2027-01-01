// Editor: formulários, JSON, upload/download e tema.
const $ = id => document.getElementById(id);

let data = {
    pessoas: [
        { id: 'p1', nome: 'Carlos', nascimento: '1990-01-01' },
        { id: 'p2', nome: 'João' },
        { id: 'p3', nome: 'Fernanda' },
        { id: 'p4', nome: 'José' },
    ],
    relacionamentos: [
        { origem: 'p2', destino: 'p1', tipo: 'pai' },
        { origem: 'p3', destino: 'p1', tipo: 'mae' },
        { origem: 'p4', destino: 'p2', tipo: 'pai' },
    ],
};
let selected = 'p1';

const nome = id => data.pessoas.find(p => p.id === id)?.nome ?? id;

function setStatus(msg, error) {
    $('status').textContent = msg;
    $('status').className = error ? 'error' : '';
}

function options(select, keep) {
    select.replaceChildren(...data.pessoas.map(p => new Option(p.nome, p.id)));
    if (data.pessoas.some(p => p.id === keep)) select.value = keep;
}

// Atualiza todas as visões a partir de `data`. `fromJson` evita reescrever o textarea enquanto se digita.
function refresh({ fromJson = false, fit = false } = {}) {
    if (!data.pessoas.some(p => p.id === selected)) selected = data.pessoas[0]?.id ?? null;

    options($('selPessoa'), selected);
    options($('relOrigem'), $('relOrigem').value);
    options($('relDestino'), $('relDestino').value);
    options($('novaRelPessoa'), $('novaRelPessoa').value);

    $('listRel').replaceChildren(...data.relacionamentos.map((r, i) => {
        const li = document.createElement('li');
        const span = document.createElement('span');
        span.textContent = `${nome(r.origem)} é ${r.tipo === 'pai' ? 'pai' : 'mãe'} de ${nome(r.destino)}`;
        const b = document.createElement('button');
        b.textContent = '×';
        b.onclick = () => confirmar(`Remover o relacionamento "${span.textContent}"?`, () => {
            data.relacionamentos.splice(i, 1);
            refresh();
        });
        li.append(span, b);
        return li;
    }));

    if (!fromJson) $('json').value = JSON.stringify(data, null, 2);
    Render.draw(data, Layout.compute(data), selected, selected ? Kinship.compute(data, selected) : {});
    if (fit) Render.fit();
}

// Aplica uma alteração e desfaz se o resultado for inválido.
function change(fn) {
    const backup = JSON.stringify(data);
    try {
        fn();
        Model.validate(data);
        setStatus('');
    } catch (e) {
        data = JSON.parse(backup);
        setStatus(e.message, true);
    }
    refresh();
}

function load(text, fit) {
    try {
        const novo = JSON.parse(text);
        Model.validate(novo);
        data = novo;
        setStatus('');
        return true;
    } catch (e) {
        setStatus(e.message, true);
        return false;
    }
}

// `cliques` vem de event.detail: 2 indica duplo clique. Como o clique redesenha os nós, não uso o evento dblclick.
Render.init($('svg'), (id, cliques) => {
    selected = id;
    refresh();
    if (cliques === 2) $('btnEditar').click();
});

$('selPessoa').onchange = e => { selected = e.target.value; refresh(); };

document.querySelectorAll('dialog .cancel').forEach(b => b.onclick = () => b.closest('dialog').close());

// O mesmo modal serve para criar e editar; `editando` indica qual dos dois.
let editando = false;

function abrirPessoa(p) {
    editando = !!p;
    $('tituloPessoa').textContent = p ? 'Editar pessoa' : 'Nova pessoa';
    $('novoNome').value = p?.nome ?? '';
    $('novoNasc').value = Model.formatarData(p?.nascimento);
    $('novoFalec').value = Model.formatarData(p?.falecimento);
    $('blocoRel').hidden = editando || !data.pessoas.length;
    $('novaRelTipo').value = '';
    $('novaRelPessoa').hidden = true;
    if (selected) $('novaRelPessoa').value = selected;
    $('dlgPessoa').showModal();
    $('novoNome').focus();
}

$('novaRelTipo').onchange = e => { $('novaRelPessoa').hidden = !e.target.value; };

$('btnNova').onclick = () => abrirPessoa(null);

$('btnEditar').onclick = () => {
    const p = data.pessoas.find(p => p.id === selected);
    if (p) abrirPessoa(p);
};

$('formPessoa').onsubmit = e => {
    e.preventDefault();
    $('dlgPessoa').close();
    change(() => {
        let p;
        if (editando) {
            p = data.pessoas.find(p => p.id === selected);
        } else {
            selected = Model.newId(data);
            p = { id: selected };
            data.pessoas.push(p);
        }
        p.nome = $('novoNome').value.trim();
        const nasc = Model.lerData($('novoNasc').value);
        const falec = Model.lerData($('novoFalec').value);
        if (nasc) p.nascimento = nasc;
        else delete p.nascimento;
        if (falec) p.falecimento = falec;
        else delete p.falecimento;

        const rel = $('novaRelTipo').value;
        if (!editando && rel) {
            const outro = $('novaRelPessoa').value;
            const novoEhPai = rel === 'paiDe' || rel === 'maeDe';
            data.relacionamentos.push({
                origem: novoEhPai ? p.id : outro,
                destino: novoEhPai ? outro : p.id,
                tipo: rel === 'paiDe' || rel === 'temPai' ? 'pai' : 'mae',
            });
        }
    });
};

let aoConfirmar = null;

function confirmar(msg, fn) {
    $('msgConfirm').textContent = msg;
    aoConfirmar = fn;
    $('dlgConfirm').showModal();
}

$('formConfirm').onsubmit = e => {
    e.preventDefault();
    $('dlgConfirm').close();
    aoConfirmar?.();
};

$('btnRemover').onclick = () => {
    if (!selected) return;
    confirmar(`Remover ${nome(selected)} e todos os seus relacionamentos?`, () => {
        const id = selected;
        change(() => Model.removePessoa(data, id));
    });
};

$('btnRel').onclick = () => {
    if (data.pessoas.length < 2) return setStatus('Cadastre ao menos duas pessoas.', true);
    $('relOrigem').value = selected;
    $('dlgRel').showModal();
};

$('formRel').onsubmit = e => {
    e.preventDefault();
    $('dlgRel').close();
    change(() => {
        data.relacionamentos.push({ origem: $('relOrigem').value, destino: $('relDestino').value, tipo: $('relTipo').value });
    });
};

$('json').oninput = e => { if (load(e.target.value)) refresh({ fromJson: true }); };

$('btnFit').onclick = () => Render.fit();

$('btnDownload').onclick = () => {
    $('nomeArquivo').value ||= 'arvore.json';
    $('dlgBaixar').showModal();
    $('nomeArquivo').select();
};

$('formBaixar').onsubmit = e => {
    e.preventDefault();
    $('dlgBaixar').close();
    let nomeArq = $('nomeArquivo').value.trim().replace(/[\\/]/g, '_');
    if (!nomeArq.toLowerCase().endsWith('.json')) nomeArq += '.json';
    $('nomeArquivo').value = nomeArq;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = nomeArq;
    a.click();
    URL.revokeObjectURL(a.href);
};

$('btnExportSvg').onclick = () => {
    const svg = Render.exportSvg();
    if (!svg) return setStatus('Nada para exportar', true);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    a.download = 'arvore.svg';
    a.click();
    URL.revokeObjectURL(a.href);
};

$('btnUpload').onclick = () => $('fileInput').click();
$('fileInput').onchange = async e => {
    const file = e.target.files[0];
    if (file && load(await file.text())) refresh({ fit: true });
    e.target.value = '';
};

$('btnJson').onclick = () => {
    $('json').hidden = !$('json').hidden;
    $('btnJson').textContent = $('json').hidden ? 'v' : '^';
};

$('divisor').onpointerdown = e => {
    const divisor = e.currentTarget;
    const panel = document.querySelector('.panel');
    divisor.setPointerCapture(e.pointerId);
    divisor.onpointermove = ev => {
        const largura = ev.clientX - panel.getBoundingClientRect().left;
        panel.style.width = Math.min(Math.max(largura, 240), window.innerWidth * 0.7) + 'px';
    };
    divisor.onpointerup = () => { divisor.onpointermove = divisor.onpointerup = null; };
};

function setTheme(t) {
    document.documentElement.dataset.theme = t;
    localStorage.setItem('theme', t);
}
$('btnTheme').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
setTheme(localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

refresh({ fit: true });
