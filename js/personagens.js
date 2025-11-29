// personagens.js – Tome of Mimics

document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("cardsContainer");
  if (!container) {
    console.error("Elemento #cardsContainer não encontrado.");
    return;
  }

  /* ---------- EFEITO 3D NOS CARDS ---------- */
  function ativarInteracao3D(card) {
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      const rotateX = ((y - centerY) / centerY) * -10;
      const rotateY = ((x - centerX) / centerX) * 10;

      card.style.transform = `
        perspective(600px)
        rotateX(${rotateX}deg)
        rotateY(${rotateY}deg)
        scale(1.04)
      `;
    });

    card.addEventListener("mouseleave", () => {
      card.style.transform = "perspective(600px) rotateX(0) rotateY(0) scale(1)";
    });
  }
  /* ------------------------------------------ */

  // Gera ID automático
  function gerarID() {
    return "char_" + Date.now();
  }

  // Pequena animação de entrada
  function animarEntrada(card) {
    card.style.opacity = "0";
    card.style.transform += " translateY(10px)";
    card.style.transition = "opacity 0.25s ease-out, transform 0.25s ease-out";

    requestAnimationFrame(() => {
      card.style.opacity = "1";
      card.style.transform = card.style.transform.replace(" translateY(10px)", "");
    });
  }

  // CARD DE ADICIONAR
  function criarCardAdicionar() {
    const cardAdd = document.createElement("div");
    cardAdd.classList.add("card-personagem", "card-add");

    cardAdd.innerHTML = `
      <div class="card-add-inner">
        <i data-lucide="plus"></i>
        <span>Novo personagem</span>
      </div>
    `;

    cardAdd.onclick = () => {
      const id = gerarID();
      const fichaVazia = {
        id,
        nome: "Novo Personagem",
        sistema: "dnd"
      };

      localStorage.setItem(id, JSON.stringify(fichaVazia));
      window.location.href = `editar-personagem.html?id=${id}`;
    };

    ativarInteracao3D(cardAdd);
    animarEntrada(cardAdd);
    return cardAdd;
  }

  // CARD DE PERSONAGEM SALVO
  function criarCardPersonagem(dados) {
    const card = document.createElement("div");
    card.classList.add("card-personagem");

    const nome = dados.nome || "Sem Nome";
    const sistemaLabel =
      dados.sistema === "ordem" ? "Ordem Paranormal" : "Dungeons & Dragons";

    const racaOuAfinidade = dados.raca || "";
    const classe = dados.classe || "";
    const nivel = dados.nivel ?? "";

    const linhaInfo = [
      racaOuAfinidade,
      classe,
      nivel !== "" && !Number.isNaN(Number(nivel)) ? `Nível ${nivel}` : ""
    ]
      .filter(Boolean)
      .join(" • ");

    card.innerHTML = `
      <div class="card-header-row">
        <h3>${nome}</h3>
        <button class="btn-delete" data-id="${dados.id}" title="Excluir personagem">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
      <p class="card-sistema">${sistemaLabel}</p>
      ${
        linhaInfo
          ? `<p class="card-meta">${linhaInfo}</p>`
          : `<p class="card-meta card-meta--vazia">Clique para editar detalhes</p>`
      }
    `;

    // clique no card abre o editor
    card.addEventListener("click", () => {
      window.location.href = `editar-personagem.html?id=${dados.id}`;
    });

    // clique no botão de deletar NÃO abre o editor
    const btnDelete = card.querySelector(".btn-delete");
    btnDelete.addEventListener("click", (e) => {
      e.stopPropagation();
      const confirmar = confirm(
        `Tem certeza que deseja excluir o personagem "${nome}"?`
      );
      if (!confirmar) return;

      localStorage.removeItem(dados.id);
      carregarPersonagens(); // reconstrói a lista
    });

    ativarInteracao3D(card);
    animarEntrada(card);
    return card;
  }

  // Carregar todos os personagens do localStorage
  function carregarPersonagens() {
    // limpa o container antes de tudo
    container.innerHTML = "";

    // sempre começa com o card de adicionar
    const addCard = criarCardAdicionar();
    container.appendChild(addCard);

    const keys = Object.keys(localStorage).filter((key) =>
      key.startsWith("char_")
    );

    if (keys.length === 0) {
      const vazio = document.createElement("p");
      vazio.classList.add("lista-vazia-msg");
      vazio.textContent =
        "Nenhum personagem criado ainda. Clique no + para começar.";
      container.appendChild(vazio);
    }

    // ordenar por mais recente (baseado no timestamp do ID)
    keys.sort((a, b) => {
      const ta = Number(a.replace("char_", "")) || 0;
      const tb = Number(b.replace("char_", "")) || 0;
      return tb - ta; // mais novo primeiro
    });

    keys.forEach((key) => {
      const dados = JSON.parse(localStorage.getItem(key) || "null");
      if (!dados) return;
      const card = criarCardPersonagem(dados);
      container.appendChild(card);
    });

    // recria ícones lucide para os novos elementos
    if (window.lucide && typeof lucide.createIcons === "function") {
      lucide.createIcons();
    }
  }

  // Inicializa
  carregarPersonagens();

  // se já havia ícones estáticos fora dos cards
  if (window.lucide && typeof lucide.createIcons === "function") {
    lucide.createIcons();
  }
});
