// conexoes.js – Tome of Mimics
// Teia de conexões por personagem com pan + zoom + nódulo importante + edição

(function () {
  /* ============================
     CONSTANTES
  ============================ */

  const STORAGE_KEY = "tomeOfMimics_connections_v1";
  const MAP_WIDTH = 4000;
  const MAP_HEIGHT = 4000;

  const NODE_STEP = 160;   // distância entre nós (pai -> filho)
  const SLOT_OFFSET = 90;  // distância dos slots + em relação ao nó

  const DIR_OFFSETS = {
    up: { dx: 0, dy: -1 },
    right: { dx: 1, dy: 0 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 }
  };

  const TYPE_COLORS = {
    poder:       { P: "#C60059", S: "#740034", label: "Poder" },
    criatura:    { P: "#0AD4F7", S: "#006273", label: "Criatura" },
    evento:      { P: "#F7DF0A", S: "#746900", label: "Evento" },
    personagem:  { P: "#F73E0A", S: "#8E1F00", label: "Personagem" },
    equipamento: { P: "#A30AF7", S: "#47006E", label: "Equipamento" }
  };

  /* ============================
     ELEMENTOS
  ============================ */

  const selectCharacter = document.getElementById("connectionsCharacterSelect");
  const canvas = document.getElementById("connectionsCanvas");
  const map = document.getElementById("connectionsMap");
  const emptyMsg = document.getElementById("connectionsEmptyMessage");

  const categoryPanel = document.getElementById("connectionCategoryPanel");
  const closeCategoryPanelBtn = document.getElementById("closeCategoryPanelBtn");

  const formPanel = document.getElementById("connectionFormPanel");
  const formTitleEl = document.getElementById("connectionFormTitle");
  const nameInput = document.getElementById("connectionNameInput");
  const descInput = document.getElementById("connectionDescriptionInput");
  const createConnectionBtn = document.getElementById("createConnectionBtn");
  const cancelConnectionBtn = document.getElementById("cancelConnectionBtn");

  const nodeActionsPanel = document.getElementById("nodeActionsPanel");
  const nodeActionsNameEl = document.getElementById("nodeActionsName");
  const nodeActionsDescriptionEl = document.getElementById("nodeActionsDescription");
  const editNodeBtn = document.getElementById("editNodeBtn");
  const toggleImportantBtn = document.getElementById("toggleImportantBtn");
  const deleteNodeBtn = document.getElementById("deleteNodeBtn");
  const closeNodeActionsBtn = document.getElementById("closeNodeActionsBtn");

  /* ============================
     ESTADO
  ============================ */

  let characters = [];             // lista de personagens (char_...)
  let graphData = {};              // { [charId]: { nodes: { [nodeId]: Node } } }
  let currentCharacterId = null;

  let activeSlotEl = null;         // elemento .connection-slot atual
  let activeSlotData = null;       // { parentId, direction } (criação)
  let activeType = null;           // tipo selecionado (poder, criatura, etc)

  let selectedNodeId = null;       // nó selecionado no painel
  let editingNodeId = null;        // nó que está sendo editado

  let isPanning = false;
  let panStart = { x: 0, y: 0 };
  let transformStart = { tx: 0, ty: 0, scale: 1 };
  let zoomLevel = 1;

  /* ============================
     HELPERS GERAIS
  ============================ */

  function parseJSON(v) {
    try { return JSON.parse(v); } catch { return null; }
  }

  function loadConnections() {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data = parseJSON(raw);
    return data && typeof data === "object" ? data : {};
  }

  function saveConnections() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(graphData));
  }

  function loadCharactersFromStorage() {
    const arr = [];
    const keys = Object.keys(localStorage).filter(k => k.startsWith("char_"));
    keys.forEach(key => {
      const data = parseJSON(localStorage.getItem(key));
      if (data && typeof data === "object") arr.push(data);
    });
    return arr;
  }

  function getTransform() {
    const style = window.getComputedStyle(map).transform;
    if (style === "none") {
      return { tx: 0, ty: 0, scale: 1 };
    }
    const m = new DOMMatrix(style);
    return { tx: m.m41, ty: m.m42, scale: m.a };
  }

  function setTransform(tx, ty, scale) {
    map.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
  }

  function centerOnRoot() {
    if (!currentCharacterId) return;
    const nodes = graphData[currentCharacterId]?.nodes;
    if (!nodes) return;
    const root = nodes["root"];
    if (!root) return;

    zoomLevel = 1;

    const rect = canvas.getBoundingClientRect();
    const tx = rect.width / 2 - root.x;
    const ty = rect.height / 2 - root.y;

    setTransform(tx, ty, zoomLevel);
  }

  function oppositeDir(dir) {
    switch (dir) {
      case "up": return "down";
      case "down": return "up";
      case "left": return "right";
      case "right": return "left";
      default: return null;
    }
  }

  /* ============================
     PERSONAGENS
  ============================ */

  function renderCharacterSelect() {
    selectCharacter.innerHTML = `<option value="">– Selecione –</option>`;
    characters.forEach(c => {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = c.nome || "Sem nome";
      selectCharacter.appendChild(opt);
    });
  }

  function ensureCharacterGraph(charId) {
    if (!graphData[charId]) {
      const rootX = MAP_WIDTH / 2;
      const rootY = MAP_HEIGHT / 2;

      graphData[charId] = {
        nodes: {
          root: {
            id: "root",
            x: rootX,
            y: rootY,
            type: null,
            name: "",
            description: "",
            parentId: null,
            directionFromParent: null,
            isRoot: true,
            isImportant: false
          }
        }
      };
      saveConnections();
    }
  }

  /* ============================
     CURVA ENTRE NÓS
  ============================ */

  function buildCurvePath(a, b) {
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const ctrlX = midX;
    const ctrlY = midY - 40;
    return `M ${a.x} ${a.y} Q ${ctrlX} ${ctrlY} ${b.x} ${b.y}`;
  }

  /* ============================
     RENDERIZAÇÃO DO GRAFO
  ============================ */

  function renderGraph() {
    map.innerHTML = "";

    if (!currentCharacterId) {
      emptyMsg.style.display = "block";
      return;
    }

    emptyMsg.style.display = "none";

    const charGraph = graphData[currentCharacterId];
    if (!charGraph || !charGraph.nodes) return;

    const nodesObj = charGraph.nodes;
    const nodesArr = Object.values(nodesObj);

    // SVG para linhas
    const svgNS = "http://www.w3.org/2000/svg";
    const linesSvg = document.createElementNS(svgNS, "svg");
    linesSvg.setAttribute("width", MAP_WIDTH);
    linesSvg.setAttribute("height", MAP_HEIGHT);
    linesSvg.classList.add("connections-lines");
    map.appendChild(linesSvg);

    // 1) NÓS
    nodesArr.forEach(node => {
      const nodeEl = document.createElement("div");
      nodeEl.classList.add("connection-node");
      nodeEl.style.left = `${node.x}px`;
      nodeEl.style.top = `${node.y}px`;
      nodeEl.dataset.id = node.id;

      const label = document.createElement("div");
      label.className = "connection-node-label";

      if (node.isRoot) {
        nodeEl.classList.add("connection-node--root");
        const ch = characters.find(c => c.id === currentCharacterId);
        label.textContent = ch ? (ch.nome || "Personagem") : "Personagem";
      } else if (node.type && TYPE_COLORS[node.type]) {
        nodeEl.classList.add(`connection-node--tipo-${node.type}`);
        label.textContent = node.name || TYPE_COLORS[node.type].label;
        nodeEl.title = node.description || "";
      } else {
        label.textContent = node.name || "Nódulo";
      }

      if (node.isImportant) {
        nodeEl.classList.add("connection-node--important");
      }

      nodeEl.appendChild(label);

      nodeEl.addEventListener("click", (e) => {
        e.stopPropagation();
        openNodeActionsPanel(node, nodeEl);
      });

      map.appendChild(nodeEl);
    });

    // 2) LINHAS
    nodesArr.forEach(node => {
      if (!node.parentId) return;
      const parent = nodesObj[node.parentId];
      if (!parent) return;

      const path = document.createElementNS(svgNS, "path");
      path.classList.add("connection-line");
      path.dataset.type = node.type || "default";
      path.setAttribute("d", buildCurvePath(parent, node));
      linesSvg.appendChild(path);
    });

    // 3) SLOTS (+)
    nodesArr.forEach(node => {
      const usedDirs = new Set();

      nodesArr.forEach(child => {
        if (child.parentId === node.id && child.directionFromParent) {
          usedDirs.add(child.directionFromParent);
        }
      });

      const possibleDirs = ["up", "right", "down", "left"];

      possibleDirs.forEach(dir => {
        if (node.directionFromParent && oppositeDir(node.directionFromParent) === dir) return;
        if (usedDirs.has(dir)) return;

        const off = DIR_OFFSETS[dir];
        const sx = node.x + off.dx * SLOT_OFFSET;
        const sy = node.y + off.dy * SLOT_OFFSET;

        const slotEl = document.createElement("div");
        slotEl.className = "connection-slot";
        slotEl.textContent = "+";
        slotEl.style.left = `${sx}px`;
        slotEl.style.top = `${sy}px`;
        slotEl.dataset.parentId = node.id;
        slotEl.dataset.direction = dir;

        slotEl.addEventListener("click", (e) => {
          e.stopPropagation();
          openCategoryPanel(slotEl);
        });

        map.appendChild(slotEl);
      });
    });
  }

  function deleteNodeRecursive(nodeId) {
    const nodes = graphData[currentCharacterId].nodes;
    Object.values(nodes).forEach(n => {
      if (n.parentId === nodeId) {
        deleteNodeRecursive(n.id);
      }
    });
    delete nodes[nodeId];
  }

  /* ============================
     PAINEL DE CATEGORIAS
  ============================ */

  function openCategoryPanel(slotEl) {
    closeNodeActionsPanel();

    if (activeSlotEl) {
      activeSlotEl.classList.remove("connection-slot--active");
    }

    activeSlotEl = slotEl;
    activeSlotData = {
      parentId: slotEl.dataset.parentId,
      direction: slotEl.dataset.direction
    };
    activeType = null;
    editingNodeId = null;

    slotEl.classList.add("connection-slot--active");

    const rect = slotEl.getBoundingClientRect();
    categoryPanel.style.left = rect.left + 16 + "px";
    categoryPanel.style.top = rect.top + 16 + "px";
    categoryPanel.classList.remove("connection-panel--hidden");
  }

  function closePanels() {
    categoryPanel.classList.add("connection-panel--hidden");
    formPanel.classList.add("connection-panel--hidden");
    closeNodeActionsPanel();

    if (activeSlotEl) {
      activeSlotEl.classList.remove("connection-slot--active");
    }

    activeSlotEl = null;
    activeSlotData = null;
    activeType = null;
    editingNodeId = null;
  }

  closeCategoryPanelBtn.addEventListener("click", () => {
    closePanels();
  });

  categoryPanel.addEventListener("click", (e) => {
    const card = e.target.closest(".type-card");
    if (!card) return;

    const type = card.dataset.type;
    if (!TYPE_COLORS[type]) return;
    if (!activeSlotData) return;

    activeType = type;
    categoryPanel.classList.add("connection-panel--hidden");
    openFormPanelForCreate();
  });

  /* ============================
     FORMULÁRIO (CRIAR / EDITAR)
  ============================ */

  function openFormPanelForCreate() {
    if (!activeSlotEl || !activeType) return;

    const cfg = TYPE_COLORS[activeType];

    editingNodeId = null;
    formTitleEl.textContent = `Nova conexão — ${cfg.label}`;
    nameInput.value = "";
    descInput.value = "";

    const rect = activeSlotEl.getBoundingClientRect();
    formPanel.style.left = rect.left + 20 + "px";
    formPanel.style.top = rect.top + 20 + "px";

    formPanel.classList.remove("connection-panel--hidden");
    nameInput.focus();
  }

  function openFormPanelForEdit(node, nodeEl) {
    editingNodeId = node.id;
    activeSlotEl = null;
    activeSlotData = null;

    const label = node.name || TYPE_COLORS[node.type || "personagem"]?.label || "Nódulo";

    formTitleEl.textContent = `Editar — ${label}`;
    nameInput.value = node.name || "";
    descInput.value = node.description || "";
    activeType = node.type || null;

    const rect = nodeEl.getBoundingClientRect();
    formPanel.style.left = rect.left + 24 + "px";
    formPanel.style.top = rect.top + 24 + "px";

    formPanel.classList.remove("connection-panel--hidden");
    nameInput.focus();
  }

  cancelConnectionBtn.addEventListener("click", () => {
    closePanels();
  });

  createConnectionBtn.addEventListener("click", () => {
    if (!currentCharacterId) return;

    const charGraph = graphData[currentCharacterId];
    const nodes = charGraph.nodes;

    const name = nameInput.value.trim();
    const description = descInput.value.trim();

    if (!name) {
      alert("Dê um nome para esse nódulo.");
      return;
    }

    // MODO EDIÇÃO
    if (editingNodeId) {
      const node = nodes[editingNodeId];
      if (!node) return;

      node.name = name;
      node.description = description;

      saveConnections();
      renderGraph();
      closePanels();
      return;
    }

    // MODO CRIAÇÃO
    if (!activeSlotData || !activeType) return;

    const parent = nodes[activeSlotData.parentId];
    if (!parent) return;

    const dir = activeSlotData.direction;
    const off = DIR_OFFSETS[dir];

    const newX = parent.x + off.dx * NODE_STEP;
    const newY = parent.y + off.dy * NODE_STEP;

    const newId = "node_" + Date.now().toString(36);

    nodes[newId] = {
      id: newId,
      x: newX,
      y: newY,
      type: activeType,
      name,
      description,
      parentId: parent.id,
      directionFromParent: dir,
      isRoot: false,
      isImportant: false
    };

    saveConnections();
    renderGraph();
    closePanels();
  });

  /* ============================
     PAINEL DO NÓ (AÇÕES)
  ============================ */

  function openNodeActionsPanel(node, nodeEl) {
    selectedNodeId = node.id;

    categoryPanel.classList.add("connection-panel--hidden");
    formPanel.classList.add("connection-panel--hidden");

    if (activeSlotEl) {
      activeSlotEl.classList.remove("connection-slot--active");
      activeSlotEl = null;
      activeSlotData = null;
      activeType = null;
    }
    editingNodeId = null;

    const label = node.name || TYPE_COLORS[node.type || "personagem"]?.label || "Nódulo";
    nodeActionsNameEl.textContent = label;

    const desc = (node.description || "").trim();
    nodeActionsDescriptionEl.textContent = desc || "(Sem descrição)";

    toggleImportantBtn.textContent = node.isImportant
      ? "Remover destaque de importante"
      : "Destacar como importante";

    const rect = nodeEl.getBoundingClientRect();
    nodeActionsPanel.style.left = rect.left + 24 + "px";
    nodeActionsPanel.style.top = rect.top + 24 + "px";
    nodeActionsPanel.classList.remove("connection-panel--hidden");
  }

  function closeNodeActionsPanel() {
    nodeActionsPanel.classList.add("connection-panel--hidden");
    selectedNodeId = null;
  }

  toggleImportantBtn.addEventListener("click", () => {
    if (!currentCharacterId || !selectedNodeId) return;

    const nodes = graphData[currentCharacterId].nodes;
    const node = nodes[selectedNodeId];
    if (!node) return;

    node.isImportant = !node.isImportant;
    saveConnections();
    renderGraph();
    closeNodeActionsPanel();
  });

  deleteNodeBtn.addEventListener("click", () => {
    if (!currentCharacterId || !selectedNodeId) return;

    const nodes = graphData[currentCharacterId].nodes;
    const node = nodes[selectedNodeId];
    if (!node) return;

    if (node.isRoot) {
      alert("O nódulo central não pode ser excluído.");
      return;
    }

    const ok = confirm(`Excluir "${node.name || "nódulo"}" e todos os nós ligados a ele?`);
    if (!ok) return;

    deleteNodeRecursive(selectedNodeId);
    saveConnections();
    renderGraph();
    closeNodeActionsPanel();
  });

  closeNodeActionsBtn.addEventListener("click", () => {
    closeNodeActionsPanel();
  });

  editNodeBtn.addEventListener("click", () => {
    if (!currentCharacterId || !selectedNodeId) return;

    const nodes = graphData[currentCharacterId].nodes;
    const node = nodes[selectedNodeId];
    if (!node) return;

    if (node.isRoot) {
      alert("O nódulo central representa o personagem e não pode ser editado aqui.");
      return;
    }

    const nodeEl = map.querySelector(`.connection-node[data-id="${node.id}"]`);
    if (!nodeEl) return;

    nodeActionsPanel.classList.add("connection-panel--hidden");
    openFormPanelForEdit(node, nodeEl);
  });

  /* ============================
     PANNING
  ============================ */

  canvas.addEventListener("mousedown", (e) => {
    if (e.target.closest(".connection-node") ||
        e.target.closest(".connection-slot") ||
        e.target.closest(".connection-panel")) {
      return;
    }

    isPanning = true;
    canvas.style.cursor = "grabbing";

    panStart.x = e.clientX;
    panStart.y = e.clientY;

    const t = getTransform();
    transformStart.tx = t.tx;
    transformStart.ty = t.ty;
    transformStart.scale = t.scale;
  });

  window.addEventListener("mousemove", (e) => {
    if (!isPanning) return;

    const dx = e.clientX - panStart.x;
    const dy = e.clientY - panStart.y;

    const newTx = transformStart.tx + dx;
    const newTy = transformStart.ty + dy;

    setTransform(newTx, newTy, zoomLevel);
  });

  window.addEventListener("mouseup", () => {
    isPanning = false;
    canvas.style.cursor = "grab";
  });

  /* ============================
     ZOOM (scroll)
  ============================ */

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const t = getTransform();
    const oldScale = t.scale;

    let newScale = oldScale - e.deltaY * 0.001;
    newScale = Math.min(Math.max(newScale, 0.3), 2.5);

    const scaleRatio = newScale / oldScale;

    const newTx = mouseX - (mouseX - t.tx) * scaleRatio;
    const newTy = mouseY - (mouseY - t.ty) * scaleRatio;

    zoomLevel = newScale;
    setTransform(newTx, newTy, zoomLevel);
  }, { passive: false });

  /* ============================
     TROCA DE PERSONAGEM
  ============================ */

  selectCharacter.addEventListener("change", () => {
    currentCharacterId = selectCharacter.value || null;
    closePanels();

    if (!currentCharacterId) {
      map.innerHTML = "";
      emptyMsg.style.display = "block";
      return;
    }

    ensureCharacterGraph(currentCharacterId);
    renderGraph();
    centerOnRoot();
  });

  /* ============================
     INIT
  ============================ */

  function init() {
    characters = loadCharactersFromStorage();
    graphData = loadConnections();
    renderCharacterSelect();
  }

  init();
})();
