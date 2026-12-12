"use strict";
const CATEGORIAS = ["Alimentação", "Transporte", "Casa", "Saúde", "Educação", "Lazer", "Outros"];
const $ = id => document.getElementById(id);
const euros = c => (c / 100).toLocaleString("pt-PT", { style: "currency", currency: "EUR" });

// Os valores são guardados em cêntimos para evitar erros de arredondamento.
let dados = { gastos: [], orcamento: 0 };
let emEdicao = null;

function carregar() {
  try {
    const guardado = JSON.parse(localStorage.getItem("gastos-app"));
    if (guardado && Array.isArray(guardado.gastos)) dados = guardado;
  } catch (e) {
    alert("Não foi possível ler os dados guardados.");
  }
}

function gravar() {
  try {
    localStorage.setItem("gastos-app", JSON.stringify(dados));
  } catch (e) {
    alert("Não foi possível guardar os dados neste browser.");
  }
}

function hoje() {
  const d = new Date();
  const dois = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

const doMes = () => dados.gastos
  .filter(g => g.data.startsWith($("mes").value))
  .sort((a, b) => b.data.localeCompare(a.data));

function criar(tag, texto, classe) {
  const el = document.createElement(tag);
  if (texto) el.textContent = texto;
  if (classe) el.className = classe;
  return el;
}

function mostrar() {
  const gastos = doMes();
  const total = gastos.reduce((s, g) => s + g.valor, 0);
  const orc = dados.orcamento;
  $("total").textContent = euros(total);
  $("barra").value = orc ? Math.min(100, total / orc * 100) : 0;
  $("estado").textContent = !orc ? "Defina um orçamento para acompanhar o limite."
    : total > orc ? `Orçamento excedido em ${euros(total - orc)}`
    : `Restam ${euros(orc - total)}`;
  $("estado").className = orc && total > orc ? "excedido" : "";

  $("categorias").replaceChildren(...CATEGORIAS.map(cat => {
    const soma = gastos.filter(g => g.categoria === cat).reduce((s, g) => s + g.valor, 0);
    if (!soma) return "";
    const li = criar("li", `${cat}: ${euros(soma)}`);
    const m = criar("meter");
    m.max = total;
    m.value = soma;
    li.append(m);
    return li;
  }));

  $("lista").replaceChildren(...gastos.map(g => {
    const li = criar("li");
    const data = g.data.split("-").reverse().join("/");
    const editar = criar("button", "Editar", "secundario");
    const apagar = criar("button", "Apagar", "apagar");
    editar.onclick = () => iniciarEdicao(g);
    apagar.onclick = () => {
      if (!confirm(`Apagar "${g.descricao}"?`)) return;
      dados.gastos = dados.gastos.filter(x => x.id !== g.id);
      if (emEdicao === g.id) limparForm();
      gravar();
      mostrar();
    };
    li.append(criar("span", `${data} | ${g.descricao} (${g.categoria})`), criar("b", euros(g.valor)), editar, apagar);
    return li;
  }));
  if (!gastos.length) $("lista").append(criar("li", "Sem gastos neste mês. Adicione o primeiro no formulário."));
}

function iniciarEdicao(g) {
  emEdicao = g.id;
  $("descricao").value = g.descricao;
  $("valor").value = (g.valor / 100).toFixed(2);
  $("categoria").value = g.categoria;
  $("data").value = g.data;
  $("tituloForm").textContent = "Editar gasto";
  $("guardar").textContent = "Guardar alterações";
  $("cancelar").hidden = false;
  $("descricao").focus();
}

function limparForm() {
  emEdicao = null;
  $("form").reset();
  $("data").value = hoje();
  $("tituloForm").textContent = "Novo gasto";
  $("guardar").textContent = "Adicionar gasto";
  $("cancelar").hidden = true;
}

$("form").onsubmit = e => {
  e.preventDefault();
  const gasto = {
    id: emEdicao || Date.now(),
    descricao: $("descricao").value.trim(),
    valor: Math.round(Number($("valor").value) * 100),
    categoria: $("categoria").value,
    data: $("data").value
  };
  if (!gasto.descricao || gasto.valor <= 0) return alert("Preencha uma descrição e um valor válido.");
  dados.gastos = dados.gastos.filter(g => g.id !== gasto.id).concat(gasto);
  $("mes").value = gasto.data.slice(0, 7);
  gravar();
  limparForm();
  mostrar();
};

// Devolve os gastos e o nome do ficheiro conforme a opção escolhida.
function selecaoExport() {
  const tipo = $("tipoExport").value;
  let filtro, nome;
  if (tipo === "periodo") {
    const de = $("de").value, ate = $("ate").value;
    if (!de || !ate) return alert("Indique a data inicial e a data final.");
    if (de > ate) return alert("A data inicial não pode ser posterior à final.");
    filtro = g => g.data >= de && g.data <= ate;
    nome = `${de}_a_${ate}`;
  } else if (tipo === "ano") {
    const ano = $("ano").value;
    if (!/^\d{4}$/.test(ano)) return alert("Indique um ano com quatro dígitos.");
    filtro = g => g.data.startsWith(ano + "-");
    nome = ano;
  } else {
    const mes = $("mes").value;
    if (!mes) return alert("Escolha um mês.");
    filtro = g => g.data.startsWith(mes + "-");
    nome = mes;
  }
  const gastos = dados.gastos.filter(filtro).sort((a, b) => a.data.localeCompare(b.data));
  return { gastos, nome };
}

$("tipoExport").onchange = () => {
  $("camposPeriodo").hidden = $("tipoExport").value !== "periodo";
  $("campoAno").hidden = $("tipoExport").value !== "ano";
};

$("exportar").onclick = () => {
  const selecao = selecaoExport();
  if (!selecao) return;
  const { gastos, nome } = selecao;
  if (!gastos.length) return alert("Não há gastos para exportar nessa seleção.");
  // O apóstrofo impede que o Excel interprete o texto como fórmula.
  const texto = t => `"${(/^[=+\-@]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`;
  const linhas = gastos.map(g =>
    [g.data, texto(g.descricao), g.categoria, (g.valor / 100).toFixed(2).replace(".", ",")].join(";"));
  const csv = "\uFEFFData;Descrição;Categoria;Valor\n" + linhas.join("\n");
  const a = criar("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `gastos-${nome}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
};

$("orcamento").onchange = () => {
  dados.orcamento = Math.max(0, Math.round(Number($("orcamento").value) * 100));
  gravar();
  mostrar();
};
$("cancelar").onclick = limparForm;
$("mes").onchange = mostrar;

$("categoria").append(...CATEGORIAS.map(c => new Option(c)));
carregar();
$("mes").value = hoje().slice(0, 7);
$("ano").value = hoje().slice(0, 4);
$("de").value = hoje().slice(0, 8) + "01";
$("ate").value = hoje();
if (dados.orcamento) $("orcamento").value = dados.orcamento / 100;
limparForm();
mostrar();
