/* 92 factory — site informativo da loja.
   Estoque ao vivo: função pública site_stock() do banco (mesmo sistema do 92 Factory Control).
   Vitrine: tabela products (editável no painel admin). WhatsApp: settings.whatsapp. */
(function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- dados padrão (usados até o banco responder) ---------- */
  const WA = {
    numero: "5521981342363",
    msg_padrao: "Olá! Vim pelo site da 92 factory e quero agendar uma visita à loja.",
    msg_produto: "Olá! Vim pelo site da 92 factory e queria saber se vocês têm {produto} disponível na loja.",
    msg_estoque: "Olá! Vim pelo site da 92 factory e quero agendar uma visita pra ver o {produto}."
  };
  const CATALOG_DEFAULT = [
    ["Jordan 1 Low Travis Scott Velvet Brown", "tenis", "travis-velvet"], ["Hoodie Valley", "moletons", "hoodie-valley"],
    ["Jordan 4 Black Cat", "tenis", "jordan4-blackcat"], ["Calça Jeans Chrome Hearts", "calcas", "jeans-chrome-hearts"],
    ["New Balance 9060", "tenis", "nb-9060"], ["Jaqueta Varsity Supreme", "jaquetas", "varsity-supreme"],
    ["Jordan 1 Low Travis Scott Pink", "tenis", "travis-pink"], ["Hoodie Denim Tears", "moletons", "hoodie-denim-tears"],
    ["Balenciaga Track", "tenis", "balenciaga-track"], ["T-shirt Valley", "camisetas", "tshirt-valley"],
    ["Golden Goose Super-Star", "tenis", "golden-goose"], ["Manga Longa Chrome Hearts", "camisetas", "longsleeve-chrome-hearts"],
    ["Nike Air Max 95", "tenis", "airmax95"], ["T-shirt Balenciaga", "camisetas", "tshirt-balenciaga"],
    ["Jordan 1 Low Travis Scott Mocha", "tenis", "travis-mocha"], ["Calça Jeans Denim Tears", "calcas", "jeans-denim-tears"],
    ["Jordan 4 Levi's", "tenis", "jordan4-levis"], ["Hoodie Supreme Box Logo", "moletons", "hoodie-supreme"],
    ["On x Loewe Cloudtilt", "tenis", "on-loewe"], ["T-shirt Amiri", "camisetas", "tshirt-amiri"],
    ["On Cloudtilt", "tenis", "on-cloud"], ["Zip Hoodie Enfants Riches Déprimés", "moletons", "zip-erd"],
    ["T-shirt Balenciaga BB", "camisetas", "tshirt-balenciaga-bb"], ["Hoodie Enfants Riches Déprimés", "moletons", "hoodie-erd"]
  ].map(([nome, categoria, f]) => ({ nome, categoria, imagem_url: `img/p/${f}-sm.webp`, imagens: [1, 2, 3].map((i) => `img/p/c/${f}-${i}.webp`) }));
  const CAT = { tenis: "Tênis", moletons: "Moletons", camisetas: "Camisetas", jaquetas: "Jaquetas", calcas: "Calças", acessorios: "Acessórios" };

  /* ---------- rastreamento (visitas e cliques no painel) ---------- */
  const T = (() => {
    const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 36);
    let vid, sid;
    try { vid = localStorage.getItem("nf_vid") || rid(); localStorage.setItem("nf_vid", vid); } catch (e) { vid = rid(); }
    try { sid = sessionStorage.getItem("nf_sid") || rid(); sessionStorage.setItem("nf_sid", sid); } catch (e) { sid = rid(); }
    const qs = new URLSearchParams(location.search);
    const device = /Mobi|Android|iPhone/i.test(navigator.userAgent) || innerWidth < 640 ? "mobile" : innerWidth < 1024 ? "tablet" : "desktop";
    const ref = document.referrer || "";
    let source = qs.get("utm_source");
    if (!source) {
      let host = "";
      try { host = ref ? new URL(ref).hostname : ""; } catch (e) {}
      if (!host || host === location.hostname) source = "direto";
      else if (/instagram/.test(host)) source = "instagram";
      else if (/tiktok/.test(host)) source = "tiktok";
      else if (/google\./.test(host)) source = "google";
      else if (/facebook|fb\./.test(host)) source = "facebook";
      else if (/whatsapp|wa\.me/.test(host)) source = "whatsapp";
      else source = host.replace(/^www\./, "");
    }
    try {
      if (qs.get("utm_source")) sessionStorage.setItem("nf_src", source);
      else if (sessionStorage.getItem("nf_src")) source = sessionStorage.getItem("nf_src");
    } catch (e) {}
    const ctx = { visitor_id: vid, session_id: sid, path: location.pathname, referrer: ref.slice(0, 500) || null, source: (source || "direto").slice(0, 80), utm_medium: qs.get("utm_medium"), utm_campaign: qs.get("utm_campaign"), device };
    return {
      track(type, label) {
        if (!window.NF) return;
        NF.db.insert("events", [Object.assign({ type, label: label ? String(label).slice(0, 200) : null }, ctx)]).catch(() => {});
      }
    };
  })();

  /* ---------- WhatsApp ---------- */
  const waLink = (msg) => `https://wa.me/${WA.numero.replace(/\D/g, "")}?text=${encodeURIComponent(msg || WA.msg_padrao)}`;
  const fmtPhone = (n) => {
    const d = String(n).replace(/\D/g, "").replace(/^55/, "");
    return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : n;
  };
  function bindWA(root = document) {
    $$("[data-wa]", root).forEach((a) => {
      if (!a.dataset.msg) a.href = waLink();
      else a.href = waLink(a.dataset.msg);
      if (!a._wa) { a._wa = true; a.addEventListener("click", () => T.track("wa_click", a.dataset.wa)); }
    });
    $$(".js-phone").forEach((el) => (el.textContent = fmtPhone(WA.numero)));
  }

  /* ---------- cartões de produto ---------- */
  const isCut = (u) => /-sf\.png(\?|$)/i.test(u || "");
  const isStudio = (u) => /\/img\/estoque\/.+\.webp$/i.test(u || "");
  function media(photos, alt, cover) {
    const list = (photos || []).filter(Boolean);
    // fotos tratadas da loja (img/estoque): preenchem o card inteiro
    if (list.length && list.every(isStudio)) cover = true;
    const photoMode = !cover && list.length && !list.every(isCut);
    if (!list.length) return `<div class="card__media"><div class="noise"></div></div>`;
    const imgs = list.map((u, i) => `<img ${i ? "data-src" : "src"}="${esc(u)}" alt="${esc(alt)}${i ? " — foto " + (i + 1) : ""}" loading="lazy" draggable="false" class="${i ? "" : "on"}">`).join("");
    const nav = list.length > 1 ? `<div class="card__nav"><button type="button" data-step="-1" aria-label="Foto anterior">‹</button><button type="button" data-step="1" aria-label="Próxima foto">›</button></div><div class="card__dots">${list.map((_, i) => `<button type="button" class="${i ? "" : "on"}" data-i="${i}" aria-label="Foto ${i + 1}"></button>`).join("")}</div>` : "";
    return `<div class="card__media${cover ? " card__media--cover" : photoMode ? " card__media--photo" : ""}" data-car>${cover || photoMode ? "" : '<div class="noise"></div>'}${imgs}${nav}</div>`;
  }
  function bindCarousels(root) {
    $$("[data-car]", root).forEach((c) => {
      const imgs = $$("img", c), dots = $$(".card__dots button", c);
      if (imgs.length < 2) return;
      let i = 0;
      const load = (k) => { const im = imgs[(k + imgs.length) % imgs.length]; if (im.dataset.src) { im.loading = "eager"; im.src = im.dataset.src; delete im.dataset.src; } };
      const go = (n) => { i = (n + imgs.length) % imgs.length; load(i); load(i + 1); imgs.forEach((im, k) => im.classList.toggle("on", k === i)); dots.forEach((d, k) => d.classList.toggle("on", k === i)); };
      dots.forEach((d) => d.addEventListener("click", (e) => { e.stopPropagation(); go(+d.dataset.i); }));
      $$("[data-step]", c).forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); go(i + +b.dataset.step); }));
      let sx = null;
      c.addEventListener("touchstart", (e) => (sx = e.touches[0].clientX), { passive: true });
      c.addEventListener("touchend", (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 35) go(i + (dx < 0 ? 1 : -1)); sx = null; });
    });
  }

  /* ---------- carrossel em tela cheia (clique no produto) ---------- */
  const LB = { el: null, photos: [], i: 0, last: null };
  function lbBuild() {
    const el = document.createElement("div");
    el.className = "lb"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Fotos do produto"); el.hidden = true;
    el.innerHTML = `<div class="lb__backdrop" data-close></div>
      <div class="lb__panel">
        <button type="button" class="lb__close" data-close aria-label="Fechar">×</button>
        <div class="lb__stage">
          <div class="lb__track"></div>
          <button type="button" class="lb__arrow lb__arrow--prev" data-step="-1" aria-label="Foto anterior">‹</button>
          <button type="button" class="lb__arrow lb__arrow--next" data-step="1" aria-label="Próxima foto">›</button>
          <span class="lb__count"></span>
        </div>
        <div class="lb__thumbs"></div>
        <div class="lb__info"><div><h3 class="lb__name"></h3><p class="lb__meta"></p></div><a class="btn btn--orange lb__cta" data-wa="lightbox" href="#" target="_blank" rel="noopener"><svg class="i"><use href="#i-wa"/></svg>Agendar pra ver</a></div>
      </div>`;
    document.body.appendChild(el);
    $$("[data-close]", el).forEach((b) => b.addEventListener("click", lbClose));
    $$("[data-step]", el).forEach((b) => b.addEventListener("click", () => lbGo(LB.i + +b.dataset.step)));
    let sx = null;
    const st = $(".lb__stage", el);
    st.addEventListener("touchstart", (e) => (sx = e.touches[0].clientX), { passive: true });
    st.addEventListener("touchend", (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) lbGo(LB.i + (dx < 0 ? 1 : -1)); sx = null; });
    document.addEventListener("keydown", (e) => { if (el.hidden) return; if (e.key === "Escape") lbClose(); if (e.key === "ArrowRight") lbGo(LB.i + 1); if (e.key === "ArrowLeft") lbGo(LB.i - 1); });
    return el;
  }
  function lbOpen({ photos, name, meta, msg, label, kind, start = 0 }) {
    const list = (photos || []).filter(Boolean);
    if (!list.length) return;
    const el = LB.el || (LB.el = lbBuild());
    LB.photos = list; LB.last = document.activeElement;
    $(".lb__track", el).innerHTML = list.map((u, k) => `<img data-src="${esc(u)}" alt="${esc(name)} — foto ${k + 1}" draggable="false">`).join("");
    $(".lb__thumbs", el).innerHTML = list.length > 1 ? list.map((u, k) => `<button type="button" data-i="${k}" aria-label="Foto ${k + 1}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join("") : "";
    $$(".lb__thumbs button", el).forEach((b) => b.addEventListener("click", () => lbGo(+b.dataset.i)));
    $(".lb__name", el).textContent = name; $(".lb__meta", el).textContent = meta || "";
    const cta = $(".lb__cta", el); cta.dataset.msg = msg || ""; cta.dataset.p = label || name;
    cta.lastChild.textContent = kind === "vitrine" ? "Perguntar disponibilidade" : "Agendar pra ver";
    el.classList.toggle("lb--single", list.length < 2);
    bindWA(el);
    el.hidden = false; document.documentElement.classList.add("lb-open");
    requestAnimationFrame(() => el.classList.add("on"));
    lbGo(start);
    $(".lb__close", el).focus({ preventScroll: true });
    T.track("product_click", "fotos: " + name);
  }
  function lbGo(n) {
    const el = LB.el, imgs = $$(".lb__track img", el), n2 = imgs.length;
    LB.i = (n + n2) % n2;
    [LB.i, LB.i + 1, LB.i - 1].forEach((k) => { const im = imgs[(k + n2) % n2]; if (im && im.dataset.src) { im.src = im.dataset.src; delete im.dataset.src; } });
    imgs.forEach((im, k) => im.classList.toggle("on", k === LB.i));
    $$(".lb__thumbs button", el).forEach((b, k) => { b.classList.toggle("on", k === LB.i); if (k === LB.i) b.scrollIntoView({ block: "nearest", inline: "center" }); });
    $(".lb__count", el).textContent = n2 > 1 ? `${LB.i + 1} / ${n2}` : "";
  }
  function lbClose() {
    const el = LB.el; if (!el || el.hidden) return;
    el.classList.remove("on"); document.documentElement.classList.remove("lb-open");
    setTimeout(() => (el.hidden = true), 250);
    LB.last && LB.last.focus && LB.last.focus({ preventScroll: true });
  }
  function bindOpen(root, items, toArgs) {
    $$("[data-open]", root).forEach((m) => {
      m.setAttribute("role", "button"); m.tabIndex = 0; m.setAttribute("aria-label", "Ver fotos");
      const go = (e) => { if (e.target.closest(".card__dots button, .card__nav button")) return; const p = items[+m.dataset.open]; const cur = $$("img", m).findIndex((im) => im.classList.contains("on")); lbOpen({ ...toArgs(p), start: Math.max(0, cur) }); };
      m.addEventListener("click", go);
      m.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(e); } });
    });
  }

  /* ---------- estoque ao vivo ---------- */
  const ST = { items: [], cat: "all", size: "all", all: false };
  // Nome limpo pro site: sem cor e sem modelo ("Air Force 1 Nocta rosa" -> "Air Force 1 Nocta")
  const COLOR = "branc[oa]s?|pret[oa]s?|rosa|rox[oa]|amarel[oa]|vinho|vermelh[oa]|azul|cinza|verde|marrom|bege|laranja|lilás|lilas|dourad[oa]|prata|creme|off[ -]?white|nude|caramelo|grafite|chumbo|areia";
  const MODEL = "tradicional|de tiras|cl[aá]ssic[oa]";
  const cleanName = (n) => String(n || "")
    .replace(new RegExp(`\\b(?:${COLOR})(?:\\s+(?:e|com|/)\\s+(?:${COLOR}))*\\b`, "gi"), " ")
    .replace(new RegExp(`\\b(?:${MODEL})\\b`, "gi"), " ")
    .replace(/\s+x\s*$/i, "").replace(/\s{2,}/g, " ").trim() || n;
  const sizeSort = (a, b) => (parseFloat(a) || 999) - (parseFloat(b) || 999) || String(a).localeCompare(String(b));
  function stockLabel(p) { return [p.name, p.color, p.size ? "tam. " + p.size : ""].filter(Boolean).join(" · "); }
  function renderStockFilters() {
    const cats = [...new Set(ST.items.map((p) => p.category || "Outros"))];
    const sizes = [...new Set(ST.items.map((p) => p.size).filter(Boolean))].sort(sizeSort);
    const el = $("#stockFilters");
    const chip = (k, v, label, n) => `<button type="button" class="chip${ST[k] === v ? " on" : ""}" data-k="${k}" data-v="${esc(v)}">${esc(label)}${n != null ? `<small>${n}</small>` : ""}</button>`;
    let html = chip("cat", "all", "Tudo", ST.items.length);
    if (cats.length > 1) html += cats.map((c) => chip("cat", c, c, ST.items.filter((p) => (p.category || "Outros") === c).length)).join("");
    if (sizes.length) html += `<span class="filters__sep" aria-hidden="true"></span>` + chip("size", "all", "Todos os tamanhos") + sizes.map((s) => chip("size", s, "Tam. " + s)).join("");
    el.innerHTML = html;
    $$(".chip", el).forEach((b) => b.addEventListener("click", () => { ST[b.dataset.k] = b.dataset.v; ST.all = false; renderStockFilters(); renderStock(); }));
  }
  function renderStock() {
    let list = ST.items.filter((p) => (ST.cat === "all" || (p.category || "Outros") === ST.cat) && (ST.size === "all" || p.size === ST.size));
    const g = $("#stockGrid");
    const full = list;
    if (!ST.all) list = list.slice(0, 12);
    if (!list.length) { g.innerHTML = `<div class="empty">Nenhuma peça com esse filtro agora. <a data-wa="estoque-vazio" href="#" target="_blank" rel="noopener">Pergunte no WhatsApp</a>.</div>`; bindWA(g); return; }
    g.innerHTML = list.map((p, k) => `
      <article class="card rv">
        ${media(p.photos, cleanName(p.name)).replace("data-car", `data-car data-open="${k}"`)}
        <div class="card__body">
          <h3 class="card__name">${esc(cleanName(p.name))}</h3>
          <div class="card__meta">${p.size ? `<span class="tag tag--size">Tam. ${esc(p.size)}</span>` : ""}${p.qty > 1 ? `<span class="tag">${p.qty} unid.</span>` : ""}</div>
          <div class="card__go"><a data-wa="estoque" data-p="${esc(p.name)}" data-msg="${esc(WA.msg_estoque.replace("{produto}", stockLabel(p)))}" href="#" target="_blank" rel="noopener"><svg class="i"><use href="#i-wa"/></svg>Agendar pra ver</a></div>
        </div>
      </article>`).join("") + (full.length > list.length ? `<div class="more" style="grid-column:1/-1"><button type="button" class="btn btn--line" id="stockMore">Ver todo o estoque (${full.length} peças)</button></div>` : "");
    $("#stockMore") && $("#stockMore").addEventListener("click", () => { ST.all = true; renderStock(); });
    g.querySelector(".card__media") && $$(".card__media", g).forEach((m) => m.querySelector(".pill") || m.insertAdjacentHTML("afterbegin", '<span class="pill pill--light">Na loja</span>'));
    bindCarousels(g); bindWA(g); reveal(g);
    bindOpen(g, list, (p) => ({ photos: p.photos, name: cleanName(p.name), meta: p.size ? "Tam. " + p.size + " · na loja" : "Na loja", msg: WA.msg_estoque.replace("{produto}", stockLabel(p)), label: p.name }));
    $$(".card__go a", g).forEach((a) => a.addEventListener("click", () => T.track("product_click", a.dataset.p)));
  }
  function renderFacts() {
    const units = ST.items.reduce((a, p) => a + (Number(p.qty) || 0), 0);
    const sizes = new Set(ST.items.map((p) => p.size).filter(Boolean)).size;
    if ($("#factCount")) $("#factCount").textContent = units || "—";
    if ($("#factSizes")) $("#factSizes").textContent = sizes || "—";
  }

  /* ---------- hero: peças do estoque passando ---------- */
  let heroTimer = null;
  function renderHero(items) {
    const box = $("#heroSlides");
    const slides = items.filter((p) => p.img).slice(0, 10);
    if (!slides.length) return;
    box.innerHTML = slides.map((p, i) => `<img src="${esc(p.img)}" alt="" class="${p.cover ? "cover " : !isCut(p.img) ? "photo " : ""}${i ? "" : "on"}" ${i > 1 ? 'loading="lazy"' : ""}>`).join("");
    const imgs = $$("img", box);
    // sem versão vertical da foto: usa a quadrada
    imgs.forEach((im) => { im.onerror = () => { im.onerror = null; if (/-v\.webp$/.test(im.src)) im.src = im.src.replace(/-v\.webp$/, ".webp"); }; });
    let i = 0;
    const show = (n) => { i = n % slides.length; imgs.forEach((im, k) => im.classList.toggle("on", k === i)); $("#heroName").textContent = slides[i].name; $("#heroMeta").textContent = slides[i].meta; };
    show(0);
    clearInterval(heroTimer);
    if (slides.length > 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches) heroTimer = setInterval(() => show(i + 1), 2800);
  }

  /* ---------- vitrine (peças que trabalhamos) ---------- */
  const CT = { items: CATALOG_DEFAULT, cat: "all", all: false };
  function renderCatalog() {
    const cats = [...new Set(CT.items.map((p) => p.categoria))].filter((c) => CAT[c]);
    const f = $("#catFilters");
    f.innerHTML = [["all", "Tudo"]].concat(cats.map((c) => [c, CAT[c]])).map(([v, l]) => `<button type="button" class="chip${CT.cat === v ? " on" : ""}" data-v="${v}">${l}</button>`).join("");
    $$(".chip", f).forEach((b) => b.addEventListener("click", () => { CT.cat = b.dataset.v; CT.all = false; renderCatalog(); }));
    const list = CT.items.filter((p) => CT.cat === "all" || p.categoria === CT.cat);
    const shown = CT.all ? list : list.slice(0, 12);
    const g = $("#catGrid");
    g.innerHTML = shown.map((p, k) => {
      const photos = (p.imagens && p.imagens.length ? p.imagens : [p.imagem_url]).filter(Boolean);
      return `<article class="card rv">
        ${media(photos, p.nome, true).replace("data-car", `data-car data-open="${k}"`)}
        <div class="card__body">
          <h3 class="card__name">${esc(p.nome)}</h3>
          <div class="card__meta"><span class="tag">${esc(CAT[p.categoria] || "Peça")}</span></div>
          <div class="card__go"><a data-wa="vitrine" data-p="${esc(p.nome)}" data-msg="${esc(WA.msg_produto.replace("{produto}", p.nome))}" href="#" target="_blank" rel="noopener"><svg class="i"><use href="#i-wa"/></svg>Perguntar disponibilidade</a></div>
        </div></article>`;
    }).join("") + (list.length > shown.length ? `<div class="more" style="grid-column:1/-1"><button type="button" class="btn btn--line" id="catMore">Ver todas as ${list.length} peças</button></div>` : "");
    $("#catMore") && $("#catMore").addEventListener("click", () => { CT.all = true; renderCatalog(); });
    bindCarousels(g); bindWA(g); reveal(g);
    bindOpen(g, shown, (p) => ({ photos: (p.imagens && p.imagens.length ? p.imagens : [p.imagem_url]), name: p.nome, meta: CAT[p.categoria] || "", msg: WA.msg_produto.replace("{produto}", p.nome), label: p.nome, kind: "vitrine" }));
    $$(".card__go a", g).forEach((a) => a.addEventListener("click", () => T.track("product_click", a.dataset.p)));
  }

  /* ---------- interface ---------- */
  let io = null;
  function reveal(root = document) {
    const els = $$(".rv:not(.in)", root);
    if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
    io = io || new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    els.forEach((e) => io.observe(e));
  }
  function ui() {
    const h = $("#header");
    const onScroll = () => h.classList.toggle("is-scrolled", scrollY > 8);
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
    const b = $("#burger"), nav = $("#nav");
    b.addEventListener("click", () => { const o = !nav.classList.contains("open"); nav.classList.toggle("open", o); b.setAttribute("aria-expanded", o); document.body.style.overflow = o ? "hidden" : ""; });
    $$("a", nav).forEach((a) => a.addEventListener("click", () => { nav.classList.remove("open"); b.setAttribute("aria-expanded", "false"); document.body.style.overflow = ""; }));
    $("#year").textContent = new Date().getFullYear();
    $$(".section .sec-head, .info__item, .store__list li, .steps li, .faq details, .where__map").forEach((e) => e.classList.add("rv"));
    reveal();
  }

  /* ---------- banco ---------- */
  async function load() {
    if (!window.NF) return;
    const [settings, products, stock] = await Promise.allSettled([
      NF.db.select("settings", "select=key,value&key=in.(whatsapp,geral)"),
      NF.db.select("products", "select=nome,categoria,imagem_url,imagens,ordem&ativo=eq.true&order=ordem.asc,created_at.asc"),
      NF.db.rpc("site_stock")
    ]);
    if (settings.status === "fulfilled") (settings.value || []).forEach((s) => {
      if (s.key === "whatsapp" && s.value) Object.assign(WA, Object.fromEntries(Object.entries(s.value).filter(([, v]) => v)));
      if (s.key === "geral" && s.value && s.value.instagram) $$('a[href*="instagram.com"]').forEach((a) => (a.href = s.value.instagram));
    });
    if (!WA.msg_estoque) WA.msg_estoque = "Olá! Vim pelo site da 92 factory e quero agendar uma visita pra ver o {produto}.";
    if (products.status === "fulfilled" && products.value && products.value.length) CT.items = products.value;
    if (stock.status === "fulfilled" && Array.isArray(stock.value)) {
      ST.items = stock.value.map((p) => ({ ...p, photos: (p.photos || []).filter(Boolean) }));
      stockSig = JSON.stringify(stock.value.map((p) => [p.id, p.qty, (p.photos || []).join("|")]));
      if (!ST.items.length) $("#stockGrid").innerHTML = `<div class="empty">O estoque está sendo atualizado. <a data-wa="estoque-vazio" href="#" target="_blank" rel="noopener">Chama no WhatsApp</a> pra saber o que tem na loja.</div>`;
      else { renderStockFilters(); renderStock(); }
    } else {
      $("#stockGrid").innerHTML = `<div class="empty">Não foi possível carregar o estoque agora. <a data-wa="estoque-erro" href="#" target="_blank" rel="noopener">Chama no WhatsApp</a> que a gente te fala o que tem na loja.</div>`;
    }
    renderFacts(); renderCatalog(); bindWA();
    const heroItems = ST.items.filter((p) => p.photos.length).map((p) => ({ img: isStudio(p.photos[0]) ? p.photos[0].replace(/-(\d+)\.webp$/, "-$1-v.webp") : p.photos[0], cover: isStudio(p.photos[0]), name: cleanName(p.name), meta: p.size ? "Tam. " + p.size : "Na loja" }));
    renderHero(heroItems.length ? heroItems : CT.items.slice(0, 6).map((p) => ({ img: (p.imagens && p.imagens[0]) || p.imagem_url, name: p.nome, meta: CAT[p.categoria] || "", cover: true })));
  }

  /* estoque ligado ao Control: confere de novo a cada 30 s e ao voltar pra aba */
  let stockSig = "";
  async function refreshStock() {
    if (!window.NF || document.hidden) return;
    try {
      const fresh = await NF.db.rpc("site_stock");
      if (!Array.isArray(fresh)) return;
      const sig = JSON.stringify(fresh.map((p) => [p.id, p.qty, (p.photos || []).join("|")]));
      if (sig === stockSig) return;
      const first = !stockSig; stockSig = sig;
      if (first) return;
      ST.items = fresh.map((p) => ({ ...p, photos: (p.photos || []).filter(Boolean) }));
      if (!ST.items.length) { $("#stockFilters").innerHTML = ""; $("#stockGrid").innerHTML = `<div class="empty">O estoque está sendo atualizado. <a data-wa="estoque-vazio" href="#" target="_blank" rel="noopener">Chama no WhatsApp</a> pra saber o que tem na loja.</div>`; bindWA($("#stockGrid")); }
      else { if (ST.size !== "all" && !ST.items.some((p) => p.size === ST.size)) ST.size = "all"; renderStockFilters(); renderStock(); $$("#stockGrid .rv").forEach((e) => e.classList.add("in")); }
      renderFacts();
    } catch (e) {}
  }
  setInterval(refreshStock, 30000);
  document.addEventListener("visibilitychange", refreshStock);

  ui(); bindWA(); renderCatalog();
  renderHero(CATALOG_DEFAULT.slice(0, 6).map((p) => ({ img: p.imagens[0], name: p.nome, meta: CAT[p.categoria], cover: true })));
  T.track("pageview");
  load();
})();
