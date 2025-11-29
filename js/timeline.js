// timeline.js – Tome of Mimics
// Linha do tempo por personagem

(function () {
  const TIMELINE_STORAGE_KEY = "tomeOfMimics_timelineEvents_v2";

  function parseJSON(v) {
    try {
      return JSON.parse(v);
    } catch {
      return null;
    }
  }

  //  Carrega personagens de:
  // - lista global (se existir): tomeOfMimics_personagens
  // - chaves individuais: char_...
  function loadCharacters() {
    const chars = [];

    // 1) tenta lista global (pra futuro, se você quiser usar)
    const listRaw = localStorage.getItem("tomeOfMimics_personagens");
    const listArr = parseJSON(listRaw);
    if (Array.isArray(listArr)) {
      listArr.forEach((ch) => {
        if (ch && typeof ch === "object") {
          chars.push(ch);
        }
      });
    }

    // 2) busca personagens salvos como char_... (modelo atual do personagens.js)
    const keys = Object.keys(localStorage).filter((k) => k.startsWith("char_"));
    keys.forEach((key) => {
      const data = parseJSON(localStorage.getItem(key));
      if (!data || typeof data !== "object") return;
      if (!data.id) data.id = key;

      // evita duplicados por id
      const idStr = String(data.id);
      if (!chars.some((c) => String(c.id) === idStr)) {
        chars.push(data);
      }
    });

    return chars;
  }

  function normalizeCharacters(arr) {
    return arr.map((c, i) => ({
      id: String(c.id || c.nome || c.name || `char_${i + 1}`),
      label: c.nome || c.name || `Personagem ${i + 1}`,
      raw: c
    }));
  }

  function loadTimeline() {
    const raw = localStorage.getItem(TIMELINE_STORAGE_KEY);
    const data = parseJSON(raw);
    return data && typeof data === "object" ? data : {};
  }

  function saveTimeline() {
    localStorage.setItem(TIMELINE_STORAGE_KEY, JSON.stringify(timelineData));
  }

  // ---------- ELEMENTOS ----------
  const characterSelect = document.getElementById("characterSelect");

  const timelineCard = document.getElementById("timelineCard");
  const currentCharacterNameEl = document.getElementById("currentCharacterName");

  const eventTitleInput = document.getElementById("eventTitle");
  const eventYearInput = document.getElementById("eventYear");
  const eventDescriptionInput = document.getElementById("eventDescription");
  const eventColorInput = document.getElementById("eventColor");

  const createEventBtn = document.getElementById("createEventBtn");

  const timelineBarSection = document.getElementById("timelineBarSection");
  const timelineMarkersEl = document.getElementById("timelineMarkers");

  const timelineEventsSection = document.getElementById("timelineEventsSection");
  const timelineEventsListEl = document.getElementById("timelineEventsList");

  const colorWheel = document.getElementById("colorWheel");

  // ---------- ESTADO ----------
  let characters = [];
  let timelineData = {};
  let currentCharacterId = null;
  let activeEventId = null;

  // ---------- HELPERS ----------
  function renderCharacterSelect() {
    characterSelect.innerHTML = `<option value="">– Selecione –</option>`;
    characters.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = c.label;
      characterSelect.appendChild(opt);
    });
  }

  function getEvents() {
    return timelineData[currentCharacterId] || [];
  }

  function setEvents(list) {
    timelineData[currentCharacterId] = list;
  }

  // Agora o form aparece SEMPRE que houver personagem selecionado,
  // mesmo sem eventos ainda.
  function renderEvents() {
    const events = getEvents();
    timelineMarkersEl.innerHTML = "";
    timelineEventsListEl.innerHTML = "";

    // sem personagem selecionado → tudo escondido
    if (!currentCharacterId) {
      timelineCard.classList.add("timeline-hidden");
      timelineBarSection.classList.add("timeline-hidden");
      timelineEventsSection.classList.add("timeline-hidden");
      return;
    }

    // com personagem selecionado → form SEMPRE visível
    timelineCard.classList.remove("timeline-hidden");

    if (events.length === 0) {
      // sem eventos ainda → barra some, lista mostra mensagem
      timelineBarSection.classList.add("timeline-hidden");
      timelineEventsSection.classList.remove("timeline-hidden");

      const p = document.createElement("p");
      p.textContent =
        "Nenhum evento ainda. Use o formulário acima para criar o primeiro.";
      p.style.opacity = "0.8";
      p.style.fontSize = "0.9rem";
      timelineEventsListEl.appendChild(p);
      return;
    }

    // tem eventos → mostra tudo
    timelineBarSection.classList.remove("timeline-hidden");
    timelineEventsSection.classList.remove("timeline-hidden");

    // ordenar por ano
    events.sort((a, b) => a.year - b.year);

    // zero = primeiro evento
    const zero = events[0].year;

    const offsets = events.map((e) => e.year - zero);
    const minOffset = Math.min(...offsets);
    const maxOffset = Math.max(...offsets);
    const range = maxOffset - minOffset || 1;

    // marcadores
    events.forEach((ev) => {
      const offset = ev.year - zero;
      const pct = ((offset - minOffset) / range) * 100;

      const mk = document.createElement("div");
      mk.className = "timeline-marker";
      mk.dataset.id = ev.id;
      mk.style.left = `${pct}%`;
      mk.style.backgroundColor = ev.color || "#726DA8";

      if (ev.id === activeEventId) {
        mk.classList.add("timeline-marker--active");
      }

      mk.addEventListener("click", () => activateEvent(ev.id));

      timelineMarkersEl.appendChild(mk);
    });

    // cards
    events.forEach((ev) => {
      const card = document.createElement("article");
card.className = "timeline-event-card";
card.dataset.id = ev.id;
card.style.borderColor = ev.color || "#726DA8";

card.innerHTML = `
  <div class="event-card-header">
    <h3 class="timeline-event-title">${ev.title}</h3>
    <button class="delete-event-btn" data-id="${ev.id}" title="Excluir evento">✖</button>
  </div>
  <div class="timeline-event-meta">Ano ${ev.year}</div>
  <p class="timeline-event-description">${ev.description || ""}</p>
`;

// Remover evento
const deleteBtn = card.querySelector(".delete-event-btn");
deleteBtn.addEventListener("click", (e) => {
  e.stopPropagation(); // impede abrir o evento ao clicar no X

  const confirmar = confirm(`Excluir o evento "${ev.title}"?`);
  if (!confirmar) return;

  // remover evento da lista
  const newList = getEvents().filter(ev2 => ev2.id !== ev.id);
  setEvents(newList);
  saveTimeline();

  // se apagou o ativo, zera o ativo
  if (activeEventId === ev.id) activeEventId = null;

  renderEvents();
});


      card.addEventListener("click", () => activateEvent(ev.id));

      timelineEventsListEl.appendChild(card);
    });
  }

  function activateEvent(id) {
    activeEventId = id;

    document.querySelectorAll(".timeline-marker").forEach((m) =>
      m.classList.toggle("timeline-marker--active", m.dataset.id === id)
    );

    document.querySelectorAll(".timeline-event-card").forEach((c) =>
      c.classList.toggle("timeline-event-card--active", c.dataset.id === id)
    );
  }

  // ---------- HANDLERS ----------
  characterSelect.addEventListener("change", () => {
    currentCharacterId = characterSelect.value || null;

    if (!currentCharacterId) {
      currentCharacterNameEl.textContent = "";
      renderEvents();
      return;
    }

    const ch = characters.find((c) => c.id === currentCharacterId);
    currentCharacterNameEl.textContent = ch
      ? `Linha do tempo de ${ch.label}`
      : "";

    eventTitleInput.value = "";
    eventYearInput.value = "";
    eventDescriptionInput.value = "";
    eventColorInput.value = "#726DA8";
    activeEventId = null;

    renderEvents();
  });

  createEventBtn.addEventListener("click", () => {
    if (!currentCharacterId) return alert("Escolha um personagem.");

    const title = eventTitleInput.value.trim();
    const description = eventDescriptionInput.value.trim();
    const year = parseInt(eventYearInput.value, 10);
    const color = eventColorInput.value || "#726DA8";

    if (!title || isNaN(year)) {
      return alert("Preencha título e ano.");
    }

    const newEvent = {
      id: "evt_" + Date.now().toString(36),
      title,
      description,
      year,
      color
    };

    const events = getEvents();
    events.push(newEvent);
    setEvents(events);
    saveTimeline();

    activeEventId = newEvent.id;

    eventTitleInput.value = "";
    eventYearInput.value = "";
    eventDescriptionInput.value = "";

    renderEvents();
  });

  // ---------- COLOR PICKER ----------
  function hsvToHex(h, s, v) {
    let f = (n, k = (n + h / 60) % 6) =>
      v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
    const rgb = [
      Math.round(f(5) * 255),
      Math.round(f(3) * 255),
      Math.round(f(1) * 255)
    ];
    return "#" + rgb.map((x) => x.toString(16).padStart(2, "0")).join("");
  }

  if (colorWheel) {
    colorWheel.addEventListener("click", (e) => {
      const rect = colorWheel.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;

      const angle = Math.atan2(y, x) * (180 / Math.PI);
      const hue = (angle + 450) % 360;

      const hex = hsvToHex(hue, 1, 1);
      eventColorInput.value = hex;
    });
  }

  // ---------- INIT ----------
  function init() {
    const rawChars = loadCharacters();
    characters = normalizeCharacters(rawChars);
    timelineData = loadTimeline();
    renderCharacterSelect();
    renderEvents(); // garante estado inicial consistente
  }

  init();
})();
