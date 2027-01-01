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

Render.init($('svg'), id => { selected = id; refresh(); });

$('selPessoa').onchange = e => { selected = e.target.value; refresh(); };

document.querySelectorAll('dialog .cancel').forEach(b => b.onclick = () => b.closest('dialog').close());

// O mesmo modal serve para criar e editar; `editando` indica qual dos dois.
let editando = false;

function abrirPessoa(p) {
    editando = !!p;
    $('tituloPessoa').textContent = p ? 'Editar pessoa' : 'Nova pessoa';
    $('novoNome').value = p?.nome ?? '';
    $('novoNasc').value = p?.nascimento ?? '';
    $('novoFalec').value = p?.falecimento ?? '';
    $('dlgPessoa').showModal();
    $('novoNome').focus();
}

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
        if ($('novoNasc').value) p.nascimento = $('novoNasc').value;
        else delete p.nascimento;
        if ($('novoFalec').value) p.falecimento = $('novoFalec').value;
        else delete p.falecimento;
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
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = 'arvore.json';
    a.click();
    URL.revokeObjectURL(a.href);
};

$('btnUpload').onclick = () => $('fileInput').click();
$('fileInput').onchange = async e => {
    const file = e.target.files[0];
    if (file && load(await file.text())) refresh({ fit: true });
    e.target.value = '';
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
