/**
 * KLAVIER — 60 FPS Düşen Notalar Canvas Motoru & Etkileşimli Piyano Klavyesi
 */
import { formatNoteName, isBlackKey } from './midi.js';

export const LOOKAHEAD_SEC = 3.2;

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

// ============================================================================
// 1. ETKİLEŞİMLİ PİYANO KLAVYESİ VE GEOMETRİ
// ============================================================================
export class PianoKeyboard {
  constructor({ container, waitIndicator, waitIndicatorText, onNoteOn, onNoteOff }) {
    this.container = container;
    this.waitIndicator = waitIndicator;
    this.waitIndicatorText = waitIndicatorText;
    this.onNoteOn = onNoteOn;
    this.onNoteOff = onNoteOff;

    this.keyRects = new Map();
    this.keyElements = new Map();
    this.startMidi = 36;
    this.endMidi = 96;
  }

  build({ full88Keys, kbdHintMap, notation = 'cde' }) {
    this.startMidi = full88Keys ? 21 : 36;
    this.endMidi = full88Keys ? 108 : 96;
    this.full88Keys = full88Keys;
    this.notation = notation;

    this.keyRects.clear();
    this.keyElements.clear();
    this.container.innerHTML = '';

    let whiteCount = 0;
    for (let m = this.startMidi; m <= this.endMidi; m++) {
      if (!isBlackKey(m)) whiteCount++;
    }

    const whiteW = 1 / whiteCount;
    const blackW = whiteW * 0.62;
    let whiteIdx = 0;

    for (let m = this.startMidi; m <= this.endMidi; m++) {
      if (!isBlackKey(m)) {
        this.keyRects.set(m, { xNorm: whiteIdx * whiteW, wNorm: whiteW, isBlack: false });
        whiteIdx++;
      } else {
        this.keyRects.set(m, { xNorm: whiteIdx * whiteW - blackW / 2, wNorm: blackW, isBlack: true });
      }
    }

    const fragment = document.createDocumentFragment();
    for (let m = this.startMidi; m <= this.endMidi; m++) {
      const rect = this.keyRects.get(m);
      const isC = m % 12 === 0;

      const keyEl = document.createElement('div');
      keyEl.className = rect.isBlack ? 'piano-key-black' : `piano-key-white${isC ? ' is-c' : ''}`;
      keyEl.style.left = `${rect.xNorm * 100}%`;
      keyEl.style.width = `${rect.wNorm * 100}%`;
      keyEl.dataset.midi = m;

      const dot = document.createElement('div');
      dot.className = 'expected-dot';
      keyEl.appendChild(dot);

      const kbdChar = kbdHintMap?.get(m);
      if (kbdChar && !full88Keys) {
        const hint = document.createElement('span');
        hint.className = 'kbd-hint';
        hint.textContent = kbdChar;
        keyEl.appendChild(hint);
      }

      const label = document.createElement('span');
      label.className = 'key-label';
      label.dataset.defaultLabel = (!full88Keys && !rect.isBlack) || isC ? formatNoteName(m, notation) : '';
      label.textContent = label.dataset.defaultLabel;
      keyEl.appendChild(label);

      keyEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        keyEl.setPointerCapture?.(e.pointerId);
        this.onNoteOn?.(m, 0.8);
      });
      keyEl.addEventListener('pointerup', (e) => {
        e.preventDefault();
        this.onNoteOff?.(m);
      });
      keyEl.addEventListener('pointercancel', () => this.onNoteOff?.(m));

      this.keyElements.set(m, keyEl);
      fragment.appendChild(keyEl);
    }

    this.container.appendChild(fragment);
  }

  setNotation(notation = 'cde') {
    this.notation = notation;
    for (const [midi, el] of this.keyElements.entries()) {
      const rect = this.keyRects.get(midi);
      const isC = midi % 12 === 0;
      const labelEl = el.querySelector('.key-label');
      if (labelEl && rect) {
        labelEl.dataset.defaultLabel =
          (!this.full88Keys && !rect.isBlack) || isC ? formatNoteName(midi, notation) : '';
      }
    }
  }

  syncVisuals({ activePressedKeys, targetChord, isWaiting, isPlaying, notation = this.notation || 'cde' }) {
    const expectedMidis = new Set(
      targetChord.filter((n) => !n.hit).map((n) => n.midi)
    );

    for (const [midi, el] of this.keyElements.entries()) {
      const isExpected = isWaiting && expectedMidis.has(midi);
      el.classList.toggle('active', activePressedKeys.has(midi));
      el.classList.toggle('expected', isExpected);

      // Hedef tuşta nota adını (ör. C4 / Do4) daima net göster
      const labelEl = el.querySelector('.key-label');
      if (labelEl) {
        labelEl.textContent = isExpected ? formatNoteName(midi, notation) : labelEl.dataset.defaultLabel;
      }
    }

    if (isWaiting && expectedMidis.size > 0 && isPlaying) {
      const names = [...expectedMidis]
        .sort((a, b) => a - b)
        .map((m) => formatNoteName(m, notation))
        .join(' + ');
      this.waitIndicatorText.textContent = `Beklenen: ${names}`;
      this.waitIndicator.classList.remove('hidden');
      this.waitIndicator.classList.add('flex');
    } else {
      this.waitIndicator.classList.add('hidden');
      this.waitIndicator.classList.remove('flex');
    }
  }
}

// ============================================================================
// 2. DÜŞEN NOTALAR CANVAS MOTORU (PARILTI & IŞILTI PARÇACIK EFEKTİ DAHİL)
// ============================================================================
const MAX_SPARKLES = 750;

function createGlowSprite(size, innerStop, midStop) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const half = size / 2;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(255, 255, 255, ${innerStop})`);
  grad.addColorStop(0.28, `rgba(245, 245, 245, ${midStop})`);
  grad.addColorStop(0.62, `rgba(215, 215, 215, ${midStop * 0.25})`);
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function drawStarSparkle(ctx, glowSprite, x, y, radius, alpha, rot = 0) {
  ctx.save();
  ctx.translate(x, y);

  // Önceden çizilmiş yumuşak ışık halesi (yüksek performans)
  const glowSize = radius * 5.6;
  ctx.globalAlpha = alpha * 0.92;
  ctx.drawImage(glowSprite, -glowSize / 2, -glowSize / 2, glowSize, glowSize);

  ctx.rotate(rot);

  // Uzun, ince 4 köşeli yıldız kolları
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(0.75, radius * 0.24);
  ctx.lineCap = 'round';
  const arm = radius * 2.1;
  ctx.beginPath();
  ctx.moveTo(-arm, 0);
  ctx.lineTo(arm, 0);
  ctx.moveTo(0, -arm);
  ctx.lineTo(0, arm);
  ctx.stroke();

  // Büyük yıldızlarda zarif çapraz (8 köşeli) mikro parıltı
  if (radius >= 2.3) {
    const diag = arm * 0.45;
    ctx.globalAlpha = alpha * 0.55;
    ctx.lineWidth = Math.max(0.55, radius * 0.14);
    ctx.beginPath();
    ctx.moveTo(-diag, -diag);
    ctx.lineTo(diag, diag);
    ctx.moveTo(-diag, diag);
    ctx.lineTo(diag, -diag);
    ctx.stroke();
  }

  // Parlak merkez çekirdek
  ctx.globalAlpha = Math.min(1, alpha * 1.15);
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.7, radius * 0.4), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export class CanvasRenderer {
  constructor(canvas, wrapper) {
    this.canvas = canvas;
    this.wrapper = wrapper;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;

    // 60 FPS için önceden hazırlanmış optik ışık sprite'ları
    this.starGlowSprite = createGlowSprite(40, 0.95, 0.42);
    this.emberGlowSprite = createGlowSprite(28, 1.0, 0.36);

    // Parıltı ve ışıltı parçacık durumu
    this.particles = [];
    this.hitRipples = [];
    this.keyGlows = new Map(); // midi -> { intensity, velocity, emitAcc }
  }

  resize() {
    const rect = this.wrapper.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clearEffects() {
    this.particles.length = 0;
    this.hitRipples.length = 0;
    this.keyGlows.clear();
  }

  _spawnParticle(cx, kw, velocity, isBurst) {
    if (this.particles.length >= MAX_SPARKLES) {
      this.particles.shift();
    }
    const spread = Math.max(7, kw * (isBurst ? 0.58 : 0.46));
    const isStar = isBurst ? Math.random() < 0.44 : Math.random() < 0.32;
    const isBokeh = !isStar && Math.random() < 0.2;
    const speedScale = 0.72 + velocity * 0.78;

    let vx;
    let vy;
    if (isBurst) {
      // Yukarı ve iki yana doğru yelpaze şeklinde geniş saçılım (Rousseau / SeeMusic kıvılcım patlaması)
      const angle = -Math.PI * (0.12 + Math.random() * 0.76);
      const speed = (95 + Math.random() * 215) * speedScale;
      vx = Math.cos(angle) * speed * (0.85 + Math.random() * 0.45);
      vy = Math.sin(angle) * speed;
    } else {
      // Basılı tutarken zarifçe etrafa yayılıp yükselen yıldız tozu akışı
      const angle = -Math.PI * (0.24 + Math.random() * 0.52);
      const speed = (58 + Math.random() * 135) * speedScale;
      vx = Math.cos(angle) * speed * 0.85;
      vy = Math.sin(angle) * speed;
    }

    const x = cx + (Math.random() - 0.5) * spread * 2;
    const y = this.height - 1 - Math.random() * (isBurst ? 8 : 4);

    this.particles.push({
      x,
      y,
      prevX: x,
      prevY: y,
      vx,
      vy,
      age: 0,
      life: isBurst ? 0.85 + Math.random() * 1.15 : 0.75 + Math.random() * 0.95,
      size: isStar
        ? 1.7 + Math.random() * 2.5
        : isBokeh
          ? 2.8 + Math.random() * 3.2
          : 0.95 + Math.random() * 1.9,
      baseAlpha: isBokeh
        ? 0.2 + Math.random() * 0.22
        : (0.7 + Math.random() * 0.3) * (0.68 + velocity * 0.32),
      isStar,
      isBokeh,
      hasTrail: isBurst && !isBokeh && Math.random() < 0.55,
      rot: (Math.random() - 0.5) * 0.45,
      rotSpeed: (Math.random() - 0.5) * 1.4,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 7 + Math.random() * 14,
      swayAmp: 18 + Math.random() * 34,
      swayFreq: 2.0 + Math.random() * 3.2,
    });
  }

  triggerKeySparkle(midi, keyRects, velocity = 0.8) {
    if (this.width <= 0 || this.height <= 0 || !keyRects) return;
    const rect = keyRects.get(midi);
    if (!rect) return;

    const vel = Math.max(0.15, Math.min(1, velocity));
    this.keyGlows.set(midi, { intensity: 1.0, velocity: vel, emitAcc: 0 });

    const kw = rect.wNorm * this.width;
    const cx = (rect.xNorm + rect.wNorm / 2) * this.width;

    // Vuruş çizgisinde anlık genişleyen çift katmanlı ışık halkası
    this.hitRipples.push({
      x: cx,
      startR: Math.max(6, kw * 0.35),
      endR: Math.max(30, kw * (2.2 + vel * 1.05)),
      age: 0,
      life: 0.34 + vel * 0.14,
      alpha: 0.62 + vel * 0.33,
    });
    if (this.hitRipples.length > 42) {
      this.hitRipples.shift();
    }

    // Tuşa basıldığında etrafa ve yukarı yoğun şekilde dağılan yıldız kıvılcımları
    const count = Math.round(24 + vel * 30);
    for (let i = 0; i < count; i++) {
      this._spawnParticle(cx, kw, vel, true);
    }
  }

  _updateEffects(dt, keyRects, activePressedKeys) {
    // Basılı tuşların parıltısını canlı tut ve sürekli zengin ışıltı yay
    for (const midi of activePressedKeys) {
      let glow = this.keyGlows.get(midi);
      if (!glow) {
        glow = { intensity: 1.0, velocity: 0.75, emitAcc: 0 };
        this.keyGlows.set(midi, glow);
      } else {
        glow.intensity = Math.min(1.0, glow.intensity + dt * 12);
      }

      const rect = keyRects.get(midi);
      if (rect) {
        glow.emitAcc += dt * (24 + glow.velocity * 28);
        const kw = rect.wNorm * this.width;
        const cx = (rect.xNorm + rect.wNorm / 2) * this.width;
        while (glow.emitAcc >= 1) {
          glow.emitAcc -= 1;
          this._spawnParticle(cx, kw, glow.velocity, false);
        }
      }
    }

    // Bırakılan tuşların parıltısını yumuşakça sönümle
    for (const [midi, glow] of this.keyGlows.entries()) {
      if (!activePressedKeys.has(midi)) {
        glow.intensity -= dt * 3.8;
        if (glow.intensity <= 0.01) {
          this.keyGlows.delete(midi);
        }
      }
    }

    // Parçacık fiziği (geniş saçılım, hafif kaldırma kuvveti, salınım ve sönüm)
    const dragX = Math.pow(0.42, dt);
    const dragY = Math.pow(0.56, dt);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life || p.y < -28 || p.x < -28 || p.x > this.width + 28) {
        this.particles.splice(i, 1);
        continue;
      }
      p.prevX = p.x;
      p.prevY = p.y;
      p.vx *= dragX;
      p.vy = p.vy * dragY - 18 * dt; // Hafif yukarı süzülme
      p.x += p.vx * dt + Math.sin(p.age * p.swayFreq + p.phase) * p.swayAmp * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;
    }

    // Vuruş halkaları
    for (let i = this.hitRipples.length - 1; i >= 0; i--) {
      const r = this.hitRipples[i];
      r.age += dt;
      if (r.age >= r.life) {
        this.hitRipples.splice(i, 1);
      }
    }
  }

  _renderSparklesAndBloom(keyRects) {
    const { ctx, width: canvasWidth, height: canvasHeight } = this;
    if (this.keyGlows.size === 0 && this.particles.length === 0 && this.hitRipples.length === 0) {
      return;
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1) Vuruş çizgisi parıltı halesi (basılı ve yeni bırakılmış tuşların üstünde)
    for (const [midi, glow] of this.keyGlows.entries()) {
      const rect = keyRects.get(midi);
      if (!rect) continue;

      const x = rect.xNorm * canvasWidth;
      const w = rect.wNorm * canvasWidth;
      const cx = x + w / 2;
      const intensity = glow.intensity;
      const velBoost = 0.74 + glow.velocity * 0.26;

      // Yumuşak geniş dairesel parıltı (hit-line bloom)
      const outerR = Math.max(34, w * (2.5 + glow.velocity * 0.85));
      const bloomGrad = ctx.createRadialGradient(cx, canvasHeight, 1, cx, canvasHeight, outerR);
      bloomGrad.addColorStop(0, `rgba(255, 255, 255, ${0.78 * intensity * velBoost})`);
      bloomGrad.addColorStop(0.28, `rgba(245, 245, 245, ${0.38 * intensity * velBoost})`);
      bloomGrad.addColorStop(0.62, `rgba(210, 210, 210, ${0.12 * intensity * velBoost})`);
      bloomGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = bloomGrad;
      ctx.beginPath();
      ctx.arc(cx, canvasHeight, outerR, Math.PI, 0);
      ctx.fill();

      // Tuş genişliği boyunca yoğun parlak temas çizgisi
      const coreGrad = ctx.createLinearGradient(0, canvasHeight, 0, canvasHeight - 22);
      coreGrad.addColorStop(0, `rgba(255, 255, 255, ${0.98 * intensity})`);
      coreGrad.addColorStop(0.45, `rgba(255, 255, 255, ${0.36 * intensity})`);
      coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = coreGrad;
      ctx.fillRect(x - 1, canvasHeight - 22, w + 2, 22);
    }

    // 2) Genişleyen vuruş parıltı yayları
    for (const rip of this.hitRipples) {
      const t = rip.age / rip.life;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const radius = rip.startR + (rip.endR - rip.startR) * easeOut;
      const alpha = rip.alpha * Math.pow(1 - t, 1.8);

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = Math.max(0.8, 2.2 * (1 - t));
      ctx.beginPath();
      ctx.arc(rip.x, canvasHeight, radius, Math.PI, 0);
      ctx.stroke();
    }

    // 3) Etrafa dağılan yükselen yıldızlar, kıvılcım izleri ve ışıltılar
    for (const p of this.particles) {
      const progress = p.age / p.life;
      const fadeIn = Math.min(1, p.age / 0.045);
      const fadeOut = Math.pow(1 - progress, 1.35);
      const twinkle = 0.62 + 0.38 * Math.sin(p.age * p.twinkleSpeed + p.phase);
      const alpha = Math.max(0, Math.min(1, p.baseAlpha * fadeIn * fadeOut * twinkle));
      if (alpha <= 0.015) continue;

      // Hızlı fırlayan kıvılcımlarda ince ışık izi (motion streak)
      if (p.hasTrail && progress < 0.45) {
        const dx = p.x - p.prevX;
        const dy = p.y - p.prevY;
        if (dx * dx + dy * dy > 1.2) {
          ctx.globalAlpha = alpha * 0.45 * (1 - progress / 0.45);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(0.7, p.size * 0.45);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x - dx * 2.4, p.y - dy * 2.4);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
      }

      if (p.isStar) {
        drawStarSparkle(
          ctx,
          this.starGlowSprite,
          p.x,
          p.y,
          p.size * (0.72 + 0.42 * (1 - progress)),
          alpha,
          p.rot
        );
      } else if (p.isBokeh) {
        const d = p.size * 4.4;
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.emberGlowSprite, p.x - d / 2, p.y - d / 2, d, d);
      } else {
        const d = p.size * 4.8;
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.emberGlowSprite, p.x - d / 2, p.y - d / 2, d, d);
      }
    }

    ctx.restore();
  }

  render({
    keyRects,
    currentTime,
    dt = 0.016,
    bpm = 120,
    speed = 1.0,
    notation = 'cde',
    activePressedKeys,
    isWaiting,
    targetChord,
    notes,
    isNoteActiveForHand,
  }) {
    const { ctx, width: canvasWidth, height: canvasHeight } = this;

    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    if (canvasWidth <= 0 || canvasHeight <= 0) return;

    this._updateEffects(dt, keyRects, activePressedKeys);

    // Dikey tuş ve oktav çizgileri
    for (const [midi, rect] of keyRects.entries()) {
      if (rect.isBlack) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
        ctx.fillRect(rect.xNorm * canvasWidth, 0, rect.wNorm * canvasWidth, canvasHeight);
      } else if (midi % 12 === 0) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.075)';
        ctx.lineWidth = 1;
        const x = Math.round(rect.xNorm * canvasWidth) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvasHeight);
        ctx.stroke();
      }
    }

    // Yatay vuruş (BPM) zaman ızgarası — hız çarpanıyla senkronize akış
    const pxPerSec = canvasHeight / LOOKAHEAD_SEC;
    const step = bpm > 0 ? 60 / bpm : 0.5;
    const firstGrid = Math.ceil(currentTime / step) * step;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    for (let t = firstGrid; t < currentTime + LOOKAHEAD_SEC; t += step) {
      const y = Math.round(canvasHeight - (t - currentTime) * pxPerSec) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvasWidth, y);
      ctx.stroke();
    }

    // Basılı tuş ışık sütunu (yumuşak sönümlemeli & şiddete duyarlı)
    for (const [midi, glow] of this.keyGlows.entries()) {
      const rect = keyRects.get(midi);
      if (!rect) continue;
      const x = rect.xNorm * canvasWidth;
      const w = rect.wNorm * canvasWidth;
      const beamHeight = canvasHeight * (0.44 + glow.velocity * 0.18);
      const beamTop = canvasHeight - beamHeight;
      const peakAlpha = (0.14 + glow.velocity * 0.14) * glow.intensity;
      const grad = ctx.createLinearGradient(0, canvasHeight, 0, beamTop);
      grad.addColorStop(0, `rgba(255, 255, 255, ${peakAlpha})`);
      grad.addColorStop(0.35, `rgba(255, 255, 255, ${peakAlpha * 0.42})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, beamTop, w, beamHeight);
    }

    const targetIds = new Set(
      isWaiting ? targetChord.filter((n) => !n.hit).map((n) => n.id) : []
    );

    const winStart = currentTime - 0.5;
    const winEnd = currentTime + LOOKAHEAD_SEC + 0.2;

    for (const note of notes) {
      const noteEnd = note.time + note.duration;
      if (noteEnd < winStart || note.time > winEnd) continue;

      const rect = keyRects.get(note.midi);
      if (!rect) continue;

      const pad = rect.isBlack ? 1 : 2;
      const x = rect.xNorm * canvasWidth + pad;
      const w = Math.max(4, rect.wNorm * canvasWidth - pad * 2);
      const yBottom = canvasHeight - (note.time - currentTime) * pxPerSec;
      const h = Math.max(8, note.duration * pxPerSec);
      const yTop = yBottom - h;

      const activeHand = isNoteActiveForHand(note);
      const isTarget = targetIds.has(note.id);
      const isRight = note.hand === 'right';

      ctx.save();

      if (!activeHand) {
        // Pasif el notaları: %18 opaklık
        ctx.globalAlpha = 0.18;
      } else if (note.hit) {
        ctx.globalAlpha = 0.25;
      }

      if (isTarget) {
        ctx.shadowColor = 'rgba(255, 255, 255, 0.95)';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#FFFFFF';
      } else if (isRight) {
        // Sağ El: Keskin Beyaz
        ctx.fillStyle = '#FFFFFF';
      } else {
        // Sol El: Orta Gri + Açık Gri Çerçeve
        ctx.fillStyle = '#7A7A7A';
      }

      drawRoundedRect(ctx, x, yTop, w, h, 4);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.lineWidth = isTarget ? 1.5 : 1;
      ctx.strokeStyle = isTarget ? '#FFFFFF' : isRight ? 'rgba(10, 10, 10, 0.7)' : '#CCCCCC';
      ctx.stroke();

      // Nota bloğunda yer varsa nota adını yaz
      if (activeHand && h >= 18 && w >= 16) {
        const label = formatNoteName(note.midi, notation);
        const fontSize = label.length >= 4 && w < 26 ? 7.5 : 9;
        ctx.fillStyle = isRight || isTarget ? '#0A0A0A' : '#FFFFFF';
        ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(label, x + w / 2, yBottom - 4, w - 2);
      }

      ctx.restore();
    }

    // Notaların üzerine binen optik vuruş parıltısı ve ışıltı kıvılcımları
    this._renderSparklesAndBloom(keyRects);
  }
}
