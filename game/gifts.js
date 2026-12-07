/*************************************************
 * VanBerto's — Missão Natal 🎄  ·  game/gifts.js
 *
 * O PRESENTE-ARMADILHA (vilao_bug, «jumper») pode ser PISADO, AGARRADO e ATIRADO — como as carapaças
 * das tartarugas no Super Mário:
 *
 *   1. PISAR     caíres em cima dele (com os pés na parte de cima do presente, mesmo a meio do salto) → fecha a tampa, RECOLHE OS PÉS e fica «tonto»
 *                (vilao_bug_c) e o VanBerto's ressalta. Fechado, NÃO faz mal. Se o deixares ~7 s, acorda
 *                (os pés espreitam e mexem nos últimos ~1,5 s).
 *   2. AGARRAR   AGACHA-TE (↓ / S / botão ↓ no telemóvel) perto dele — ou prime X / o botão 🎁 — → levas o presente à tua frente.
 *   3. ATIRAR    prime X (ou o botão 🎁, que pulsa enquanto levas o presente) → voa na direção para onde olhas, ressalta nas paredes e DERRUBA todos
 *                os maus que apanhar (+50, +100, +150… em cadeia). Com ↓ premido, em vez de atirar, pousa-o.
 *                Desfaz-se em confetti ao fim de 5 s, de 4 ressaltos ou de 5 maus derrubados.
 *
 * Um presente fechado/carregado/atirado NUNCA faz mal ao VanBerto's (as crianças não se magoam com o
 * seu próprio presente). Só funciona em níveis normais (não nos bosses) — as lutas contra o boss têm as
 * suas próprias regras. Os maus derrubados ficam derrubados até o nível recomeçar.
 *************************************************/

import {
  player, malwareGroup, starPower, inBossFight, awaitingQuiz, _overlayPaused, pausedByTeacher,
  cursors, keyS, touch, score, set_score, scoreText, set__hudDirty,
} from "./state.js?v=20261207natal22";
import { showFloat } from "./feedback.js?v=20261207natal22";
import { ensureAudio, beep } from "../audio.js?v=20261207natal22";

const CLOSED_MS = 7000, WARN_MS = 5500;
const THROW_SPEED = 430, MAX_BOUNCES = 4, MAX_LIFE_MS = 5500, MAX_KILLS = 5;
let carried = null, carriedAt = 0, noGrabUntil = 0, prevDown = false, btnState = null;
let hintsLeft = 3;

const flag = m => m && m.getData && m.getData("gift");
const blocked = () => awaitingQuiz || _overlayPaused || pausedByTeacher || inBossFight || (player && player.scene && player.scene.physics.world.isPaused);
const downHeld = () => !!(cursors && cursors.down && cursors.down.isDown) || !!(keyS && keyS.isDown) || !!(touch && touch.crouch);
const facing = () => (player && player.flipX ? -1 : 1);

/** Chamado por onHitMalware(): true = já tratado (pisão, ou presente inofensivo) → não há dano. */
export function tryStompGift(pl, m) {
  if (!m || !m.active) return false;
  if (flag(m)) return true;                                              // fechado / carregado / atirado: nunca magoa
  if (m.getData("pattern") !== "jumper" || !m.texture || !String(m.texture.key).startsWith("vilao_bug")) return false;
  if (inBossFight || starPower || m.getData("isBoss")) return false;
  const pb = pl.body, mb = m.body;
  if (!pb || !mb) return false;
  // Pisão «à Mário», mas generoso: basta os PÉS estarem na parte de cima do presente (60 % superiores da caixa),
  // venha o jogador a descer, no ápice do salto ou até a subir a roçar o topo. (Antes exigia já vir a descer — e o
  // primeiro toque num salto costuma dar-se ainda a subir, por isso quase nunca contava e custava uma vida.)
  // A caixa do presente encolhe/estica ao andar, por isso medimos pela altura atual da caixa.
  // Quem anda no chão e bate de lado tem os pés em baixo (pb.bottom ≈ mb.bottom) → continua a ser dano.
  const prevBottom = (pb.prev ? pb.prev.y : pb.y) + pb.height;
  const feetOnTop = pb.bottom <= mb.top + mb.height * 0.6;
  const wasAbove = prevBottom <= mb.top + 14;                             // com poucos fps já pode ter entrado fundo
  if (!(feetOnTop || (wasAbove && pb.velocity.y > -50))) return false;
  const scene = pl.scene, now = scene.time.now;
  m.setData("gift", "closed"); m.setData("closedAt", now);
  m.setTexture("vilao_bug_c"); m.setVelocity(0, 0); m.setRotation(0); m.setAlpha(1);
  scene.tweens.add({ targets: m, scaleY: m.scaleY * 0.78, scaleX: m.scaleX * 1.12, duration: 90, yoyo: true, ease: "Quad.easeOut" });   // «trás!» — encolhe e recolhe os pés
  pl.setVelocityY(Math.min(pb.velocity.y, -430));                        // ressalto (mantém, se já subia mais depressa)
  set_score(score + 25); scoreText.setText(`🌟 Pontos: ${score}`); set__hudDirty(true);
  showFloat(scene, m.x, m.y - 46, "🎁 Pisado! +25", "#7c3aed");
  if (hintsLeft > 0) { hintsLeft--; scene.time.delayedCall(450, () => showFloat(scene, m.x, m.y - 74, "⬇ Agacha-te perto para apanhar", "#1e1b4b")); }
  ensureAudio(); beep({ freq: 420, dur: 0.07, type: "square", vol: 0.06, slideTo: 760 });
  return true;
}

function confetti(scene, x, y, n = 16) {
  if (!scene.textures.exists("spark_item")) return;
  const p = scene.add.particles(0, 0, "spark_item", { x, y, speed: { min: 90, max: 260 }, angle: { min: 190, max: 350 }, lifespan: 520, quantity: n, scale: { start: 1, end: 0 }, gravityY: 500, tint: [0xe53935, 0x2a9d5c, 0xffd23f, 0x7c3aed, 0xffffff] }).setDepth(5);
  scene.time.delayedCall(450, () => p.destroy());
}

function burst(m) {
  const scene = m.scene;
  confetti(scene, m.x, m.y);
  ensureAudio(); beep({ freq: 520, dur: 0.1, type: "triangle", vol: 0.06, slideTo: 180 });
  m.setActive(false).setVisible(false); if (m.body) m.body.setEnable(false);
  if (carried === m) carried = null;
}

function defeat(scene, e, points) {
  confetti(scene, e.x, e.y, 14);
  scene.cameras.main.shake(90, 0.005);
  set_score(score + points); scoreText.setText(`🌟 Pontos: ${score}`); set__hudDirty(true);
  showFloat(scene, e.x, e.y - 44, `💥 +${points}`, "#ff6b35");
  ensureAudio(); beep({ freq: 620, dur: 0.06, type: "square", vol: 0.07, slideTo: 220 });
  e.setActive(false).setVisible(false); if (e.body) e.body.setEnable(false);
}

/** Apanha o presente FECHADO mais próximo (a menos de ~64 px). Usado por X/🎁 e por «agachar perto». */
function grabNearest(scene, now) {
  if (carried && carried.active) return false;
  let best = null, bd = 1e9;
  malwareGroup.getChildren().forEach(m => {
    if (!m.active || !m.visible || flag(m) !== "closed") return;
    const dx = Math.abs(m.x - player.x), dy = Math.abs(m.y - player.y);
    if (dx < 64 && dy < 70 && dx < bd) { best = m; bd = dx; }
  });
  if (!best) return false;
  carried = best; carriedAt = now;
  best.setData("gift", "carried"); best.setAlpha(1); best.setDepth(4);
  best.body.setAllowGravity(false); best.setVelocity(0, 0);
  showFloat(scene, player.x, player.y - 60, "🎁 Atira com X / 🎁", "#7c3aed");
  ensureAudio(); beep({ freq: 500, dur: 0.06, type: "triangle", vol: 0.06, slideTo: 700 });
  return true;
}

/** Tecla X / botão 🎁: agarra o presente fechado mais próximo, ou atira/pousa o que levas. */
export function giftAction() {
  if (!player || blocked()) return;
  const scene = player.scene, now = scene.time.now;
  if (carried && carried.active) {
    const m = carried, dir = facing();
    carried = null;
    m.body.setAllowGravity(true);
    if (downHeld() && now - carriedAt > 700) {                               // ↓ + X: pousar à frente
      noGrabUntil = now + 600;                                               // não o voltar a apanhar logo a seguir
      m.setData("gift", "closed"); m.setData("closedAt", now);
      m.setVelocity(0, 0); m.x = player.x + dir * 40; ensureAudio(); beep({ freq: 300, dur: 0.05, type: "triangle", vol: 0.05 });
      return;
    }
    m.setData("gift", "thrown"); m.setData("thrownAt", now); m.setData("tdir", dir); m.setData("kills", 0); m.setData("bounces", 0);
    m.x = player.x + dir * 34; m.setVelocity(dir * THROW_SPEED, -90);
    ensureAudio(); beep({ freq: 380, dur: 0.09, type: "triangle", vol: 0.07, slideTo: 760 });
    return;
  }
  grabNearest(scene, now);
}

/** Uma vez por frame (game/scene.js). */
export function updateGifts(scene, delta) {
  if (!player || !player.body) return;
  const now = scene.time.now, dt = Math.min(0.05, (delta || 16) / 1000);
  if (carried && !carried.active) carried = null;
  if (inBossFight && carried) { burst(carried); carried = null; }
  if (scene.physics.world.isPaused) return;

  // AGACHAR perto de um presente fechado = apanhá-lo (no telemóvel não é preciso procurar o botão 🎁)
  const down = downHeld();
  if (down && !prevDown && !carried && now >= noGrabUntil && !blocked()) grabNearest(scene, now);
  prevDown = down;
  // o botão 🎁 pulsa enquanto levas o presente (é com ele que se atira)
  const want = !!carried;
  if (want !== btnState) { btnState = want; const b = document.getElementById("btnGrab"); if (b) b.classList.toggle("gift-ready", want); }

  // presente carregado: segue o VanBerto's, à frente
  if (carried) {
    carried.x = player.x + facing() * 30; carried.y = player.y - 4; carried.setFlipX(false);
    carried.body.setVelocity(0, 0);
  }

  malwareGroup.getChildren().forEach(m => {
    if (!m.active) return;
    const g = flag(m);
    if (g === "closed") {
      const age = now - (m.getData("closedAt") || now);
      m.setVelocityX(0);
      if (age > WARN_MS) {                                                    // vai acordar: os pés espreitam e mexem
        const k = ((now / 110 | 0) % 2) ? "vilao_bug_w" : "vilao_bug_c";
        if (m.texture.key !== k) m.setTexture(k);
        m.setAlpha((now / 110 | 0) % 2 ? 0.6 : 1);
      } else if (m.texture.key !== "vilao_bug_c") m.setTexture("vilao_bug_c");
      if (age > CLOSED_MS) {                                                  // acordou
        m.setData("gift", null); m.setAlpha(1); m.setTexture("vilao_bug");
        const dir = m.getData("dir") || 1, spd = m.getData("speed") || 120;
        m.setVelocityX(dir * spd);
      }
    } else if (g === "thrown") {
      let dir = m.getData("tdir") || 1;
      const age = now - (m.getData("thrownAt") || now);
      if (age > 90 && (m.body.blocked.left || m.body.blocked.right || Math.abs(m.body.velocity.x) < 40)) {
        dir = m.body.blocked.left ? 1 : m.body.blocked.right ? -1 : -dir;      // ressalta na parede
        m.setData("tdir", dir); m.setData("bounces", (m.getData("bounces") || 0) + 1);
        ensureAudio(); beep({ freq: 260, dur: 0.05, type: "square", vol: 0.05 });
      }
      m.setVelocityX(dir * THROW_SPEED);
      m.angle += dir * dt * 900;
      if ((m.getData("bounces") || 0) >= MAX_BOUNCES || age > MAX_LIFE_MS || m.y > 560) { burst(m); return; }
      // derruba os maus que apanhar
      const mb = m.body;
      malwareGroup.getChildren().forEach(e => {
        if (e === m || !e.active || !e.visible || !e.body || !e.body.enable || flag(e) || e.getData("isBoss")) return;
        const eb = e.body;
        if (mb.right > eb.left && mb.left < eb.right && mb.bottom > eb.top && mb.top < eb.bottom) {
          const k = (m.getData("kills") || 0) + 1; m.setData("kills", k);
          defeat(scene, e, 50 * k);
          if (k >= MAX_KILLS) burst(m);
        }
      });
    }
  });
}

export function resetGifts() { carried = null; }

/** Liga a tecla X (e o botão tátil 🎁 em game/input.js). */
export function initGifts() {
  window.addEventListener("keydown", e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code !== "KeyX") return;
    if (e.target && e.target.matches && e.target.matches("input, textarea, select")) return;
    giftAction();
  });
}
