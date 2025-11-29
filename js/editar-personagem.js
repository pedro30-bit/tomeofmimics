console.log("EDITAR PERSONAGEM.JS ESTÁ RODANDO!");
// editar-personagem.js – carrega, salva e exporta ficha em PDF

// -----------------------------
// Helpers
// -----------------------------
function getPersonagemId() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

function lerLocal(id) {
  try {
    return JSON.parse(localStorage.getItem(id) || "null");
  } catch (e) {
    console.error("Erro ao parsear localStorage:", e);
    return null;
  }
}

function salvarLocal(id, obj) {
  localStorage.setItem(id, JSON.stringify(obj));
}

// -----------------------------
// Elementos HTML
// -----------------------------
const el = {
  sistema: () => document.getElementById("sistema-select"),

  nome: () => document.getElementById("input-nome"),
  raca: () => document.getElementById("input-raca"),
  classe: () => document.getElementById("input-classe"),
  nivel: () => document.getElementById("input-nivel"),
  antecedente: () => document.getElementById("input-antecedente"),

  descricao: () => document.getElementById("textarea-descricao"),
  historia: () => document.getElementById("textarea-historia"),
  poderes: () => document.getElementById("textarea-poderes"),
  equipamento: () => document.getElementById("textarea-equipamento"),
  proficiencias: () => document.getElementById("textarea-proficiencias"),
  aliados: () => document.getElementById("textarea-aliados"),

  labelRaca: () => document.getElementById("label-raca"),
  labelNivel: () => document.getElementById("label-nivel"),
  labelAntecedente: () => document.getElementById("label-antecedente"),

  btnSalvar: () => document.getElementById("btn-salvar"),
  btnPdf: () => document.getElementById("download-pdf")
};

// -----------------------------
// Atualizar labels conforme sistema
// -----------------------------
function atualizarLabelsPorSistema() {
  const sistemaEl = el.sistema();
  if (!sistemaEl) return;

  const s = sistemaEl.value;

  if (s === "ordem") {
    if (el.labelRaca()) el.labelRaca().textContent = "Afinidade Paranormal";
    if (el.labelNivel()) el.labelNivel().textContent = "NEX%";
    if (el.labelAntecedente()) el.labelAntecedente().textContent = "Origem";
  } else {
    if (el.labelRaca()) el.labelRaca().textContent = "Raça";
    if (el.labelNivel()) el.labelNivel().textContent = "Nível";
    if (el.labelAntecedente()) el.labelAntecedente().textContent = "Antecedente";
  }
}

// -----------------------------
// Preencher formulário com dados salvos
// -----------------------------
function preencherFormulario(id) {
  const data = lerLocal(id);
  if (!data) return;

  if (el.sistema()) el.sistema().value = data.sistema || "dnd";
  if (el.nome()) el.nome().value = data.nome || "";
  if (el.raca()) el.raca().value = data.raca || "";
  if (el.classe()) el.classe().value = data.classe || "";
  if (el.nivel()) el.nivel().value = data.nivel ?? "";
  if (el.antecedente()) el.antecedente().value = data.antecedente || "";

  if (el.descricao()) el.descricao().value = data.descricao || "";
  if (el.historia()) el.historia().value = data.historia || "";
  if (el.poderes()) el.poderes().value = data.poderes || "";
  if (el.equipamento()) el.equipamento().value = data.equipamento || "";
  if (el.proficiencias()) el.proficiencias().value = data.proficiencias || "";
  if (el.aliados()) el.aliados().value = data.aliados || "";

  atualizarLabelsPorSistema();
}

// -----------------------------
// Ler campos atuais em um objeto
// -----------------------------
function lerCamposParaObjeto() {
  const nivelEl = el.nivel();
  const nivelVal = nivelEl ? nivelEl.value : "";

  return {
    id: getPersonagemId(),
    sistema: el.sistema() ? el.sistema().value : "dnd",
    nome: el.nome() ? el.nome().value.trim() : "",
    raca: el.raca() ? el.raca().value.trim() : "",
    classe: el.classe() ? el.classe().value.trim() : "",
    nivel: nivelVal === "" ? "" : Number(nivelVal),
    antecedente: el.antecedente() ? el.antecedente().value.trim() : "",

    descricao: el.descricao() ? el.descricao().value.trim() : "",
    historia: el.historia() ? el.historia().value.trim() : "",
    poderes: el.poderes() ? el.poderes().value.trim() : "",
    equipamento: el.equipamento() ? el.equipamento().value.trim() : "",
    proficiencias: el.proficiencias() ? el.proficiencias().value.trim() : "",
    aliados: el.aliados() ? el.aliados().value.trim() : ""
  };
}

// -----------------------------
// Salvar e voltar para lista
// -----------------------------
function salvarEVoltar() {
  const id = getPersonagemId();
  if (!id) {
    alert("ID do personagem ausente — volte pela lista de personagens.");
    return;
  }

  const obj = lerCamposParaObjeto();
  salvarLocal(id, obj);

  window.location.href = "personagens.html";
}

// -----------------------------
// Gerar PDF com a ficha
// -----------------------------
async function gerarPDF() {
  try {
    const { jsPDF } = await import("https://cdn.jsdelivr.net/npm/jspdf@2.5.1/+esm");

    const dados = lerCamposParaObjeto();
    const doc = new jsPDF("p", "mm", "a4");

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginLeft = 15;
    const marginRight = 15;
    const topMargin = 20;
    const bottomMargin = 20;
    const maxWidth = pageWidth - marginLeft - marginRight;

    let y = topMargin;

    function ensureSpace(heightNeeded) {
      if (y + heightNeeded > pageHeight - bottomMargin) {
        doc.addPage();
        y = topMargin;
      }
    }

    function addTitle(text) {
      ensureSpace(12);
      doc.setFontSize(18);
      doc.setFont("helvetica", "bold");
      doc.text(text, marginLeft, y);
      y += 10;
    }

    function addLabel(text) {
      ensureSpace(8);
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text(text, marginLeft, y);
      y += 6;
    }

    function addParagraph(text) {
      const safeText = text && text.trim().length > 0 ? text : "-";
      const lines = doc.splitTextToSize(safeText, maxWidth);
      lines.forEach((line) => {
        ensureSpace(7);
        doc.setFontSize(11);
        doc.setFont("helvetica", "normal");
        doc.text(line, marginLeft, y);
        y += 5;
      });
      y += 3;
    }

    // Cabeçalho
    addTitle(dados.nome || "Personagem sem nome");

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    const sistemaLabel =
      dados.sistema === "ordem" ? "Ordem Paranormal" : "Dungeons & Dragons";
    doc.text(`Sistema: ${sistemaLabel}`, marginLeft, y);
    y += 6;

    const linhaResumo = [
      dados.raca ? `Raça / Afinidade: ${dados.raca}` : "",
      dados.classe ? `Classe: ${dados.classe}` : "",
      dados.nivel !== "" && !Number.isNaN(Number(dados.nivel))
        ? `Nível / NEX: ${dados.nivel}`
        : "",
      dados.antecedente ? `Antecedente / Origem: ${dados.antecedente}` : ""
    ]
      .filter(Boolean)
      .join("  •  ");

    if (linhaResumo) {
      const resumoLines = doc.splitTextToSize(linhaResumo, maxWidth);
      resumoLines.forEach((line) => {
        ensureSpace(6);
        doc.text(line, marginLeft, y);
        y += 5;
      });
      y += 5;
    } else {
      y += 4;
    }

    // Seções da ficha
    addLabel("Descrição Visual");
    addParagraph(dados.descricao);

    addLabel("História");
    addParagraph(dados.historia);

    addLabel("Características & Poderes");
    addParagraph(dados.poderes);

    addLabel("Equipamento");
    addParagraph(dados.equipamento);

    addLabel("Idiomas & Outras Proficiências");
    addParagraph(dados.proficiencias);

    addLabel("Aliados & Organizações");
    addParagraph(dados.aliados);

    const nomeArquivo = (dados.nome && dados.nome.length > 0
      ? dados.nome
      : "personagem"
    ).replace(/[\\/:*?"<>|]+/g, "_");

    doc.save(`${nomeArquivo}-ficha.pdf`);
  } catch (err) {
    console.error("Erro ao gerar PDF:", err);
    alert("Não foi possível gerar o PDF. Veja o console para detalhes.");
  }
}

// -----------------------------
// Inicialização
// -----------------------------
document.addEventListener("DOMContentLoaded", () => {
  const id = getPersonagemId();
  if (!id) {
    alert("Nenhum personagem selecionado. Você será redirecionado para a lista.");
    window.location.href = "personagens.html";
    return;
  }

  preencherFormulario(id);

  const sistemaEl = el.sistema();
  if (sistemaEl) sistemaEl.addEventListener("change", atualizarLabelsPorSistema);

  const salvarBtn = el.btnSalvar();
  if (salvarBtn) salvarBtn.addEventListener("click", salvarEVoltar);

  const pdfBtn = el.btnPdf();
  if (pdfBtn) pdfBtn.addEventListener("click", gerarPDF);

  // lucide (ícones)
  if (window.lucide && typeof lucide.createIcons === "function") {
    lucide.createIcons();
  }
});
