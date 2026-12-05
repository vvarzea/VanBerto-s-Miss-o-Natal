/*************************************************
 * VanBerto's — Missão Natal 🎄  ·  game/hazards.js
 *
 * Obstáculos e inimigos NOVOS (natal14), gerados no fim do loadLevel() por
 * addBlocksAndPlatforms() (game/blocks.js), que lhes passa os mesmos
 * ajudantes de «sítio livre» que usa para o resto:
 *
 *   Perigos do cenário
 *   · Pingentes de gelo   — caem do teto depois de um aviso (sombra no chão + tremor)
 *   · Bolas de neve       — rolam pelo chão (saltar por cima)
 *   · Lago gelado         — o chão escorrega (o VanBerto's desliza)
 *   · Tapete rolante      — o chão leva-te para um lado (esteiras do correio / das compras)
 *   · Chaminé             — sopra fumo e levanta-te (com flocos por cima)
 *   · Zona de baixa gravidade — saltos mais altos e quedas mais lentas (Natal no Espaço)
 *
 *   Inimigos com comportamento novo (entram no malwareGroup, por isso herdam o
 *   dano, o knockback e o Star Power de onHitMalware(); o movimento é tratado
 *   AQUI e game/scene.js ignora-os no ciclo dos vilões de chão)
 *   · Rena voadora        — voa em onda, a baixar e a subir (agachar / esperar / saltar)
 *   · Boneco de neve      — fica parado e ATIRA bolas de neve em arco (não se aproxima)
 *
 * Que obstáculos aparecem em cada nível: tabela PLAN (um obstáculo novo por nível,
 * ligado ao tema; depois combinam-se). Posições: sempre as mesmas para o mesmo nível.
 * Os sprites vivem no grupo «platforms» (sem colisão) para a limpeza do nível e as
 * salas secretas os tratarem como aos outros; tudo é verificado por retângulos.
 *************************************************/

import { platforms, malwareGroup, player, starPower, difficulty, inSecretRoom, inBossFight, awaitingQuiz, GRAVITY } from "./state.js?v=20261113natal15";
import { onHitMalware } from "./items.js?v=20261113natal15";
import { ensureAudio, beep } from "../audio.js?v=20261113natal15";

// ───────── Plano por nível (índice 0–19) ─────────
// ic = pingentes · ball = bolas a rolar · rink = lago gelado · belt = tapete rolante
// ch = chaminé · lg = baixa gravidade · rena = renas · snow = bonecos atiradores
// duende = investe contra ti · morc = morcego de gelo (mergulha) · fant = fantasma (persegue e pára) · pinha = pinha-ouriço (anda e rola)
const PLAN = [
  /* 0  A História do Natal       */ { ball: 1 },
  /* 1  Luzes de Natal            */ { rena: 1 },
  /* 2  A Mesa de Natal           */ { rink: 1, pinha: 1 },
  /* 3  O Natal pelo Mundo        */ { ch: 1, duende: 1 },
  /* 4  A Ciência da Neve         */ { rink: 2, ic: 1, morc: 1 },
  /* 5  Prendas Tecnológicas      */ { snow: 1 },
  /* 6  O Natal no Espaço         */ { lg: 2, rena: 1, fant: 1 },
  /* 7  Cartões e Correio         */ { belt: 2 },
  /* 8  Músicas de Natal          */ { ic: 1, ball: 1, rena: 1, duende: 1 },
  /* 9  A Matemática de Natal     */ { snow: 1, ch: 1, rink: 1, pinha: 1 },
  /* 10 Tradições em Família      */ { belt: 1, ic: 2, ball: 1, morc: 1 },
  /* 11 O Dia Mais Curto do Ano   */ { snow: 1, rena: 2, rink: 1, fant: 1 },
  /* 12 Embrulhos e Reciclagem    */ { lg: 1, ch: 1, ic: 1, ball: 1, duende: 1 },
  /* 13 Um Natal para Todos       */ { snow: 2, belt: 1, rena: 1, pinha: 1, morc: 1 },
  /* 14 Compras de Natal          */ { belt: 3, ic: 1, rena: 1, duende: 1 },
  /* 15 O Pai Natal e a Lapónia   */ { ch: 1, rink: 2, snow: 1, ball: 1, fant: 1, morc: 1 },
  /* 16 Filmes e Histórias        */ { ic: 2, rena: 2, snow: 1, belt: 1, pinha: 1, duende: 1 },
  /* 17 Enfeites de Natal         */ { rink: 1, ball: 2, snow: 1, lg: 1, ch: 1, morc: 1, fant: 1 },
  /* 18 O Natal Tecnológico       */ { ic: 2, rena: 2, snow: 2, belt: 1, ball: 1, duende: 1, pinha: 1, morc: 1, fant: 1 },
  /* 19 Passagem de Ano           */ { ic: 2, rena: 2, snow: 2, ball: 2, rink: 1, ch: 1, belt: 1, duende: 2, pinha: 1, morc: 1, fant: 1 },
];

// ───────── Estado do módulo ─────────
let hzTimer = null;
let lastNow = 0;
const icicles = [], balls = [], rinks = [], belts = [], chimneys = [], lowgs = [], flyers = [], snowmen = [], shots = [];
const duendes = [], morcegos = [], fantasmas = [], pinhas = [];
let iceVx = 0;           // velocidade horizontal «com inércia» no gelo
let beltVx = 0;          // empurrão do tapete rolante (px/s)
let lowgActive = false;

/** Empurrão do tapete rolante (px/s) a somar ao vento. */
export function getBeltX() { return beltVx; }

/** Chamado por scene.js DEPOIS de definir a velocidade do jogador: no lago gelado devolve a velocidade com inércia. */
export function iceAdjustVx(pl) {
  if (!rinks.length || !pl || !pl.body) return null;
  const onIce = pl.body.onFloor() && rinks.some(r => r.spr.active && r.spr.visible && pl.x > r.l && pl.x < r.r);
  const target = pl.body.velocity.x;
  if (!onIce) { iceVx = target; return null; }
  const d = Math.min(0.05, (pl.scene.game.loop.delta || 16.7) / 1000);   // inércia independente dos fps (≈5,5 % por frame a 60 fps)
  iceVx += (target - iceVx) * (1 - Math.exp(-d * 3.4));
  if (Math.abs(iceVx) < 6 && Math.abs(target) < 6) iceVx = 0;
  return iceVx;
}

export function clearHazards(scene) {
  if (hzTimer) { hzTimer.remove(false); hzTimer = null; }
  [chimneys, lowgs].forEach(list => list.forEach(o => { if (o.emitter) { try { o.emitter.destroy(); } catch (e) {} } }));
  [icicles, balls, rinks, belts, chimneys, lowgs, flyers, snowmen, shots, duendes, morcegos, fantasmas, pinhas].forEach(a => { a.length = 0; });
  iceVx = 0; beltVx = 0;
  if (lowgActive && player && player.body) { try { player.body.setGravityY(0); } catch (e) {} }
  lowgActive = false;
}

// ───────── Texturas (canvas) ─────────
function mk(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h);
  draw(t.getContext());
  t.refresh();
}
const NAVY = "#1e1b4b";
function disc(c, x, y, r, fill, line) {
  if (line) { c.fillStyle = line; c.beginPath(); c.arc(x, y, r + 2, 0, 7); c.fill(); }
  c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}

function makeTextures(scene) {
  mk(scene, "hz_icicle", 24, 56, c => {
    c.fillStyle = NAVY; c.beginPath(); c.moveTo(0, 0); c.lineTo(24, 0); c.lineTo(12, 56); c.closePath(); c.fill();
    c.fillStyle = "#bfeaff"; c.beginPath(); c.moveTo(4, 0); c.lineTo(20, 0); c.lineTo(12, 46); c.closePath(); c.fill();
    c.fillStyle = "#ffffff"; c.beginPath(); c.moveTo(7, 0); c.lineTo(11, 0); c.lineTo(11, 30); c.closePath(); c.fill();
  });
  mk(scene, "hz_cloud", 96, 36, c => {
    c.translate(0, 5);
    [[22, 20, 16], [48, 14, 18], [74, 20, 16]].forEach(([x, y, r]) => disc(c, x, y, r, "#ffffff", NAVY));
    c.fillStyle = NAVY; c.fillRect(8, 20, 80, 10);
    c.fillStyle = "#e3f4ff"; c.fillRect(10, 20, 76, 8);
    [[22, 20, 14], [48, 14, 16], [74, 20, 14]].forEach(([x, y, r]) => disc(c, x, y, r, "#ffffff"));
  });
  mk(scene, "hz_shadow", 44, 10, c => {
    c.fillStyle = "rgba(30,27,75,0.45)"; c.beginPath(); c.ellipse(22, 5, 20, 4.2, 0, 0, 7); c.fill();
  });
  mk(scene, "hz_ball", 46, 46, c => {
    disc(c, 23, 23, 20, "#ffffff", NAVY);
    c.fillStyle = "#cfe9f7"; c.beginPath(); c.arc(30, 30, 11, 0, 7); c.fill();
    c.fillStyle = "#ffffff"; c.beginPath(); c.arc(28, 28, 8, 0, 7); c.fill();
    c.fillStyle = NAVY; [[13, 17], [31, 15], [21, 31]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); });
  });
  mk(scene, "hz_chimney", 56, 74, c => {
    c.fillStyle = NAVY; c.fillRect(6, 14, 44, 60);
    c.fillStyle = "#c0392b"; c.fillRect(8, 16, 40, 56);
    c.fillStyle = "#7d2218";
    for (let y = 26; y < 72; y += 12) c.fillRect(8, y, 40, 2);
    for (let y = 16, r = 0; y < 72; y += 12, r++) for (let x = 8 + (r % 2) * 10; x < 48; x += 20) c.fillRect(x, y, 2, 12);
    c.fillStyle = NAVY; c.fillRect(2, 4, 52, 14);
    c.fillStyle = "#ffffff"; c.fillRect(4, 6, 48, 10);
    c.fillStyle = "#cfe9f7"; c.fillRect(4, 12, 48, 4);
    c.fillStyle = "#2b2b2b"; c.fillRect(14, 16, 28, 5);
  });
  mk(scene, "hz_rena", 60, 44, c => {
    c.lineCap = "round";
    // antlers
    c.strokeStyle = NAVY; c.lineWidth = 5.5;
    [[44, 10, 40, 1], [42, 5, 36, 5], [49, 10, 52, 2], [50, 5, 55, 5]].forEach(([a, b, x, y]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); });
    c.strokeStyle = "#8a5a2b"; c.lineWidth = 2.6;
    [[44, 10, 40, 1], [42, 5, 36, 5], [49, 10, 52, 2], [50, 5, 55, 5]].forEach(([a, b, x, y]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); });
    // legs (tucked in flight)
    c.strokeStyle = NAVY; c.lineWidth = 6.5;
    [[17, 31, 9, 40], [24, 33, 20, 43], [35, 33, 42, 41]].forEach(([a, b, x, y]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); });
    c.strokeStyle = "#a9632d"; c.lineWidth = 3.4;
    [[17, 31, 9, 40], [24, 33, 20, 43], [35, 33, 42, 41]].forEach(([a, b, x, y]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); });
    // body, tail, neck/head
    c.fillStyle = NAVY; c.beginPath(); c.ellipse(28, 26, 19, 11.5, 0, 0, 7); c.fill();
    c.fillStyle = "#a9632d"; c.beginPath(); c.ellipse(28, 26, 17, 9.5, 0, 0, 7); c.fill();
    c.fillStyle = "#e0b27a"; c.beginPath(); c.ellipse(28, 30, 12, 4.5, 0, 0, 7); c.fill();
    disc(c, 10, 22, 4, "#ffffff", NAVY);
    disc(c, 46, 17, 8.5, "#a9632d", NAVY);
    disc(c, 54, 19, 4, "#ff3b30", NAVY);
    disc(c, 48, 14, 2.4, "#ffffff"); disc(c, 48.6, 14, 1.2, NAVY);
    disc(c, 39, 25, 3.4, "#ffd23f", NAVY);       // guizo
  });
  mk(scene, "hz_duende", 46, 58, c => {            // duende travesso (olha para a direita)
    c.lineCap = "round";
    c.fillStyle = NAVY; c.fillRect(12, 40, 8, 16); c.fillRect(24, 40, 8, 16);
    c.fillStyle = "#5b3a1e"; c.fillRect(13, 46, 6, 9); c.fillRect(25, 46, 6, 9);
    c.fillStyle = NAVY; c.fillRect(8, 22, 28, 24);
    c.fillStyle = "#2e9e4f"; c.fillRect(10, 24, 24, 20);
    c.fillStyle = "#c0392b"; c.fillRect(10, 36, 24, 4); c.fillStyle = "#ffd23f"; c.fillRect(20, 35, 5, 6);
    disc(c, 22, 15, 10, "#f3c7a0", NAVY);
    c.fillStyle = "#f3c7a0"; c.strokeStyle = NAVY; c.lineWidth = 2;
    [[10, 14, 3, 6], [34, 14, 41, 6]].forEach(([x, y, x2, y2]) => { c.beginPath(); c.moveTo(x, y + 3); c.lineTo(x2, y2); c.lineTo(x + (x < 22 ? 2 : -2), y - 2); c.closePath(); c.fill(); c.stroke(); });
    c.fillStyle = NAVY; c.beginPath(); c.moveTo(10, 8); c.lineTo(22, -2); c.lineTo(35, 8); c.closePath(); c.fill();
    c.fillStyle = "#e53935"; c.beginPath(); c.moveTo(12, 8); c.lineTo(23, 1); c.lineTo(33, 8); c.closePath(); c.fill();
    disc(c, 23, 1, 3.2, "#ffffff", NAVY);
    c.strokeStyle = NAVY; c.lineWidth = 2.2; c.beginPath(); c.moveTo(15, 10); c.lineTo(20, 13); c.moveTo(30, 10); c.lineTo(25, 13); c.stroke();
    c.fillStyle = NAVY; c.beginPath(); c.arc(19, 15, 1.6, 0, 7); c.arc(27, 15, 1.6, 0, 7); c.fill();
    c.strokeStyle = NAVY; c.beginPath(); c.moveTo(18, 21); c.lineTo(22, 19); c.lineTo(27, 21); c.stroke();
  });
  mk(scene, "hz_morcego", 58, 36, c => {          // morcego de gelo
    c.fillStyle = NAVY;
    c.beginPath(); c.moveTo(29, 14); c.lineTo(2, 4); c.lineTo(10, 18); c.lineTo(5, 30); c.lineTo(20, 22); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(29, 14); c.lineTo(56, 4); c.lineTo(48, 18); c.lineTo(53, 30); c.lineTo(38, 22); c.closePath(); c.fill();
    c.fillStyle = "#9fd8f5";
    c.beginPath(); c.moveTo(28, 14); c.lineTo(6, 8); c.lineTo(12, 18); c.lineTo(9, 26); c.lineTo(20, 20); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(30, 14); c.lineTo(52, 8); c.lineTo(46, 18); c.lineTo(49, 26); c.lineTo(38, 20); c.closePath(); c.fill();
    disc(c, 29, 18, 10, "#3b4a8f", NAVY);
    c.fillStyle = NAVY; c.beginPath(); c.moveTo(22, 11); c.lineTo(23, 2); c.lineTo(27, 9); c.moveTo(36, 11); c.lineTo(35, 2); c.lineTo(31, 9); c.fill();
    disc(c, 25, 17, 2.8, "#ffd23f"); disc(c, 33, 17, 2.8, "#ffd23f"); disc(c, 25, 17, 1.2, NAVY); disc(c, 33, 17, 1.2, NAVY);
    c.fillStyle = "#ffffff"; c.beginPath(); c.moveTo(25, 23); c.lineTo(27, 28); c.lineTo(29, 23); c.moveTo(29, 23); c.lineTo(31, 28); c.lineTo(33, 23); c.fill();
  });
  mk(scene, "hz_fantasma", 46, 56, c => {         // fantasma de gelo
    const body = (grow, col) => { c.fillStyle = col; c.beginPath(); c.arc(23, 22, 17 + grow, Math.PI, 0); c.lineTo(40 + grow, 48);
      for (let i = 0; i < 4; i++) { const x = 40 - i * 11.4; c.quadraticCurveTo(x - 2.8, 54 + grow, x - 5.7, 48); } c.lineTo(6 - grow, 22); c.closePath(); c.fill(); };
    body(2, NAVY); body(0, "#e6f6ff");
    c.fillStyle = "#bfeaff"; c.beginPath(); c.arc(23, 30, 12, 0, 7); c.fill();
    c.fillStyle = NAVY; c.beginPath(); c.ellipse(17, 22, 3.2, 4.4, 0, 0, 7); c.ellipse(29, 22, 3.2, 4.4, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(23, 33, 3.4, 4.6, 0, 0, 7); c.fill();
    c.fillStyle = "#e53935"; c.fillRect(8, 36, 30, 4);
  });
  mk(scene, "hz_pinha", 46, 44, c => {            // pinha-ouriço
    c.fillStyle = NAVY; c.beginPath(); c.ellipse(23, 24, 20, 17, 0, 0, 7); c.fill();
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; c.beginPath(); c.moveTo(23 + Math.cos(a) * 17, 24 + Math.sin(a) * 14); c.lineTo(23 + Math.cos(a) * 25, 24 + Math.sin(a) * 22); c.lineTo(23 + Math.cos(a + 0.28) * 17, 24 + Math.sin(a + 0.28) * 14); c.fill(); }
    c.fillStyle = "#8a5a2b"; c.beginPath(); c.ellipse(23, 24, 18, 15, 0, 0, 7); c.fill();
    c.strokeStyle = "#5b3a1e"; c.lineWidth = 2;
    for (let y = 14; y < 38; y += 7) for (let x = 8 + ((y / 7) % 2) * 5; x < 40; x += 10) { c.beginPath(); c.arc(x, y, 5, 0.2, Math.PI - 0.2); c.stroke(); }
    disc(c, 15, 28, 4.2, "#ffffff", NAVY); disc(c, 29, 28, 4.2, "#ffffff", NAVY); disc(c, 16, 29, 1.8, NAVY); disc(c, 30, 29, 1.8, NAVY);
    c.strokeStyle = NAVY; c.lineWidth = 2.2; c.beginPath(); c.moveTo(10, 22); c.lineTo(18, 25); c.moveTo(34, 22); c.lineTo(26, 25); c.stroke();
  });
  mk(scene, "hz_boneco", 50, 62, c => {
    c.lineCap = "round";
    c.strokeStyle = NAVY; c.lineWidth = 6;
    [[31, 30, 43, 19], [16, 30, 5, 23]].forEach(([a, b, x, y]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); });
    c.strokeStyle = "#8a5a2b"; c.lineWidth = 2.6;
    [[31, 30, 43, 19], [16, 30, 5, 23]].forEach(([a, b, x, y]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(x, y); c.stroke(); });
    disc(c, 24, 48, 13.5, "#ffffff", NAVY);
    disc(c, 24, 31, 10.5, "#ffffff", NAVY);
    disc(c, 24, 15, 8.5, "#ffffff", NAVY);
    c.fillStyle = "#e53935"; c.fillRect(14, 22, 20, 4); c.fillStyle = NAVY; c.fillRect(14, 26, 5, 8);      // cachecol
    c.fillStyle = "#e53935"; c.fillRect(15, 26, 3, 6);
    c.fillStyle = NAVY; c.fillRect(13, 6, 22, 4); c.fillRect(16, -1, 16, 8);                                // chapéu
    c.fillStyle = NAVY; [[21, 13], [28, 13], [24, 33], [24, 40]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 1.7, 0, 7); c.fill(); });
    c.fillStyle = "#ff8a1f"; c.beginPath(); c.moveTo(27, 15); c.lineTo(38, 17); c.lineTo(27, 19); c.closePath(); c.fill();
    disc(c, 44, 16, 4.6, "#ffffff", NAVY);                                                                 // bola na mão
  });
}

// texturas que dependem da largura
function iceTexture(scene, w) {
  const key = "hz_ice_" + w;
  mk(scene, key, w, 10, c => {
    c.fillStyle = NAVY; c.fillRect(0, 0, w, 10);
    c.fillStyle = "#cfeeff"; c.fillRect(2, 2, w - 4, 6);
    c.fillStyle = "#ffffff";
    for (let x = 6, i = 0; x < w - 22; x += 31 + (i++ % 3) * 9) c.fillRect(x, 3, 14, 2);
    c.fillStyle = "#8fd3f5"; c.fillRect(2, 6, w - 4, 2);
  });
  return key;
}
function beltTexture(scene, w, dir, f) {
  const key = `hz_belt_${w}_${dir}_${f}`;
  mk(scene, key, w, 14, c => {
    c.fillStyle = NAVY; c.fillRect(0, 0, w, 14);
    c.fillStyle = "#5b6a85"; c.fillRect(2, 2, w - 4, 10);
    c.fillStyle = "#ffd23f"; c.lineWidth = 2.2; c.lineCap = "round"; c.strokeStyle = "#ffd23f";
    for (let x = -16 + f * 16; x < w + 16; x += 32) {
      const px = x;
      c.beginPath();
      if (dir > 0) { c.moveTo(px, 3.5); c.lineTo(px + 6, 7); c.lineTo(px, 10.5); }
      else { c.moveTo(px + 6, 3.5); c.lineTo(px, 7); c.lineTo(px + 6, 10.5); }
      c.stroke();
    }
    disc(c, 4, 7, 4.2, "#2f3a52", NAVY); disc(c, w - 4, 7, 4.2, "#2f3a52", NAVY);
  });
  return key;
}
function glowTexture(scene, w, h) {
  const key = `hz_glow_${w}x${h}`;
  mk(scene, key, w, h, c => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(160,140,255,0.04)"); g.addColorStop(1, "rgba(160,140,255,0.30)");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(255,255,255,0.55)"; c.lineWidth = 2; c.setLineDash([6, 8]);
    c.strokeRect(1, 1, w - 2, h - 2);
  });
  return key;
}

// ───────── Colocação ─────────
function sprite(scene, x, y, key, depth) {
  const s = platforms.create(x, y, key);
  s.setDepth(depth);
  if (s.body) s.body.checkCollision.none = true;
  return s;
}
const diffPick = (f, d, e) => (difficulty === "extremo" ? e : difficulty === "dificil" ? d : f);

/**
 * ctx = { L, idx, cands, anchors, hits, hitsSpecial, centers, obst, rect }  →  devolve [[x, y], …] (flocos de recompensa)
 */
export function addExtraObstacles(scene, ctx) {
  clearHazards(scene);
  const { L, idx, cands, anchors, hits, hitsSpecial, centers, obst, rect } = ctx;
  const rewards = [];            // flocos a colocar por cima das chaminés (blocks.js chama putKey com isto)
  const plan = PLAN[idx % PLAN.length] || {};
  makeTextures(scene);
  if (!scene.textures.exists("spark_item")) { /* partículas opcionais: sem a textura, os efeitos simplesmente não aparecem */ }

  // Dificuldade: +1 em pingentes/bolas/bonecos a partir de certos níveis (as renas ficam como estão: os drones já enchem o céu)
  const bonus = diffPick(0, idx >= 5 ? 1 : 0, idx >= 3 ? 1 : 0);
  const count = (k, extra) => Math.min(3, (plan[k] || 0) + ((plan[k] && extra) ? bonus : 0));
  const nIc = count("ic", true), nBall = count("ball", true), nSnow = count("snow", true);
  const nDuende = plan.duende || 0, nMorc = plan.morc || 0, nFant = plan.fant || 0, nPinha = plan.pinha || 0;
  const nRink = plan.rink || 0, nBelt = plan.belt || 0, nCh = plan.ch || 0, nLg = plan.lg || 0, nRena = plan.rena || 0;
  if (!(nIc + nBall + nSnow + nRink + nBelt + nCh + nLg + nRena + nDuende + nMorc + nFant + nPinha)) return rewards;

  const rnd = (() => { let a = idx * 7919 + 4421; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
  const order = cands.slice();                      // outra ordem, para não coincidir com os outros obstáculos
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }

  const take = (n, passes, tryPlace) => {
    let done = 0;
    for (const pass of passes) {
      for (const cx of order) {
        if (done >= n) return done;
        if (tryPlace(cx, pass)) done++;
      }
    }
    return done;
  };

  // Superfícies onde se pode assentar: passagem 0 = só o chão; 1 e 2 = qualquer plataforma larga (2 = em tamanho reduzido)
  const surf = (cx, half, pass, minTop = 300) => anchors.find(an => an.t >= (pass === 0 ? 480 : minTop) && an.t <= 520 && cx - half >= an.l && cx + half <= an.r);
  // «obst» (de blocks.js) já contém plataformas, canos, trampolins, spawn, porta e letreiro com margem; por isso aqui basta `hits`.
  const clear = (cx, half, g, band) => !hits(cx - half, cx + half, g.t - band, g.t - 2, g, g.t - 2);
  // Teto mais próximo por cima de uma coluna (para pingentes e chaminés): devolve a distância livre acima da superfície `g`,
  // ou -1 se alguma plataforma/bloco já atravessa a faixa colada à superfície.
  const headroom = (cx, half, g) => {
    let y = -Infinity;
    for (const o of obst) {
      if (o === g || o.soft || o.r <= cx - half || o.l >= cx + half) continue;
      if (o.t < g.t - 2 && o.b > g.t - 40) return -1;            // ocupa a faixa junto à superfície (incluindo spawn, porta, letreiro…)
      if (o.b <= g.t - 40 && o.b > y) y = o.b;
    }
    return y === -Infinity ? 400 : g.t - y;
  };
  // Espaçamento só entre os obstáculos NOVOS (os flocos e blocos já se desviam deles por `obst`)
  const mine = [];
  const farFar = (cx, d) => mine.every(c => Math.abs(c - cx) >= d);
  const by = (pass, a, b, c) => [a, b, c][pass];
  const P3 = [0, 1, 2];

  // 1) Lago gelado + 2) Tapete rolante — faixas na superfície
  take(nRink, P3, (cx, pass) => {
    const w = by(pass, 250, 180, 120), g = surf(cx, w / 2 + 6, pass);
    if (!g || !farFar(cx, by(pass, 170, 120, 70)) || !clear(cx, w / 2, g, 60)) return false;
    const spr = sprite(scene, cx, g.t + 3, iceTexture(scene, w), 2);
    rinks.push({ spr, l: cx - w / 2, r: cx + w / 2 });
    obst.push(rect(cx, g.t - 30, w + 20, 80)); centers.push(cx); mine.push(cx);
    return true;
  });
  let beltDir = idx % 2 ? 1 : -1;
  take(nBelt, P3, (cx, pass) => {
    const w = by(pass, 224, 170, 120), g = surf(cx, w / 2 + 6, pass);
    if (!g || !farFar(cx, by(pass, 170, 120, 70)) || !clear(cx, w / 2, g, 60)) return false;
    const dir = beltDir; beltDir = -beltDir;
    const spr = sprite(scene, cx, g.t + 4, beltTexture(scene, w, dir, 0), 2);
    belts.push({ spr, l: cx - w / 2, r: cx + w / 2, dir, w, frame: 0, nextFrame: 0 });
    obst.push(rect(cx, g.t - 30, w + 20, 80)); centers.push(cx); mine.push(cx);
    return true;
  });

  // 3) Chaminé que levanta (com flocos por cima de recompensa)
  take(nCh, P3, (cx, pass) => {
    const g = surf(cx, 44, pass, by(pass, 480, 400, 330));
    if (!g || !farFar(cx, by(pass, 190, 130, 80))) return false;
    const room = headroom(cx, 50, g);
    if (room < by(pass, 230, 190, 150)) return false;
    const spr = sprite(scene, cx, g.t - 37, "hz_chimney", 2);
    const emitter = scene.textures.exists("spark_item") ? scene.add.particles(0, 0, "spark_item", {
      x: { min: cx - 14, max: cx + 14 }, y: g.t - 74, speedY: { min: -190, max: -120 }, speedX: { min: -14, max: 14 },
      lifespan: 1100, frequency: 55, quantity: 1, scale: { start: 1.1, end: 2.1 }, alpha: { start: 0.65, end: 0 }, tint: [0xffffff, 0xd8e3ee, 0xb8c6d6]
    }).setDepth(4) : null;
    if (emitter) emitter.stop();
    chimneys.push({ spr, emitter, x: cx, top: g.t, on: false, t: rnd() * 2000, room });
    [100, 150, 200, 250].filter(h => h <= room - 40).slice(0, 3).forEach(h => rewards.push([cx, g.t - h]));
    obst.push(rect(cx, g.t - Math.min(room, 300) / 2, 150, Math.min(room, 300))); centers.push(cx); mine.push(cx);
    return true;
  });

  // 4) Zonas de baixa gravidade (Natal no Espaço…)
  take(nLg, P3, (cx, pass) => {
    const half = by(pass, 150, 100, 70), g = surf(cx, half, pass, 330);
    if (!g || !farFar(cx, by(pass, 220, 120, 70))) return false;
    if (Math.abs(cx - L.spawn.x) < half + 150 || Math.abs(cx - L.doorX) < half + 200) return false;   // é só uma zona: não bloqueia nada, mas não cobre o spawn nem a porta
    const w = half * 2, h = 300;
    const spr = sprite(scene, cx, g.t - h / 2, glowTexture(scene, w, h), 1);
    const emitter = scene.textures.exists("spark_item") ? scene.add.particles(0, 0, "spark_item", {
      x: { min: cx - half + 8, max: cx + half - 8 }, y: g.t - 10, speedY: { min: -60, max: -25 }, speedX: { min: -8, max: 8 },
      lifespan: 2600, frequency: 120, quantity: 1, scale: { start: 0.7, end: 0.2 }, alpha: { start: 0.8, end: 0 }, tint: [0xffffff, 0xcfc4ff, 0xffe9a8]
    }).setDepth(4) : null;
    lowgs.push({ spr, emitter, l: cx - half, r: cx + half, t: g.t - h, b: g.t });
    centers.push(cx); mine.push(cx);
    return true;
  });

  // 5) Pingentes de gelo — nuvem no ar com pingente; cai quando te aproximas
  take(nIc, P3, (cx, pass) => {
    const g = surf(cx, 50, pass, by(pass, 480, 400, 340));
    if (!g || !farFar(cx, by(pass, 170, 120, 80))) return false;
    const room = headroom(cx, 50, g);
    if (room < by(pass, 200, 170, 150)) return false;
    const cloudY = g.t - Math.min(room - 22, 262);          // por baixo do teto, até 262 px acima da superfície
    const cloud = sprite(scene, cx, cloudY, "hz_cloud", 3);
    const spr = sprite(scene, cx, cloudY + 38, "hz_icicle", 3);
    const shadow = sprite(scene, cx, g.t - 3, "hz_shadow", 2); shadow.setAlpha(0);
    icicles.push({ cloud, spr, shadow, x: cx, homeY: cloudY + 38, ground: g.t, state: "idle", t: 0, vy: 0 });
    obst.push(rect(cx, g.t - 150, 140, 300)); centers.push(cx); mine.push(cx);
    return true;
  });

  // 6) Bolas de neve a rolar — percurso ao longo da superfície
  let rollDir = idx % 2 ? 1 : -1;
  take(nBall, P3, (cx, pass) => {
    const half = by(pass, 170, 100, 52), g = surf(cx, half + 12, pass);
    if (!g || !farFar(cx, by(pass, 200, 120, 70)) || !clear(cx, half, g, 48)) return false;
    const spr = sprite(scene, cx, g.t - 22, "hz_ball", 3);
    const dir = rollDir; rollDir = -rollDir;
    balls.push({ spr, l: cx - half, r: cx + half, y: g.t - 22, dir, speed: diffPick(130, 165, 200) + rnd() * 25 });
    obst.push(rect(cx, g.t - 35, half * 2 + 30, 90)); centers.push(cx); mine.push(cx);
    return true;
  });

  // 7) Bonecos de neve atiradores — no chão ou em plataformas
  take(nSnow, P3, (cx, pass) => {
    if (cx < L.spawn.x + 450) return false;
    const half = by(pass, 60, 50, 40), a = anchors.find(an => an.t >= 330 && an.t <= 520 && an.r - an.l >= 100 && cx - half >= an.l && cx + half <= an.r);
    if (!a || !farFar(cx, by(pass, 190, 120, 70))) return false;
    if (!clear(cx, half + 6, a, by(pass, 85, 80, 72))) return false;
    const m = malwareGroup.create(cx, a.t - 32, "hz_boneco");
    m.setDepth(2); m.setCollideWorldBounds(true);
    m.body.setSize(34, 54, true); m.body.setImmovable(true); m.setVelocity(0, 0);
    m.setData("pattern", "boneco"); m.setData("originX", cx); m.setData("originY", a.t - 32);
    snowmen.push({ spr: m, next: scene.time.now + 1500 + rnd() * 1500, winding: false });
    obst.push(rect(cx, a.t - 40, 140, 100)); centers.push(cx); mine.push(cx);
    return true;
  });

  // Se não coube um boneco de neve (níveis muito apertados), entra uma rena no lugar: nenhum nível fica sem a novidade planeada
  const nRenaEff = Math.min(3, nRena + Math.max(0, nSnow - snowmen.length));

  // 8) Renas voadoras — onda horizontal; umas voam alto, outras mergulham até ao chão
  const flySpots = [];
  take(nRena, [0, 1], (cx, pass) => {
    if (cx < L.spawn.x + 620 || cx > L.doorX - 420) return false;
    if (flySpots.some(f => Math.abs(f - cx) < (pass ? 300 : 420))) return false;
    if (hitsSpecial(cx - 190, cx + 190, 250, 470)) return false;
    const low = flySpots.length % 2 === 0;
    const baseY = low ? 380 : 250, amp = low ? 62 : 38;      // a baixa mergulha até apanhar quem está de pé (agachado passa por baixo)
    const hasImg = scene.textures.exists("rena_img");
    const m = malwareGroup.create(cx, baseY, hasImg ? "rena_img" : "hz_rena");
    m.setDepth(2); m.body.setAllowGravity(false);
    if (hasImg) { m.setDisplaySize(56, 90); m.body.setSize(112, 150, true); }   // textura 179×288 → ~35×47 px de caixa de colisão (só o corpo e a cabeça)
    else m.body.setSize(46, 30, true);
    m.setData("pattern", "rena"); m.setData("originX", cx); m.setData("originY", baseY);
    const spd = diffPick(95, 118, 145);
    m.setVelocityX(spd);
    flyers.push({ spr: m, baseY, amp, minL: cx - 190, minR: cx + 190, spd, dir: 1, phase: rnd() * 6.28, rate: low ? 0.0027 : 0.0021 });
    flySpots.push(cx);
    return true;
  });

  // 9) Inimigos de comportamento próprio (entram no malwareGroup: dano, knockback e Star Power vêm de onHitMalware)
  const mkEnemy = (x, y, key, kind, w, h, gravity) => {
    const m = malwareGroup.create(x, y, key);
    m.setDepth(2); m.body.setSize(w, h, true);
    if (!gravity) m.body.setAllowGravity(false);
    m.setData("pattern", kind); m.setData("custom", true); m.setData("originX", x); m.setData("originY", y);
    return m;
  };
  const walkers = (n, kind, key, w, h, add) => take(n, P3, (cx, pass) => {
    if (cx < L.spawn.x + 420 || cx > L.doorX - 280) return false;
    const half = by(pass, 70, 55, 42);
    const a = anchors.find(an => an.t >= 330 && an.t <= 520 && an.r - an.l >= by(pass, 210, 160, 120) && cx - half >= an.l && cx + half <= an.r);
    if (!a || !farFar(cx, by(pass, 260, 150, 80)) || !clear(cx, 38, a, by(pass, 80, 72, 66))) return false;
    const m = mkEnemy(cx, a.t - h / 2 - 2, key, kind, w - 8, h - 6, true);
    m.setCollideWorldBounds(true);
    add({ spr: m, l: a.l + 22, r: a.r - 22, dir: rnd() < 0.5 ? -1 : 1 });
    obst.push(rect(cx, a.t - 40, 100, 80)); centers.push(cx); mine.push(cx);
    return true;
  });
  const okD = walkers(nDuende, "duende", "hz_duende", 46, 58, d => duendes.push(Object.assign(d, { state: "patrol", t: 0, next: scene.time.now + 1200, spd: diffPick(70, 85, 100) })));
  const okP = walkers(nPinha, "pinha", "hz_pinha", 46, 44, d => pinhas.push(Object.assign(d, { state: "walk", t: scene.time.now + 1500 + rnd() * 1500, spd: diffPick(70, 85, 100), roll: diffPick(200, 240, 285) })));
  // Níveis só com plataformas pequenas: o duende que não coube vira morcego, e a pinha vira fantasma (o nível não fica sem a novidade)
  const nMorcEff = Math.min(3, nMorc + (nDuende - okD)), nFantEff = Math.min(3, nFant + (nPinha - okP));
  take(nMorcEff, P3, (cx, pass) => {
    if (cx < L.spawn.x + 600 || cx > L.doorX - 350) return false;
    if (flySpots.some(f => Math.abs(f - cx) < by(pass, 380, 300, 220)) || mine.some(f => Math.abs(f - cx) < 90)) return false;
    const m = mkEnemy(cx, 150, "hz_morcego", "morcego", 40, 24, false);
    morcegos.push({ spr: m, hx: cx, hy: 150, state: "hang", next: scene.time.now + 1500, tx: 0, ty: 0, ph: rnd() * 6.28, spd: diffPick(300, 340, 390) });
    flySpots.push(cx); return true;
  });
  take(nFantEff, P3, (cx, pass) => {
    if (cx < L.spawn.x + 700 || cx > L.doorX - 400) return false;
    if (flySpots.some(f => Math.abs(f - cx) < by(pass, 380, 300, 220))) return false;
    const m = mkEnemy(cx, 290, "hz_fantasma", "fantasma", 28, 40, false);
    m.setAlpha(0.85);
    fantasmas.push({ spr: m, state: "move", t: scene.time.now + 2800, spd: diffPick(50, 62, 76), ph: rnd() * 6.28 });
    flySpots.push(cx); return true;
  });

  // Só sob automação (como os outros ganchos de teste): quantos obstáculos pedidos vs. colocados em cada nível
  if (navigator.webdriver) {
    window.__hz = { icicles, balls, rinks, belts, chimneys, lowgs, flyers, snowmen, shots, duendes, morcegos, fantasmas, pinhas };
    (window.__hzReport = window.__hzReport || {})[idx] = {
      want: { duende: nDuende, morc: nMorc, fant: nFant, pinha: nPinha, ic: nIc, ball: nBall, snow: nSnow, rink: nRink, belt: nBelt, ch: nCh, lg: nLg, rena: nRena },
      got: { duende: duendes.length, morc: morcegos.length, fant: fantasmas.length, pinha: pinhas.length, ic: icicles.length, ball: balls.length, snow: snowmen.length, rink: rinks.length, belt: belts.length, ch: chimneys.length, lg: lowgs.length, rena: flyers.length }
    };
  }
  if (icicles.length + balls.length + rinks.length + belts.length + chimneys.length + lowgs.length + flyers.length + snowmen.length + duendes.length + morcegos.length + fantasmas.length + pinhas.length) {
    lastNow = scene.time.now;
    hzTimer = scene.time.addEvent({ delay: 40, loop: true, callback: () => tick(scene) });
  }
  return rewards;
}

// «!» por cima do inimigo: avisa que vai atacar
function showAlert(scene, m) {
  const t = scene.add.text(m.x, m.y - 40, "!", { fontFamily: "Nunito, Arial, sans-serif", fontSize: "26px", fontStyle: "900", color: "#ffd23f", stroke: "#1e1b4b", strokeThickness: 5 }).setOrigin(0.5).setDepth(6);
  scene.tweens.add({ targets: t, y: t.y - 14, alpha: 0, duration: 520, onComplete: () => t.destroy() });
}

// ───────── Ciclo (a cada 40 ms) ─────────
const ov = (pb, cx, cy, hw, hh) => pb.right > cx - hw && pb.left < cx + hw && pb.bottom > cy - hh && pb.top < cy + hh;
const live = s => s && s.active && s.visible;

function puff(scene, x, y, tints, n = 8) {
  if (!scene.textures.exists("spark_item")) return;
  const p = scene.add.particles(0, 0, "spark_item", { x, y, speed: { min: 60, max: 170 }, angle: { min: 200, max: 340 }, lifespan: 500, quantity: n, scale: { start: 0.9, end: 0 }, gravityY: 600, tint: tints }).setDepth(4);
  scene.time.delayedCall(420, () => p.destroy());
}

function tick(scene) {
  if (!scene || !scene.sys || !scene.sys.isActive || !player || !player.body) return;
  const now = scene.time.now;
  const dt = Math.min(0.1, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  const away = inSecretRoom || inBossFight || scene.physics.world.isPaused || awaitingQuiz;
  const pb = player.body;

  // — baixa gravidade (sempre reposta fora da zona/da sala)
  let inLg = false;
  if (!away) inLg = lowgs.some(z => z.spr.active && z.spr.visible && pb.right > z.l && pb.left < z.r && pb.bottom > z.t && pb.top < z.b);
  if (inLg !== lowgActive) { pb.setGravityY(inLg ? -GRAVITY * 0.45 : 0); lowgActive = inLg; }
  lowgs.forEach(z => { if (!z.emitter) return; if (!live(z.spr) || away) z.emitter.stop(); else if (!z.emitter.emitting) z.emitter.start(); });

  // — tapete rolante (só no chão)
  let bx = 0;
  if (!away && pb.onFloor()) belts.forEach(b => { if (live(b.spr) && pb.right > b.l && pb.left < b.r && pb.bottom > b.spr.y - 14 && pb.bottom < b.spr.y + 12) bx += b.dir * 105; });
  beltVx = bx;
  belts.forEach(b => {
    if (!live(b.spr) || now < b.nextFrame) return;
    b.frame = 1 - b.frame; b.nextFrame = now + 170;
    b.spr.setTexture(beltTexture(scene, b.w, b.dir, b.frame));
  });

  if (away) { chimneys.forEach(c => c.emitter && c.emitter.stop()); return; }

  // — chaminés
  chimneys.forEach(c => {
    if (!live(c.spr)) { if (c.emitter) c.emitter.stop(); return; }
    c.t += dt * 1000;
    const cyc = 4000, ph = c.t % cyc;
    const on = ph < 2400;
    if (on !== c.on) { c.on = on; if (c.emitter) { if (on) c.emitter.start(); else c.emitter.stop(); } }
    if (!on && ph > cyc - 450) c.spr.setAngle(Math.sin(now / 35) * 2.5); else c.spr.setAngle(0);   // aviso: treme antes de soprar
    if (on && pb.right > c.x - 36 && pb.left < c.x + 36 && pb.bottom > c.top - 215 && pb.bottom < c.top + 6) {
      player.setVelocityY(Math.max(-320, pb.velocity.y - 2600 * dt));
    }
  });

  // — pingentes de gelo
  const warnMs = diffPick(800, 650, 520);
  icicles.forEach(ic => {
    if (!live(ic.spr)) return;
    if (ic.state === "idle") {
      ic.spr.x = ic.x; ic.spr.y = ic.homeY;
      if (Math.abs(player.x - ic.x) < 95 && player.y > ic.homeY - 40) { ic.state = "warn"; ic.t = now; ensureAudio(); beep({ freq: 900, dur: 0.07, type: "triangle", vol: 0.04, slideTo: 1200 }); }
    } else if (ic.state === "warn") {
      ic.spr.x = ic.x + (Math.random() - 0.5) * 3.5;
      ic.shadow.setAlpha(0.35 + 0.35 * Math.min(1, (now - ic.t) / warnMs)).setScale(0.6 + 0.5 * Math.min(1, (now - ic.t) / warnMs), 1);
      if (now - ic.t >= warnMs) { ic.state = "fall"; ic.vy = 0; ic.spr.x = ic.x; }
    } else if (ic.state === "fall") {
      ic.vy = Math.min(680, ic.vy + 1500 * dt);
      ic.spr.y += ic.vy * dt;
      if (!starPower && ov(pb, ic.spr.x, ic.spr.y, 10, 26)) { onHitMalware(player, ic.spr); }
      if (ic.spr.y + 28 >= ic.ground) {
        puff(scene, ic.x, ic.ground - 4, [0x9fd8f5, 0xdff4ff, 0xffffff]);
        ensureAudio(); beep({ freq: 520, dur: 0.06, type: "triangle", vol: 0.05, slideTo: 260 });
        ic.spr.setVisible(false); ic.shadow.setAlpha(0); ic.state = "rest"; ic.t = now;
      }
    }
  });
  // Em "rest" o pingente está escondido (não é «visible»), por isso o ciclo acima não lhe toca: volta a aparecer aqui
  icicles.forEach(ic => { if (ic.state === "rest" && ic.spr.active && !ic.spr.visible && now - ic.t > 2600) { ic.spr.setVisible(true); ic.spr.y = ic.homeY; ic.state = "idle"; } });

  // — bolas de neve a rolar
  balls.forEach(b => {
    if (!live(b.spr)) return;
    b.spr.x += b.dir * b.speed * dt;
    b.spr.angle += b.dir * b.speed * dt * 2.6;
    if (b.spr.x <= b.l) { b.spr.x = b.l; b.dir = 1; } else if (b.spr.x >= b.r) { b.spr.x = b.r; b.dir = -1; }
    if (!starPower && ov(pb, b.spr.x, b.y, 18, 18)) onHitMalware(player, b.spr);
  });

  // — renas
  flyers.forEach(f => {
    const m = f.spr;
    if (!m.active || !m.body || !m.visible) return;
    if (m.x <= f.minL || m.body.blocked.left) { f.dir = 1; }
    else if (m.x >= f.minR || m.body.blocked.right) { f.dir = -1; }
    m.setVelocityX(f.spd * f.dir);
    m.setFlipX(f.dir < 0);
    m.y = f.baseY + Math.sin(f.phase + now * f.rate) * f.amp;
    m.setAngle(Math.cos(f.phase + now * f.rate) * 7 * f.dir);
  });

  // — duendes: patrulham; ao verem-te à frente avisam (saltinho) e INVESTEM a grande velocidade
  duendes.forEach(d => {
    const m = d.spr;
    if (!m.active || !m.body || !m.visible) return;
    const dx = player.x - m.x, dy = player.y - m.y, dash = diffPick(330, 380, 440);
    if (d.state === "patrol") {
      if (m.x <= d.l) d.dir = 1; else if (m.x >= d.r) d.dir = -1;
      m.setVelocityX(d.dir * d.spd);
      if (now > d.next && Math.abs(dx) < 340 && Math.abs(dy) < 80 && dx * d.dir > 0) {
        d.state = "tele"; d.t = now; m.setVelocityX(0);
        scene.tweens.add({ targets: m, scaleY: 1.18, scaleX: 0.9, duration: 150, yoyo: true, repeat: 1 });
        showAlert(scene, m);
      }
    } else if (d.state === "tele") {
      m.setVelocityX(0);
      if (now - d.t > 480) { d.state = "dash"; d.t = now; d.dir = dx < 0 ? -1 : 1; }
    } else if (d.state === "dash") {
      m.setVelocityX(d.dir * dash);
      if ((d.dir < 0 && m.x <= d.l) || (d.dir > 0 && m.x >= d.r) || now - d.t > 650) { d.state = "cool"; d.t = now; m.setVelocityX(0); }
    } else if (d.state === "cool") {
      m.setVelocityX(0);
      if (now - d.t > 1700) { d.state = "patrol"; d.next = now + 900; }
    }
    m.setFlipX(d.dir < 0);
  });

  // — pinhas-ouriço: andam devagar e, de vez em quando, enrolam-se e rolam a grande velocidade
  pinhas.forEach(p => {
    const m = p.spr;
    if (!m.active || !m.body || !m.visible) return;
    if (m.x <= p.l) p.dir = 1; else if (m.x >= p.r) p.dir = -1;
    if (p.state === "walk") {
      m.setVelocityX(p.dir * p.spd); m.setAngle(0); m.setFlipX(p.dir < 0);
      if (now > p.t) { p.state = "roll"; p.t = now + 1300; }
    } else {
      m.setVelocityX(p.dir * p.roll); m.angle += p.dir * dt * 720;
      if (now > p.t) { p.state = "walk"; p.t = now + 2200 + Math.random() * 1200; m.setVelocityX(0); }
    }
  });

  // — morcegos de gelo: pendurados no ar; quando passas por baixo, mergulham na tua direção e voltam ao poiso
  morcegos.forEach(b => {
    const m = b.spr;
    if (!m.active || !m.body || !m.visible) return;
    if (b.state === "hang") {
      m.setVelocity(0, 0); m.y = b.hy + Math.sin(b.ph + now * 0.004) * 5; m.x = b.hx;
      if (now > b.next && Math.abs(player.x - b.hx) < 240 && player.y > b.hy + 60) {
        b.state = "dive"; b.t = now;
        const vx = player.x - m.x, vy = player.y - m.y, len = Math.hypot(vx, vy) || 1;
        b.vx = vx / len * b.spd; b.vy = vy / len * b.spd; showAlert(scene, m);
      }
    } else if (b.state === "dive") {
      m.setVelocity(b.vx, b.vy); m.setFlipX(b.vx < 0);
      if (now - b.t > 650 || m.y > 480) { b.state = "back"; }
    } else {
      const vx = b.hx - m.x, vy = b.hy - m.y, len = Math.hypot(vx, vy);
      if (len < 14) { b.state = "hang"; b.next = now + 2400; m.setVelocity(0, 0); }
      else { m.setVelocity(vx / len * 190, vy / len * 190); m.setFlipX(vx < 0); }
    }
  });

  // — fantasmas: aproximam-se devagar e param de vez em quando (ficam transparentes)
  fantasmas.forEach(f => {
    const m = f.spr;
    if (!m.active || !m.body || !m.visible) return;
    if (f.state === "move") {
      const vx = player.x - m.x, vy = player.y - 30 - m.y, len = Math.hypot(vx, vy) || 1;
      if (len < 560) m.setVelocity(vx / len * f.spd, Math.max(-f.spd, Math.min(f.spd, vy / len * f.spd)));
      else m.setVelocity(0, Math.sin(f.ph + now * 0.003) * 20);
      m.setAlpha(0.85); m.setFlipX(vx < 0);
      if (now > f.t) { f.state = "freeze"; f.t = now + 1200; m.setVelocity(0, 0); }
    } else {
      m.setVelocity(0, 0); m.setAlpha(0.4 + 0.2 * Math.sin(now * 0.02));
      if (now > f.t) { f.state = "move"; f.t = now + 2800 + Math.random() * 800; }
    }
    if (m.y > 470) m.y = 470;
    if (m.y < 90) m.y = 90;
  });

  // — bonecos de neve atiradores
  const cd = diffPick(3000, 2400, 1900), airT = diffPick(1.0, 0.9, 0.8);
  snowmen.forEach(s => {
    const m = s.spr;
    if (!m.active || !m.body || !m.visible) return;
    m.setVelocity(0, 0);
    const dx = player.x - m.x, dy = player.y - m.y;
    m.setFlipX(dx < 0);
    if (s.winding || now < s.next || Math.abs(dx) > 480 || Math.abs(dx) < 60 || Math.abs(dy) > 280 || shots.length >= 4) return;
    s.winding = true;
    scene.tweens.add({ targets: m, scaleY: 0.88, scaleX: 1.08, duration: 260, yoyo: true, ease: "Sine.easeInOut",
      onComplete: () => {
        s.winding = false; s.next = scene.time.now + cd + Math.random() * 600;
        if (!m.active || !m.visible || !player || inSecretRoom || inBossFight) return;
        const g = 900, ddx = player.x - m.x, ddy = player.y - m.y;
        const vx = Math.max(-320, Math.min(320, ddx / airT));
        const vy = Math.max(-640, Math.min(-120, (ddy - 0.5 * g * airT * airT) / airT));
        const spr = sprite(scene, m.x + (ddx < 0 ? -22 : 22), m.y - 14, "hz_ball", 4);
        spr.setScale(0.5);
        shots.push({ spr, vx, vy, born: scene.time.now });
        ensureAudio(); beep({ freq: 340, dur: 0.07, type: "triangle", vol: 0.045, slideTo: 520 });
      } });
  });
  for (let i = shots.length - 1; i >= 0; i--) {
    const sh = shots[i], sp = sh.spr;
    if (!sp.active) { shots.splice(i, 1); continue; }
    if (!sp.visible) continue;
    sh.vy += 900 * dt; sp.x += sh.vx * dt; sp.y += sh.vy * dt; sp.angle += sh.vx * dt * 2;
    let dead = now - sh.born > 3500 || sp.y > 520;
    if (!dead && !starPower && ov(pb, sp.x, sp.y, 11, 11)) { onHitMalware(player, sp); dead = true; }
    if (dead) { puff(scene, sp.x, Math.min(sp.y, 500), [0xffffff, 0xdff4ff], 5); sp.destroy(); shots.splice(i, 1); }
  }
}
