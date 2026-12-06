/*************************************************
 * VanBerto's — Missão Natal 🎄  ·  game/keyboard.js
 *
 * Acesso total por teclado, sem rato (natal17). Junta-se ao que já existia
 * (setas/Enter nos mapas, no quiz e na dificuldade; P, F e H) e acrescenta:
 *
 *   Esc            fecha o ecrã aberto (Opções, Estatísticas, Álbum, Conquistas, Como jogar,
 *                  Rever erros, Certificado, Mapa…); com o menu ☰ aberto, fecha-o; durante o
 *                  jogo, abre o menu ☰ (que também pausa). Nunca fecha o quiz (tem de se responder).
 *   M              abre/fecha o menu ☰ durante o jogo
 *   Menu ☰         ao abrir, o foco vai para o 1.º botão; ↑ ↓ (e Home/End) percorrem os botões;
 *                  ao fechar, o foco sai do botão para as setas voltarem a mover o VanBerto's
 *   Espaço         ativa o botão focado (o Phaser captura o Espaço para saltar e, sem isto,
 *                  o botão ficava mudo); durante o jogo, sem botão focado, continua a saltar
 *   Tab            fica «preso» dentro do ecrã aberto (dialog) ou do menu ☰ — já não foge
 *                  para botões escondidos por trás
 *   Foco           qualquer ecrã que abra recebe foco no botão principal (se ninguém o tinha)
 *                  e, ao fechar, o foco volta ao botão que o abriu
 *   Foco visível   anel dourado em todos os botões/campos (ver dia-crianca.css, fim do ficheiro)
 *************************************************/

// Ecrãs que Esc pode fechar, do mais «de cima» para o mais «de baixo»
const ESC_CLOSABLE = [
  "optionsOverlay", "statsOverlay", "albumOverlay", "achievementsOverlay", "howOverlay",
  "reviewOverlay", "certificateOverlay", "worldMapOverlay", "mapOverlay",
];
// Ecrãs onde se prende o Tab (dialogs): os de cima + os de fluxo do jogo
const TRAP_OVERLAYS = [
  ...ESC_CLOSABLE, "difficultyOverlay", "mainStoryOverlay", "quizOverlay", "historyOverlay",
  "gameOverOverlay", "winOverlay", "artefactGalleryOverlay",
];

const $ = id => document.getElementById(id);
// «visível»: offsetParent dá null em elementos position:fixed (os ecrãs), por isso usa-se getClientRects
const shown = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
const isOpen = el => !!el && !el.classList.contains("hidden") && shown(el);
const isTyping = t => !!t && t.matches && t.matches("input, textarea, select, [contenteditable='true']");
const focusables = root => Array.from(root.querySelectorAll(
  "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"
)).filter(shown);

function menuPanel() { return $("teacherMenuPanel"); }
function menuIsOpen() { return !!menuPanel() && menuPanel().classList.contains("open"); }
function topOverlay() {
  // o último aberto na ordem do documento fica por cima (todos têm o mesmo z-index)
  const open = TRAP_OVERLAYS.map($).filter(isOpen);
  if (!open.length) return null;
  return open.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[open.length - 1];
}
function inGame() {
  return document.body.classList.contains("game-started") && !isOpen($("startOverlay")) && !!document.querySelector("canvas");
}
function closeButtonOf(overlay) {
  const btns = focusables(overlay).filter(el => el.tagName === "BUTTON");
  return btns.find(b => /^btnClose/.test(b.id))
    || btns.find(b => /^btnCertBack$|^btnBack/.test(b.id))
    || btns.find(b => /^(fechar|voltar|←|✅ entendido|entendido|guardar e fechar)/i.test(b.textContent.trim()));
}

export function initKeyboardAccess() {
  // ── Esc / M ──────────────────────────────────────────────
  window.addEventListener("keydown", e => {
    if (e.defaultPrevented || e.repeat) return;
    const k = e.key;
    if (k !== "Escape" && !(k && k.toLowerCase() === "m" && !e.ctrlKey && !e.metaKey && !e.altKey)) return;
    if (isTyping(e.target)) { if (k === "Escape") e.target.blur(); return; }
    const menuBtn = $("btnTeacherMenu");
    const isM = k !== "Escape";
    if (menuIsOpen()) { e.preventDefault(); menuBtn?.click(); return; }
    if (isM && !inGame()) return;                              // M só abre o menu durante o jogo
    if (!isM) {
      if (isOpen($("quizOverlay"))) return;                    // o quiz tem de ser respondido
      const ov = topOverlay();
      if (ov && ESC_CLOSABLE.includes(ov.id)) {
        const b = closeButtonOf(ov);
        if (b) { e.preventDefault(); b.click(); }
        return;
      }
      if (ov) return;                                          // outros ecrãs (história, game over…) têm o seu fluxo
    } else if (topOverlay()) return;
    if (inGame() && menuBtn && shown(menuBtn)) { e.preventDefault(); menuBtn.click(); }
  });

  // ── Menu ☰: foco ao abrir/fechar + setas ─────────────────
  const panel = menuPanel();
  if (panel) {
    new MutationObserver(() => {
      if (menuIsOpen()) setTimeout(() => focusables(panel).find(b => b.tagName === "BUTTON")?.focus({ preventScroll: true }), 30);
      else if (panel.contains(document.activeElement)) document.activeElement.blur();   // as setas voltam a mover o VanBerto's
    }).observe(panel, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("keydown", e => {
      if (!menuIsOpen() || !["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
      const btns = focusables(panel).filter(b => b.tagName === "BUTTON");
      if (!btns.length) return;
      e.preventDefault();
      let i = btns.indexOf(document.activeElement);
      if (e.key === "Home") i = 0; else if (e.key === "End") i = btns.length - 1;
      else i = i === -1 ? 0 : (i + (e.key === "ArrowDown" ? 1 : -1) + btns.length) % btns.length;
      btns[i].focus({ preventScroll: true });
    });
  }

  // ── Espaço ativa o botão focado ──────────────────────────
  // O Phaser faz preventDefault ao Espaço (para saltar), o que cala os botões. Aqui ativa-se o botão à mão
  // e anula-se o clique nativo do keyup (Firefox), para não disparar duas vezes.
  window.addEventListener("keydown", e => {
    if (e.code !== "Space" || isTyping(e.target)) return;
    const b = e.target && e.target.closest ? e.target.closest("button") : null;
    if (!b || b.disabled) return;
    e.preventDefault();
    if (!e.repeat) b.click();
  }, true);
  window.addEventListener("keyup", e => {
    if (e.code !== "Space" || isTyping(e.target)) return;
    if (e.target && e.target.closest && e.target.closest("button")) e.preventDefault();
  }, true);

  // ── Tab preso dentro do ecrã/menu aberto ─────────────────
  window.addEventListener("keydown", e => {
    if (e.key !== "Tab") return;
    const root = menuIsOpen() ? panel : topOverlay();
    if (!root) return;
    const items = focusables(root);
    if (!items.length) return;
    const i = items.indexOf(document.activeElement);
    if (i === -1) { e.preventDefault(); items[e.shiftKey ? items.length - 1 : 0].focus(); return; }
    if (e.shiftKey && i === 0) { e.preventDefault(); items[items.length - 1].focus(); }
    else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
  });

  // ── Foco automático ao abrir um ecrã; devolver ao fechar ──
  const lastFocus = new Map();       // overlay.id → botão que tinha o foco antes de abrir
  TRAP_OVERLAYS.map($).filter(Boolean).forEach(ov => {
    let wasOpen = isOpen(ov);
    new MutationObserver(() => {
      const open = isOpen(ov);
      if (open === wasOpen) return;
      wasOpen = open;
      if (open) {
        const prev = document.activeElement;
        if (prev && prev !== document.body && !ov.contains(prev)) lastFocus.set(ov.id, prev);
        setTimeout(() => {
          if (!isOpen(ov) || ov.contains(document.activeElement)) return;     // quem abriu já tratou do foco
          const target = ov.querySelector(".btn.primary:not([disabled])") || focusables(ov).find(b => b.tagName === "BUTTON") || focusables(ov)[0];
          target?.focus({ preventScroll: true });
        }, 60);
      } else {
        const back = lastFocus.get(ov.id); lastFocus.delete(ov.id);
        setTimeout(() => {
          if (ov.contains(document.activeElement) || document.activeElement === document.body) {
            if (back && back.isConnected && shown(back) && !topOverlay() && !menuIsOpen()) back.focus({ preventScroll: true });
            else if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
          }
        }, 60);
      }
    }).observe(ov, { attributes: true, attributeFilter: ["class", "style"] });
  });
}
