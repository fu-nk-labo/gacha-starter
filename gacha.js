(() => {
  const { id, title, description, rarities, cards } = gachaConfig;
  const status = document.querySelector("#status");
  const results = document.querySelector("#results");
  const collection = document.querySelector("#collection");
  const drawButtons = document.querySelectorAll("[data-draw]");
  const rarityById = new Map(rarities.map((rarity) => [rarity.id, { ...rarity, cards: [] }]));
  const totalWeight = rarities.reduce((total, rarity) => total + rarity.weight, 0);
  const storagePrefix = `gacha-collection:${encodeURIComponent(id)}:`;
  const owned = new Set();

  document.title = title;
  document.querySelector("#title").textContent = title;
  document.querySelector("#description").textContent = description;

  if (
    !id || !rarities.length || !Number.isFinite(totalWeight) ||
    rarityById.size !== rarities.length ||
    rarities.some(({ id, weight }) => !id || !Number.isFinite(weight) || weight <= 0) ||
    new Set(cards.map((card) => card.id)).size !== cards.length ||
    cards.some((card) => !card.id || !rarityById.has(card.rarity))
  ) {
    status.textContent = "カードID、レア度、排出の重みを確認してください。";
    return;
  }

  for (const card of cards) rarityById.get(card.rarity).cards.push(card);
  const pool = [...rarityById.values()];
  if (pool.some((rarity) => rarity.cards.length === 0)) {
    status.textContent = "各レア度にカードを1枚以上登録してください。";
    return;
  }

  const percent = new Intl.NumberFormat("ja-JP", { style: "percent", maximumFractionDigits: 4 });
  document.querySelector("#rates").textContent = pool
    .map((rarity) => `${rarity.id} ${percent.format(rarity.weight / totalWeight)}`)
    .join(" / ");

  function storageKey(card) {
    return storagePrefix + encodeURIComponent(card.id);
  }

  function readCollection() {
    try {
      for (const card of cards) {
        if (localStorage.getItem(storageKey(card)) === "1") owned.add(card.id);
      }
    } catch {
      // Storage can be unavailable, for example when opened from a local file.
    }
  }

  function collect(card) {
    owned.add(card.id);
    try {
      localStorage.setItem(storageKey(card), "1");
    } catch {
      // Keep the card for the current session even when storage is unavailable.
    }
  }

  function pickCard() {
    // Draw a rarity by its weight, then pick uniformly from its cards.
    let remaining = Math.random() * totalWeight;
    for (const rarity of pool) {
      remaining -= rarity.weight;
      if (remaining < 0) return rarity.cards[Math.floor(Math.random() * rarity.cards.length)];
    }
    const { cards } = pool.at(-1);
    return cards[Math.floor(Math.random() * cards.length)];
  }

  function element(tag, className, label) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label !== undefined) node.textContent = label;
    return node;
  }

  function renderCard(card, visible, isNew = false) {
    const tile = element("li", visible ? "card" : "card card-locked");
    const rarity = rarityById.get(card.rarity);
    tile.style.setProperty("--accent", rarity.color || "#a3e6cd");
    tile.append(element("span", "card-rarity", rarity.id));
    const artwork = element("div", "card-art");
    artwork.setAttribute("aria-hidden", "true");
    if (visible && card.image) {
      const image = element("img");
      image.alt = "";
      image.src = card.image;
      image.loading = "lazy";
      artwork.append(image);
    } else {
      artwork.textContent = visible ? (card.symbol || "✦") : "◇";
    }
    tile.append(artwork, element("h3", "", visible ? card.name : "未入手"));
    if (visible && card.description) tile.append(element("p", "", card.description));
    if (isNew) tile.append(element("span", "card-new", "NEW"));
    return tile;
  }

  function renderCollection() {
    collection.replaceChildren(...cards.map((card) => renderCard(card, owned.has(card.id))));
    document.querySelector("#progress").textContent = `${owned.size} / ${cards.length} 種`;
  }

  function draw(count) {
    readCollection();
    let newCount = 0;
    const tiles = [];
    for (let i = 0; i < count; i++) {
      const card = pickCard();
      const isNew = !owned.has(card.id);
      if (isNew) {
        newCount++;
        collect(card);
      }
      tiles.push(renderCard(card, true, isNew));
    }
    results.replaceChildren(...tiles);
    document.querySelector("#result-section").hidden = false;
    status.textContent = `${count}枚引きました。新規 ${newCount}種。`;
    renderCollection();
  }

  for (const button of drawButtons) {
    button.addEventListener("click", () => draw(Number(button.dataset.draw)));
    button.disabled = false;
  }
  window.addEventListener("storage", (event) => {
    if (event.key?.startsWith(storagePrefix) && event.newValue === "1") {
      readCollection();
      renderCollection();
    }
  });
  readCollection();
  renderCollection();
})();
