/*************************************************
 * VanBerto's — Missão Natal 🎄  ·  game/blocks.js
 *
 * Blocos "?" e tijolos para dar CABEÇADAS (tipo Super Mário) e plataformas
 * extra. São gerados no fim do loadLevel() a partir dos dados do nível:
 * só se colocam em sítios livres (sem tocar em plataformas, canos,
 * trampolins, itens, spawn, porta ou letreiro) e a posição é sempre a mesma
 * para o mesmo nível (gerador pseudo-aleatório com semente).
 *
 * Os blocos vivem no grupo "platforms": por isso colidem com o jogador e
 * com os vilões, são limpos quando o nível/arena é reconstruído e ficam
 * escondidos nas salas secretas, sem mexer nesses sistemas.
 *************************************************/

import { platforms, itemsGroup, player, powered, starPower, lives, set_lives, getMaxLives, score, set_score, scoreText, set__hudDirty, difficulty } from "./state.js?v=20261207natal22";
import { showFloat } from "./feedback.js?v=20261207natal22";
import { makePlatformTextureThemed } from "../textures.js?v=20261207natal22";
import { ensureAudio, SFX, beep } from "../audio.js?v=20261207natal22";
import { THEMES } from "../data-levels.js?v=20261207natal22";
import { onHitMalware } from "./items.js?v=20261207natal22";
import { updateHearts } from "./level.js?v=20261207natal22";
import { loadNamespace, saveNamespace } from "../storage.js?v=20261207natal22";
import { addExtraObstacles, clearHazards, getBeltX } from "./hazards.js?v=20261207natal22";

const BLOCK = 40;
let windVx = 0;
const KEY_GOAL = 100;                 // 100 flocos de neve ❄️ = +1 vida (como as 100 moedas do Super Mário)
let keyData = null;                   // { count, taken: { nivel: [ids] } }  (guardado)
let keyText = null;
let curIdx = 0;
const keyList = [];
function loadKeys() { if (!keyData) { keyData = loadNamespace("keys", { count: 0, taken: {} }); keyData.taken = keyData.taken || {}; keyData.count = keyData.count || 0; } return keyData; }
function saveKeys() { try { saveNamespace("keys", keyData); } catch (e) {} }
function takenSet() { const k = loadKeys(); return (k.taken[curIdx] = k.taken[curIdx] || []); }
/** Chamado quando se recomeça o jogo / se apaga o progresso. */
export function resetKeys() { keyData = { count: 0, taken: {} }; saveKeys(); updateKeyHud(); }
function ensureKeyHud(scene) {
  loadKeys();
  if (!keyText || !keyText.scene || !keyText.active) {
    keyText = scene.add.text(150, 32, "", { fontFamily: "Nunito, system-ui, sans-serif", fontSize: "14px", fontStyle: "900", color: "#ffe14d", stroke: "#1e1b4b", strokeThickness: 5 }).setScrollFactor(0).setDepth(100);
  }
  updateKeyHud();
}
function updateKeyHud() {
  if (!keyText || !keyText.active) return;
  keyText.setText(`❄️ ${loadKeys().count}/${KEY_GOAL}`);
  if (scoreText && scoreText.active) keyText.setPosition(scoreText.x + scoreText.displayWidth + 10, scoreText.y);
}
/** Soma n flocos de neve (+10 pontos cada). Aos 100: +1 vida (ou pontos extra se já tiveres o máximo). */
function addKeys(scene, n, x, y) {
  const k = loadKeys();
  k.count += n;
  addPoints(10 * n);
  ensureAudio(); SFX.coin();
  if (k.count >= KEY_GOAL) {
    k.count -= KEY_GOAL;
    const px = player ? player.x : x, py = player ? player.y : y;
    if (lives < getMaxLives()) {
      set_lives(lives + 1); updateHearts(); SFX.life();
      showFloat(scene, px, py - 100, "❄️ 100 flocos! +1 vida ❤️", "#1e1b4b");
    } else {
      addPoints(500);
      showFloat(scene, px, py - 100, "❄️ 100 flocos! +500 pontos", "#1e1b4b");
    }
  }
  saveKeys(); updateKeyHud();
}
let obstacleTimer = null;
const beams = [];
const winds = [];
/** Empurrão do vento (px/s) a somar à velocidade do jogador; 0 fora das zonas de vento. */
export function getWindX() { return windVx + getBeltX(); }

function startCrumble(scene, pl) {
  if (pl.getData("crumbling")) return;
  pl.setData("crumbling", true);
  const ox = pl.x, oy = pl.y;
  scene.tweens.add({ targets: pl, x: ox + 3, duration: 55, yoyo: true, repeat: 7, onComplete: () => { pl.x = ox; } });
  ensureAudio(); beep({ freq: 180, dur: 0.1, type: "triangle", vol: 0.05, slideTo: 120 });
  scene.time.delayedCall(650, () => {
    if (!pl.active) return;
    pl.body.checkCollision.none = true;
    scene.tweens.add({ targets: pl, y: oy + 240, alpha: 0, duration: 600, ease: "Quad.easeIn",
      onComplete: () => {
        scene.time.delayedCall(2600, () => {
          if (!pl.active) return;
          pl.x = ox; pl.y = oy; pl.alpha = 1; pl.body.checkCollision.none = false;
          pl.body.checkCollision.left = false; pl.body.checkCollision.right = false;
          pl.setData("crumbling", false);
        });
      } });
  });
}

function firewallPhase(now) {
  // período e janela ligada dependem da dificuldade
  const on = difficulty === "extremo" ? 2300 : difficulty === "dificil" ? 1900 : 1500;
  const off = difficulty === "extremo" ? 1200 : difficulty === "dificil" ? 1600 : 2100;
  const t = now % (on + off);
  if (t < on) return "on";
  return t > on + off - 450 ? "warn" : "off";
}

function tickObstacles(scene) {
  if (!scene || !scene.sys || !scene.sys.isActive || !player || !player.body) return;
  const now = scene.time.now;
  const ph = firewallPhase(now);
  const pb = player.body;
  for (const b of beams) {
    if (!b.active || !b.visible) continue;
    const warn = ph === "warn";
    b.setAlpha(ph === "on" ? 0.95 : warn ? (Math.floor(now / 90) % 2 ? 0.45 : 0.12) : 0.07);
    if (ph === "on" && !starPower) {
      const bx = b.x - 9, bw = 18, by = b.y - b.displayHeight / 2, bh = b.displayHeight;
      if (pb.right > bx && pb.left < bx + bw && pb.bottom > by && pb.top < by + bh) onHitMalware(player, b);
    }
  }
  updateKeyHud();
  if (!scene.physics.world.isPaused) {
    for (let i = keyList.length - 1; i >= 0; i--) {
      const kk = keyList[i];
      if (!kk.active || !kk.visible) continue;
      if (pb.right > kk.x - 14 && pb.left < kk.x + 14 && pb.bottom > kk.y - 15 && pb.top < kk.y + 15) {
        const id = kk.getData("kid"); const t = takenSet(); if (id && !t.includes(id)) t.push(id);
        keyList.splice(i, 1);
        scene.tweens.add({ targets: kk, y: kk.y - 24, alpha: 0, scale: 1.4, duration: 220, onComplete: () => kk.destroy() });
        addKeys(scene, 1, kk.x, kk.y);
      }
    }
  }
  let wx = 0;
  for (const w of winds) {
    if (!w.marker.active || !w.marker.visible) { if (w.emitter) w.emitter.stop(); continue; }
    if (w.emitter && !w.emitter.emitting) w.emitter.start();
    if (pb.right > w.l && pb.left < w.r && pb.bottom > w.t && pb.top < w.b) wx += w.dir * 120;
  }
  windVx = wx;
}

function clearObstacles(scene) {
  if (obstacleTimer) { obstacleTimer.remove(false); obstacleTimer = null; }
  beams.length = 0;
  keyList.length = 0;
  winds.forEach(w => { if (w.emitter) w.emitter.destroy(); });
  winds.length = 0;
  windVx = 0;
  clearHazards(scene);
}
let brickHintShown = false;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ===== Texturas (desenhadas em canvas, 40×40) — tema de Natal =====
function makeObstacleTextures(scene) {
  if (scene.textures.exists("fw_beam")) return;
  const mk = (key, w, h, draw) => {
    const t = scene.textures.createCanvas(key, w, h);
    draw(t.getContext());
    t.refresh();
  };
  mk("fw_beam", 26, 140, c => {            // fio de luzinhas de Natal «em curto-circuito»: brilho dourado + lâmpadas coloridas
    const g = c.createLinearGradient(0, 0, 26, 0);
    g.addColorStop(0, "rgba(255,210,63,0)"); g.addColorStop(0.5, "rgba(255,226,120,0.95)"); g.addColorStop(1, "rgba(255,210,63,0)");
    c.fillStyle = g; c.fillRect(0, 0, 26, 140);
    c.fillStyle = "#1e1b4b"; c.fillRect(11, 0, 4, 140);                       // fio
    const cols = ["#ff3b30", "#34c759", "#ffd60a", "#4aa8ff"];
    for (let i = 0; i < 9; i++) {
      const y = 8 + i * 15, col = cols[i % 4];
      c.fillStyle = "#1e1b4b"; c.beginPath(); c.arc(13, y, 7.5, 0, 7); c.fill();
      c.fillStyle = col;        c.beginPath(); c.arc(13, y, 5.6, 0, 7); c.fill();
      c.fillStyle = "rgba(255,255,255,0.85)"; c.beginPath(); c.arc(11, y - 2, 1.8, 0, 7); c.fill();
    }
  });
  mk("fw_post", 34, 22, c => {             // base: caixinha de prenda vermelha com laço dourado
    c.fillStyle = "#1e1b4b"; c.fillRect(0, 4, 34, 18);
    c.fillStyle = "#e53935"; c.fillRect(2, 6, 30, 14);
    c.fillStyle = "#ffd23f"; c.fillRect(14, 4, 6, 18);
    c.fillStyle = "#1e1b4b"; c.fillRect(10, 0, 14, 5);
    c.fillStyle = "#ffd23f"; c.fillRect(11, 1, 12, 3);
  });
  mk("crumble", 140, 22, c => {            // plataforma de gelo fino (gretada)
    c.fillStyle = "#1e1b4b"; c.fillRect(0, 0, 140, 22);
    c.fillStyle = "#a9defa"; c.fillRect(2, 2, 136, 18);
    c.fillStyle = "#e9f8ff"; c.fillRect(2, 2, 136, 5);
    c.fillStyle = "rgba(255,255,255,0.55)"; [[14, 11, 18], [70, 13, 26], [108, 10, 14]].forEach(([x, y, w]) => c.fillRect(x, y, w, 2));
    c.strokeStyle = "#1e1b4b"; c.lineWidth = 2;
    [[22, 2, 30, 20], [58, 2, 46, 20], [92, 2, 82, 20], [112, 2, 124, 20]].forEach(([x1, y1, x2, y2]) => {
      c.beginPath(); c.moveTo(x1, y1); c.lineTo((x1 + x2) / 2 + 5, 11); c.lineTo(x2, y2); c.stroke();
    });
  });
}

function makeKeyTexture(scene) {          // floco de neve colecionável (a «moeda» do Natal)
  if (scene.textures.exists("key_item")) return;
  const t = scene.textures.createCanvas("key_item", 34, 34);
  const c = t.getContext();
  c.lineCap = "round"; c.translate(17, 17);
  const arms = (w, col) => {
    c.strokeStyle = col; c.lineWidth = w;
    for (let i = 0; i < 6; i++) {
      c.save(); c.rotate(i * Math.PI / 3);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -14); c.moveTo(0, -8); c.lineTo(-4.5, -12.5); c.moveTo(0, -8); c.lineTo(4.5, -12.5); c.stroke();
      c.restore();
    }
  };
  arms(6.2, "#1e1b4b");                    // contorno marinho
  arms(3, "#bfeaff");                      // miolo azul-gelo
  c.fillStyle = "#1e1b4b"; c.beginPath(); c.arc(0, 0, 4.4, 0, 7); c.fill();
  c.fillStyle = "#ffffff"; c.beginPath(); c.arc(0, 0, 2.6, 0, 7); c.fill();
  t.refresh();
}

function makeBlockTextures(scene) {
  if (scene.textures.exists("blk_q")) return;
  const mk = (key, draw) => {
    const t = scene.textures.createCanvas(key, BLOCK, BLOCK);
    draw(t.getContext());
    t.refresh();
  };
  const qmark = (c, fill, stroke) => {
    c.font = "900 24px Nunito, Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    c.lineWidth = 4; c.lineJoin = "round"; c.strokeStyle = stroke; c.strokeText("?", 20, 22);
    c.fillStyle = fill; c.fillText("?", 20, 22);
  };
  mk("blk_q", c => {                       // presente de Natal «?»
    c.fillStyle = "#1e1b4b"; c.fillRect(0, 0, 40, 40);
    c.fillStyle = "#e53935"; c.fillRect(2, 2, 36, 36);
    c.fillStyle = "#ff8a80"; c.fillRect(3, 3, 34, 5);
    c.fillStyle = "#ffd23f"; c.fillRect(17, 2, 6, 36); c.fillRect(2, 17, 36, 6);   // fitas
    c.fillStyle = "#1e1b4b"; c.fillRect(17, 2, 1, 36); c.fillRect(22, 2, 1, 36);
    qmark(c, "#ffffff", "#7d0d16");
  });
  mk("blk_brick", c => {                   // bloco de gelo
    c.fillStyle = "#1e3a5f"; c.fillRect(0, 0, 40, 40);
    c.fillStyle = "#9fd8f5";
    [[1, 1, 18, 8], [21, 1, 18, 8], [1, 11, 8, 8], [11, 11, 18, 8], [31, 11, 8, 8],
     [1, 21, 18, 8], [21, 21, 18, 8], [1, 31, 8, 8], [11, 31, 18, 8], [31, 31, 8, 8]]
      .forEach(([x, y, w, h]) => c.fillRect(x, y, w, h));
    c.fillStyle = "rgba(255,255,255,0.6)";
    [[1, 1, 18, 2], [21, 1, 18, 2], [11, 11, 18, 2], [1, 21, 18, 2], [21, 21, 18, 2], [11, 31, 18, 2]]
      .forEach(([x, y, w, h]) => c.fillRect(x, y, w, h));
  });
  mk("blk_used", c => {                    // presente já aberto
    c.fillStyle = "#1e1b4b"; c.fillRect(0, 0, 40, 40);
    c.fillStyle = "#8f9ab5"; c.fillRect(2, 2, 36, 36);
    c.fillStyle = "#b9c2d8"; c.fillRect(17, 2, 6, 36); c.fillRect(2, 17, 36, 6);
  });
}

// ===== Cabeçada =====
export function onPlatformCollide(playerObj, pl) {
  if (pl && pl.getData && pl.getData("crumble")) {
    if (playerObj.body && playerObj.body.touching.down) startCrumble(playerObj.scene, pl);
    return;
  }
  if (!pl || !pl.getData || !pl.getData("isBlock")) return;
  const pb = playerObj.body;
  if (!pb || !pb.touching.up || pb.touching.down) return;
  // Vários blocos podem estar encostados à cabeça: bate no que fica mais centrado
  let best = pl, bestD = Infinity;
  platforms.getChildren().forEach(o => {
    if (!o.active || !o.body || !o.getData || !o.getData("isBlock")) return;
    if (Math.abs(o.body.bottom - pl.body.bottom) > 2) return;
    if (o.body.right <= pb.left || o.body.left >= pb.right) return;
    const d = Math.abs(o.x - playerObj.x);
    if (d < bestD) { bestD = d; best = o; }
  });
  hitBlock(playerObj.scene, best);
}

function hitBlock(scene, b) {
  if (b.getData("busy")) return;
  b.setData("busy", true);
  scene.time.delayedCall(180, () => { if (b.active) b.setData("busy", false); });
  const baseY = b.y;
  scene.tweens.add({ targets: b, y: baseY - 9, duration: 70, yoyo: true, ease: "Quad.easeOut",
    onComplete: () => { if (b.active) b.y = baseY; } });
  ensureAudio();
  beep({ freq: 210, dur: 0.07, type: "square", vol: 0.06, slideTo: 150 });

  const type = b.getData("type");
  if (type === "q") {
    if (b.getData("used")) return;
    b.setData("used", true);
    b.setTexture("blk_used");
    const bid = b.getData("bid"); if (bid) { const t = takenSet(); if (!t.includes(bid)) { t.push(bid); saveKeys(); } }
    releaseContent(scene, b);
  } else if (type === "brick") {
    if (powered || starPower) {
      breakBrick(scene, b);
    } else if (!brickHintShown) {
      brickHintShown = true;
      showFloat(scene, b.x, b.y - 34, "🛡️ Com o escudo partes o gelo!", "#ffd700");
    }
  }
}

function addPoints(n) {
  set_score(score + n);
  if (scoreText) scoreText.setText(`🌟 Pontos: ${score}`);
  set__hudDirty(true);
}

function releaseContent(scene, b) {
  let kind = b.getData("content") || "moeda";
  if (kind === "heart" && lives >= getMaxLives()) kind = "moeda";
  if (kind === "moeda") {
    const coin = scene.add.text(b.x, b.y - 26, "❄️", { fontSize: "26px" }).setOrigin(0.5).setDepth(6);
    scene.tweens.add({ targets: coin, y: coin.y - 52, alpha: 0, duration: 520, ease: "Quad.easeOut", onComplete: () => coin.destroy() });
    showFloat(scene, b.x, b.y - 60, "+1 ❄️", "#1e1b4b");
    addKeys(scene, 1, b.x, b.y);
    return;
  }
  const keyMap = { medalha: "item_medalha", duplosalto: "item_duplosalto", heart: "item_heart", estrela: "item_estrela" };
  const it = itemsGroup.create(b.x, b.y - 46, keyMap[kind] || "item_medalha");
  it.setDepth(5);
  it.setData("kind", kind);
  it.setData("bonus", true); // não conta para as estrelas do nível (ver items.js)
  it.setAlpha(0).setScale(0.4);
  scene.tweens.add({ targets: it, alpha: 1, scale: 1, y: b.y - 40, duration: 260, ease: "Back.easeOut",
    onComplete: () => {
      if (!it.active) return;
      scene.tweens.add({ targets: it, y: it.y - 6, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    } });
  ensureAudio(); SFX.coin();
}

function breakBrick(scene, b) {
  const x = b.x, y = b.y;
  b.destroy();
  addPoints(5);
  showFloat(scene, x, y - 30, "+5", "#ffb070");
  ensureAudio(); beep({ freq: 150, dur: 0.12, type: "sawtooth", vol: 0.06, slideTo: 80 });
  const p = scene.add.particles(0, 0, "spark_item", {
    x, y, speed: { min: 80, max: 220 }, angle: { min: 200, max: 340 }, lifespan: 600,
    quantity: 14, scale: { start: 1.1, end: 0 }, gravityY: 700, tint: [0x9fd8f5, 0xdff4ff, 0xffffff]
  });
  scene.time.delayedCall(450, () => p.destroy());
}

// ===== Geração =====
export function addBlocksAndPlatforms(scene, L, idx) {
  clearObstacles(scene);
  curIdx = idx;
  makeKeyTexture(scene);
  ensureKeyHud(scene);
  makeObstacleTextures(scene);
  makeBlockTextures(scene);
  brickHintShown = false;
  const rnd = mulberry32(idx * 9973 + 17);

  const rect = (cx, cy, w, h) => ({ l: cx - w / 2, r: cx + w / 2, t: cy - h / 2, b: cy + h / 2 });
  const obst = [];
  const anchors = [];
  L.platforms.forEach(p => {
    const o = rect(p.x, p.y, p.w, p.h); obst.push(o); anchors.push(o);
  });
  (L.movingPlatforms || []).forEach(m =>
    obst.push(rect(m.x, m.y, m.w + 2 * (m.rangeX || 0) + 30, m.h + 2 * (m.rangeY || 0) + 30)));
  (L.pipes || []).forEach(p => {
    obst.push(rect(p.x, p.y, 110, 190));
    if (p.toX != null) obst.push(rect(p.toX, p.toY, 110, 190));
    if (p.returnX != null) obst.push(rect(p.returnX, p.returnY ?? p.y, 110, 190));
  });
  (L.trampolines || []).forEach(t => obst.push({ l: t.x - 90, r: t.x + 90, t: 100, b: 560 }));
  (L.items || []).forEach(i => obst.push({ ...rect(i.x, i.y, 80, 80), soft: true }));
  (L.secrets || []).forEach(s => obst.push({ ...rect(s.x, s.y, 80, 80), soft: true }));
  obst.push(rect(L.spawn.x, 400, 380, 600));
  obst.push(rect(L.doorX, 300, 460, 700));
  obst.push(rect(L.signX || (L.spawn.x + 240), 450, 220, 260));

  // Obstáculos "duros" (plataformas, canos, trampolins, porta…) contam em toda a zona;
  // os "moles" (itens, segredos) só na faixa onde ficam os blocos (softB).
  const hits = (zl, zr, zt, zb, skip, softB) =>
    obst.some(o => o !== skip && !(o.r <= zl || o.l >= zr || o.b <= zt || o.t >= (o.soft ? softB : zb)));

  const centers = [];
  const farFromOthers = cx => centers.every(c => Math.abs(c - cx) >= 230);

  // Candidatos de x, embaralhados com a semente
  const cands = [];
  for (let x = 100; x <= L.doorX - 260; x += 20) cands.push(x);
  for (let i = cands.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]];
  }

  // Conteúdo dos blocos "?" — depende da dificuldade
  const pickContent = () => {
    const r = rnd();
    if (difficulty === "extremo") return "moeda";
    if (difficulty === "dificil") return r < 0.7 ? "moeda" : (r < 0.85 ? "duplosalto" : "medalha");
    return r < 0.55 ? "moeda" : (r < 0.72 ? "medalha" : (r < 0.88 ? "duplosalto" : "heart"));
  };

  let bi = 0;
  const addBlock = (x, y, type) => {
    const bid = "b" + (bi++);
    const wasUsed = type === "q" && takenSet().includes(bid);
    const s = platforms.create(x, y, type === "q" ? (wasUsed ? "blk_used" : "blk_q") : "blk_brick");
    s.setData("bid", bid); if (wasUsed) s.setData("used", true);
    s.setDepth(3);
    s.setData("isBlock", true);
    s.setData("type", type);
    if (type === "q") s.setData("content", pickContent());
    if (s.body) { s.body.checkCollision.left = false; s.body.checkCollision.right = false; }
    return s;
  };

  const layRow = (cx, cy, pattern) => {
    const w = pattern.length * BLOCK;
    pattern.forEach((t, i) => addBlock(cx - w / 2 + BLOCK / 2 + i * BLOCK, cy, t));
  };

  // 1) Plataformas extra flutuantes, com 1–2 blocos por cima
  const nExtra = 2 + (idx >= 7 ? 1 : 0) + (idx >= 14 ? 1 : 0);
  const themeIdx = L.theme % THEMES.length;
  const platKey = "platform_t" + themeIdx;
  if (!scene.textures.exists(platKey)) makePlatformTextureThemed(scene, platKey, themeIdx);
  const PW = 150, TOP = 385, PY = TOP + 11;
  let extras = 0;
  for (const cx of cands) {
    if (extras >= nExtra) break;
    if (!farFromOthers(cx)) continue;
    const ground = anchors.find(a => a.t >= 430 && cx - PW / 2 - 20 >= a.l && cx + PW / 2 + 20 <= a.r);
    if (!ground) continue;
    if (hits(cx - PW / 2 - 30, cx + PW / 2 + 30, 190, 425, ground, 430)) continue;
    const plat = platforms.create(cx, PY, platKey);
    plat.displayWidth = PW; plat.displayHeight = 22; plat.refreshBody(); plat.setData("extra", true);
    if (plat.body) { plat.body.checkCollision.left = false; plat.body.checkCollision.right = false; }
    layRow(cx, TOP - 154, rnd() < 0.5 ? ["q"] : ["brick", "q"]);
    obst.push(rect(cx, 290, PW + 30, 220));
    centers.push(cx); extras++;
  }

  // 3) OBSTÁCULOS NOVOS: plataformas que caem, barreiras de luzes intermitentes e vento.
  // Duas passagens: a 1.ª é exigente (espaço bem livre); a 2.ª, mais flexível, só corre
  // se faltarem obstáculos (níveis apertados), para quase todos os níveis terem algum.
  const farFar = (cx, d) => centers.every(c => Math.abs(c - cx) >= d);
  const special = [rect(L.spawn.x, 400, 260, 600), rect(L.doorX, 300, 440, 700), rect(L.signX || (L.spawn.x + 240), 450, 200, 260)];
  (L.pipes || []).forEach(p => {
    special.push(rect(p.x, p.y, 120, 200));
    if (p.toX != null) special.push(rect(p.toX, p.toY, 120, 200));
  });
  (L.trampolines || []).forEach(t => special.push({ l: t.x - 100, r: t.x + 100, t: 100, b: 560 }));
  const hitsSpecial = (zl, zr, zt, zb) => special.some(o => !(o.r <= zl || o.l >= zr || o.b <= zt || o.t >= zb));
  const groundAt = (cx, half) => anchors.find(a => a.t >= 480 && cx - half >= a.l && cx + half <= a.r);
  const keyFor = () => {
    const r = rnd();
    return difficulty === "dificil" ? (r < 0.5 ? "item_duplosalto" : "item_medalha")
      : (r < 0.4 ? "item_duplosalto" : r < 0.8 ? "item_medalha" : "item_heart");
  };

  // 3a) Plataformas que caem, com um prémio por cima (arriscas ou não)
  const nCrumble = (idx >= 2 && difficulty !== "extremo") ? (idx >= 9 ? 2 : 1) : 0;
  let crumbles = 0;
  for (const pass of [0, 1]) {
    const sep = pass ? 70 : 150, minW = pass ? 130 : 160, half = pass ? 65 : 80, marg = pass ? 70 : 85;
    for (const cx of cands) {
      if (crumbles >= nCrumble) break;
      if (!farFar(cx, sep)) continue;
      // Apoia-se no chão ou numa plataforma existente (sobe-se por baixo, ~125 px)
      const an = anchors.find(a => a.t >= 330 && a.t <= 520 && a.r - a.l >= minW && cx - half >= a.l && cx + half <= a.r
        && !hits(cx - marg, cx + marg, a.t - 195, a.t - 2, a, a.t - 2) && !hitsSpecial(cx - marg, cx + marg, a.t - 195, a.t));
      if (!an) continue;
      const T = an.t - 125;
      const pl = platforms.create(cx, T + 11, "crumble");
      pl.setDepth(2); pl.setData("crumble", true);
      if (pl.body) { pl.body.checkCollision.left = false; pl.body.checkCollision.right = false; }
      const it = itemsGroup.create(cx, T - 48, keyFor());
      it.setDepth(5); it.setData("kind", it.texture.key.replace("item_", "")); it.setData("bonus", true);
      scene.tweens.add({ targets: it, y: it.y - 6, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      obst.push(rect(cx, T - 20, 200, 160)); centers.push(cx); crumbles++;
    }
  }

  // 3b) Barreiras de luzes de Natal: feixes que ligam e desligam (com aviso a piscar antes de ligar)
  const nBeams = idx >= 3 ? (idx >= 10 ? 2 : 1) + (idx >= 16 ? 1 : 0) : (idx === 1 ? 1 : 0);   // nível 2 = «Luzes de Natal»: ganha o seu fio de luzinhas
  let nb = 0;
  for (const pass of [0, 1]) {
    const sep = pass ? 70 : 130, half = pass ? 40 : 60, marg = pass ? 40 : 55;
    for (const cx of cands) {
      if (nb >= nBeams) break;
      if (!farFar(cx, sep)) continue;
      const g = groundAt(cx, half);
      if (!g) continue;
      const top = g.t;
      if (hits(cx - marg, cx + marg, top - 106, top - 2, g, top - 2) || hitsSpecial(cx - marg - 5, cx + marg + 5, top - 106, top)) continue;
      const base = platforms.create(cx, top - 9, "fw_post"); base.setDepth(3);
      base.body.checkCollision.none = true;
      const beam = platforms.create(cx, top - 18 - 40, "fw_beam"); beam.setDepth(3); beam.setDisplaySize(26, 80);
      beam.body.checkCollision.none = true; beam.setData("firewall", true);
      beams.push(beam);
      obst.push(rect(cx, top - 60, 140, 130)); centers.push(cx); nb++;
    }
  }

  // 3c) Vento gelado: zona que empurra o VanBerto's para um lado (de 2 em 2 níveis, mais nos finais)
  const nWind = idx >= 5 ? ((idx % 2 === 1 ? 1 : 0) + (idx >= 14 ? 1 : 0)) : 0;
  let nw = 0;
  for (const pass of [0, 1]) {
    const sep = pass ? 60 : 120, half = pass ? 50 : 125;
    for (const cx of cands) {
      if (nw >= nWind) break;
      if (!farFar(cx, sep)) continue;
      const g = groundAt(cx, half);
      if (!g) continue;
      const top = g.t;
      if (hitsSpecial(cx - 125, cx + 125, 300, top)) continue;
      const dir = rnd() < 0.5 ? -1 : 1;
      const marker = platforms.create(cx, top - 120, "fw_post"); marker.setAlpha(0); marker.body.checkCollision.none = true;
      const zone = { l: cx - 125, r: cx + 125, t: top - 240, b: top, dir, marker, emitter: null };
      if (scene.textures.exists("spark_item")) {
        zone.emitter = scene.add.particles(0, 0, "spark_item", {
          x: { min: dir > 0 ? zone.l : zone.r - 30, max: dir > 0 ? zone.l + 30 : zone.r },
          y: { min: zone.t + 20, max: zone.b - 20 },
          speedX: dir * 300, speedY: 0, lifespan: 1200, frequency: 70, quantity: 1,
          scale: { start: 0.9, end: 0.2 }, alpha: { start: 0.7, end: 0 }, tint: [0xdff4ff, 0x9fe3ff, 0xffffff]
        }).setDepth(4);
      }
      winds.push(zone);
      obst.push(rect(cx, top - 120, 260, 250)); centers.push(cx); nw++;
    }
  }

  // 3d) NOVOS (natal14): pingentes, bolas a rolar, gelo, tapetes, chaminés, baixa gravidade, renas e bonecos atiradores.
  // Vêm ANTES dos flocos e dos blocos para ficarem com o seu espaço nos níveis apertados (os flocos desviam-se deles).
  const hzRewards = addExtraObstacles(scene, { L, idx, cands, anchors, hits, hitsSpecial, centers, obst, rect });

  // 4) Flocos de neve ❄️ espalhados, como as moedas do Super Mário (arcos no chão e filas por cima das plataformas)
  const doneKeys = takenSet();
  let kn = 0;
  const putKey = (x, y) => {
    const id = "k" + (kn++);
    if (doneKeys.includes(id)) return;
    const k = platforms.create(x, y, "key_item");
    k.setDepth(4); k.setData("kid", id); k.body.checkCollision.none = true;
    scene.tweens.add({ targets: k, y: y - 5, duration: 700 + (kn % 4) * 90, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    keyList.push(k);
  };
  hzRewards.forEach(([x, y]) => putKey(x, y));   // flocos por cima das chaminés
  const nArcs = difficulty === "extremo" ? 1 : 2;
  const ARC = [[-72, 0], [-36, 22], [0, 34], [36, 22], [72, 0]];
  let arcs = 0;
  for (const pass of [0, 1, 2]) {
    for (const cx of cands) {
      if (arcs >= nArcs) break;
      if (!farFar(cx, pass === 0 ? 170 : 100)) continue;
      // passes 0-1: sobre o chão; pass 2: sobre qualquer plataforma larga
      const g = pass < 2 ? groundAt(cx, 80) : anchors.find(a => a.t >= 300 && a.t <= 520 && cx - 80 >= a.l && cx + 80 <= a.r);
      if (!g) continue;
      const top = g.t;
      if (pass === 0 && hits(cx - 90, cx + 90, top - 110, top - 2, g, top - 2)) continue;
      if (hitsSpecial(cx - 80, cx + 80, top - 110, top)) continue;
      ARC.forEach(([dx, h]) => putKey(cx + dx, top - 44 - h));
      obst.push(rect(cx, top - 60, 180, 80)); centers.push(cx); arcs++;
    }
  }
  const nRowK = difficulty === "extremo" ? 1 : 3;
  const anchorsShuffled = anchors.filter(a => a.t >= 300 && a.t <= 520 && a.r - a.l >= 100)
    .map(a => [rnd(), a]).sort((u, v) => u[0] - v[0]).map(u => u[1]);
  let krows = 0;
  for (const a of anchorsShuffled) {
    if (krows >= nRowK) break;
    const cx = (a.l + a.r) / 2;
    if (hitsSpecial(cx - 50, cx + 50, a.t - 95, a.t)) continue;
    if (hits(cx - 60, cx + 60, a.t - 95, a.t - 2, a, a.t - 2)) continue;
    [-36, 0, 36].forEach(dx => putKey(cx + dx, a.t - 42));
    obst.push(rect(cx, a.t - 45, 130, 60)); krows++;
  }

  if (beams.length || winds.length || keyList.length) {
    obstacleTimer = scene.time.addEvent({ delay: 40, loop: true, callback: () => tickObstacles(scene) });
  }

  // 2) Fileiras de blocos por cima do chão/plataformas (cabeçada a partir de baixo)
  const nRows = 2 + (idx >= 6 ? 1 : 0) + (idx >= 13 ? 1 : 0);
  const rowPatterns = [["brick", "q", "brick"], ["q", "brick", "q"], ["brick", "q", "brick", "q", "brick"], ["q"]];
  let rows = 0;
  for (const cx of cands) {
    if (rows >= nRows) break;
    if (!farFromOthers(cx)) continue;
    const order = [0, 1, 2, 3].sort(() => rnd() - 0.5);
    const rowOff = [154, 140, 166][Math.floor(rnd() * 3)];   // alturas diferentes (o salto chega a ~190 px)
    let pat = null, a = null;
    for (const k of order) {
      const pt = rowPatterns[k], w = pt.length * BLOCK;
      const found = anchors.find(an => {
        const top = an.t;
        if (top < 300 || top > 530) return false;
        const ground = top >= 480;
        // Em plataformas altas deixa-se folga para saltar dos lados (não cortar saltos)
        if (an.r - an.l < w + (ground ? 40 : 110)) return false;
        if (cx - w / 2 - 20 < an.l || cx + w / 2 + 20 > an.r) return false;
        const cy = top - rowOff;
        if (cy < 90) return false;
        return !hits(cx - w / 2 - 45, cx + w / 2 + 45, cy - 50, top - 2, an, cy + 50);
      });
      if (found) { pat = pt; a = found; break; }
    }
    if (!a) continue;
    const w = pat.length * BLOCK;
    const cy = a.t - rowOff;
    layRow(cx, cy, pat);
    obst.push(rect(cx, cy, w + 20, 60));
    centers.push(cx); rows++;
  }

}
