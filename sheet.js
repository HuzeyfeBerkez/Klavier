/**
 * KLAVIER — Akan Porte Motoru (Klasik Büyük Porte / Grand Staff)
 * Yüksek kontrastlı siyah-beyaz minimalist nota okuma görünümü.
 */
import { formatNoteName } from './midi.js';

export const SHEET_LOOKAHEAD_SEC = 4.2;

// Kromatik perde (0..11) -> Diyatonik basamak (0=C, 1=D, 2=E, 3=F, 4=G, 5=A, 6=B)
const DIATONIC_IN_OCTAVE = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const SHARP_IN_OCTAVE = [false, true, false, true, false, false, true, false, true, false, true, false];

// Porte çizgi referansları (mutlak diyatonik basamak: C4 = 4*7 + 0 = 28)
const TREBLE_BOTTOM_STEP = 30; // E4 (Alt çizgi)
const TREBLE_MIDDLE_STEP = 34; // B4 (Orta çizgi)
const TREBLE_TOP_STEP = 38;    // F5 (Üst çizgi)

const BASS_BOTTOM_STEP = 18;   // G2 (Alt çizgi)
const BASS_MIDDLE_STEP = 22;   // D3 (Orta çizgi)
const BASS_TOP_STEP = 26;      // A3 (Üst çizgi)

export function midiToDiatonic(midi) {
  const octave = Math.floor(midi / 12) - 1;
  const pc = ((midi % 12) + 12) % 12;
  return {
    step: octave * 7 + DIATONIC_IN_OCTAVE[pc],
    isSharp: SHARP_IN_OCTAVE[pc],
  };
}

// ============================================================================
// VEKTÖREL ANAHTAR, AKOLAD & DİYEZ ÇİZİMLERİ (Font bağımsız, 100% offline)
// ============================================================================

/**
 * Sol Anahtarı (Treble Clef) — merkez sarmalı tam G4 (2. çizgi) üzerinde hizalı.
 */
function drawTrebleClef(ctx, cx, yG4, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ana gövde ve G4 sarmalı
  ctx.lineWidth = Math.max(1.7, s * 0.145);
  ctx.beginPath();
  // G4 çizgisi etrafındaki iç sarmal
  ctx.moveTo(cx + s * 0.08, yG4 + s * 0.1);
  ctx.bezierCurveTo(
    cx - s * 0.35, yG4 - s * 0.05,
    cx - s * 0.32, yG4 - s * 0.85,
    cx + s * 0.18, yG4 - s * 0.82
  );
  ctx.bezierCurveTo(
    cx + s * 0.78, yG4 - s * 0.78,
    cx + s * 0.82, yG4 + s * 0.38,
    cx + s * 0.02, yG4 + s * 0.88
  );
  ctx.bezierCurveTo(
    cx - s * 0.92, yG4 + s * 0.82,
    cx - s * 0.96, yG4 - s * 0.72,
    cx - s * 0.02, yG4 - s * 1.85
  );
  // Üst tepe halkası (F5 üstüne uzanan kıvrım)
  ctx.bezierCurveTo(
    cx + s * 0.52, yG4 - s * 2.55,
    cx + s * 0.44, yG4 - s * 3.65,
    cx + s * 0.04, yG4 - s * 3.78
  );
  ctx.bezierCurveTo(
    cx - s * 0.32, yG4 - s * 3.68,
    cx - s * 0.36, yG4 - s * 2.55,
    cx - s * 0.06, yG4 - s * 1.1
  );
  // Merkezden aşağıya inen dikey gövde ve kuyruk kıvrımı
  ctx.lineTo(cx + s * 0.16, yG4 + s * 1.65);
  ctx.bezierCurveTo(
    cx + s * 0.22, yG4 + s * 2.25,
    cx - s * 0.28, yG4 + s * 2.42,
    cx - s * 0.44, yG4 + s * 2.08
  );
  ctx.stroke();

  // Alt kuyruk ucu noktası
  ctx.beginPath();
  ctx.arc(cx - s * 0.44, yG4 + s * 1.98, Math.max(1.8, s * 0.16), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Fa Anahtarı (Bass Clef) — büyük baş noktası F3 (4. çizgi) üzerinde,
 * iki nokta F3 çizgisinin hemen üst ve alt aralığında.
 */
function drawBassClef(ctx, cx, yF3, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // F3 çizgisindeki dolu baş noktası
  const headX = cx - s * 0.46;
  ctx.beginPath();
  ctx.arc(headX, yF3, Math.max(2.6, s * 0.28), 0, Math.PI * 2);
  ctx.fill();

  // Kavisli Fa gövdesi (F3 -> A3 üst yayı -> B2/G2 aşağı kavis)
  ctx.lineWidth = Math.max(2.1, s * 0.21);
  ctx.beginPath();
  ctx.moveTo(headX, yF3);
  ctx.bezierCurveTo(
    headX - s * 0.05, yF3 - s * 1.05,
    cx + s * 0.65, yF3 - s * 1.15,
    cx + s * 0.62, yF3 + s * 0.18
  );
  ctx.bezierCurveTo(
    cx + s * 0.58, yF3 + s * 1.25,
    cx - s * 0.18, yF3 + s * 2.05,
    cx - s * 0.72, yF3 + s * 2.45
  );
  ctx.stroke();

  // Sağdaki iki referans noktası (F3 çizgisini çevreler)
  const dotX = cx + s * 1.02;
  const dotR = Math.max(1.7, s * 0.16);
  ctx.beginPath();
  ctx.arc(dotX, yF3 - s * 0.46, dotR, 0, Math.PI * 2);
  ctx.arc(dotX, yF3 + s * 0.46, dotR, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Büyük Porte Akoladı (Grand Staff Brace) ve sol birleştirme çizgisi.
 */
function drawGrandStaffBrace(ctx, xBar, yTop, yBottom, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Dikey sistem çizgisi
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(xBar, yTop);
  ctx.lineTo(xBar, yBottom);
  ctx.stroke();

  // Sade monokrom akolad yayı
  const yMid = (yTop + yBottom) / 2;
  const h = yBottom - yTop;
  const bx = xBar - 5;
  const bulge = Math.min(11, h * 0.07);

  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(bx, yTop);
  ctx.bezierCurveTo(
    bx - bulge, yTop + h * 0.08,
    bx - bulge * 0.25, yMid - h * 0.08,
    bx - bulge * 1.15, yMid
  );
  ctx.bezierCurveTo(
    bx - bulge * 0.25, yMid + h * 0.08,
    bx - bulge, yBottom - h * 0.08,
    bx, yBottom
  );
  ctx.stroke();

  ctx.restore();
}

/**
 * Diyez (#) işareti — nota başının soluna temiz vektörel çizim.
 */
function drawSharp(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';

  const vHalf = s * 0.62;
  const vSep = s * 0.19;
  const hHalf = s * 0.36;
  const hSep = s * 0.21;
  const slant = s * 0.1;

  // İki dikey çizgi
  ctx.lineWidth = Math.max(1.1, s * 0.095);
  ctx.beginPath();
  ctx.moveTo(cx - vSep, cy - vHalf + slant * 0.5);
  ctx.lineTo(cx - vSep, cy + vHalf + slant * 0.5);
  ctx.moveTo(cx + vSep, cy - vHalf - slant * 0.5);
  ctx.lineTo(cx + vSep, cy + vHalf - slant * 0.5);
  ctx.stroke();

  // İki hafif eğik kalın yatay çizgi
  ctx.lineWidth = Math.max(1.8, s * 0.155);
  ctx.beginPath();
  ctx.moveTo(cx - hHalf, cy - hSep + slant);
  ctx.lineTo(cx + hHalf, cy - hSep - slant);
  ctx.moveTo(cx - hHalf, cy + hSep + slant);
  ctx.lineTo(cx + hHalf, cy + hSep - slant);
  ctx.stroke();

  ctx.restore();
}

// ============================================================================
// AKAN PORTE (GRAND STAFF) CANVAS RENDERER
// ============================================================================
export class SheetRenderer {
  constructor(canvas, wrapper) {
    this.canvas = canvas;
    this.wrapper = wrapper;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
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

  _computeLayout() {
    const w = this.width;
    const h = this.height;

    // 5+5 çizgi + orta boşluk + üst/alt ek çizgi payı (~16.5 birim lineSpacing)
    const lineSpacing = Math.max(9.5, Math.min(16, h / 16.5));
    const staffHeight = lineSpacing * 4;
    const staffGap = Math.max(lineSpacing * 3.8, Math.min(lineSpacing * 5.2, h * 0.2));
    const totalHeight = staffHeight * 2 + staffGap;

    const topY = Math.round((h - totalHeight) / 2);
    const trebleTopY = topY;
    const trebleBottomY = trebleTopY + staffHeight;
    const bassTopY = trebleBottomY + staffGap;
    const bassBottomY = bassTopY + staffHeight;

    const leftBarX = Math.max(22, Math.min(34, w * 0.03));
    const clefX = leftBarX + Math.max(24, lineSpacing * 2.0);
    const playheadX = Math.round(clefX + Math.max(46, lineSpacing * 4.0));
    const rightMargin = 16;
    const scrollWidth = Math.max(120, w - playheadX - rightMargin);

    return {
      lineSpacing,
      trebleTopY,
      trebleBottomY,
      bassTopY,
      bassBottomY,
      leftBarX,
      clefX,
      playheadX,
      rightEdge: w - rightMargin,
      scrollWidth,
    };
  }

  _stepToY(step, isTreble, layout) {
    const bottomY = isTreble ? layout.trebleBottomY : layout.bassBottomY;
    const bottomStep = isTreble ? TREBLE_BOTTOM_STEP : BASS_BOTTOM_STEP;
    return bottomY - (step - bottomStep) * (layout.lineSpacing / 2);
  }

  _drawStaffLines(yTop, xStart, xEnd, lineSpacing, alpha) {
    const { ctx } = this;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const y = Math.round(yTop + i * lineSpacing) + 0.5;
      ctx.beginPath();
      ctx.moveTo(xStart, y);
      ctx.lineTo(xEnd, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawLedgerLines(x, step, isTreble, layout, rx, color, alpha) {
    const { ctx } = this;
    const bottomStep = isTreble ? TREBLE_BOTTOM_STEP : BASS_BOTTOM_STEP;
    const topStep = isTreble ? TREBLE_TOP_STEP : BASS_TOP_STEP;
    const halfLen = rx + Math.max(4.5, layout.lineSpacing * 0.36);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.25;

    if (step <= bottomStep - 2) {
      for (let ls = bottomStep - 2; ls >= step; ls -= 2) {
        const y = Math.round(this._stepToY(ls, isTreble, layout)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x - halfLen, y);
        ctx.lineTo(x + halfLen, y);
        ctx.stroke();
      }
    } else if (step >= topStep + 2) {
      for (let ls = topStep + 2; ls <= step; ls += 2) {
        const y = Math.round(this._stepToY(ls, isTreble, layout)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x - halfLen, y);
        ctx.lineTo(x + halfLen, y);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  _drawNote({
    x,
    y,
    step,
    isSharp,
    isTreble,
    beats,
    isTarget,
    isHit,
    activeHand,
    fadeAlpha,
    color,
    layout,
    labelText,
    labelAlpha,
  }) {
    const { ctx } = this;
    const s = layout.lineSpacing;
    const rx = s * 0.54;
    const ry = s * 0.39;

    const isWhole = beats >= 3.2;
    const isHalf = !isWhole && beats >= 1.6;
    const isHollow = isWhole || isHalf;
    const isEighth = beats < 0.72;
    const isSixteenth = beats < 0.36;

    const middleStep = isTreble ? TREBLE_MIDDLE_STEP : BASS_MIDDLE_STEP;
    const stemUp = step < middleStep;

    let baseAlpha = 1.0;
    if (!activeHand) {
      baseAlpha = 0.2;
    } else if (isHit && !isTarget) {
      baseAlpha = 0.28;
    }
    const alpha = Math.max(0, Math.min(1, baseAlpha * fadeAlpha));
    if (alpha <= 0.01) return;

    // Ek çizgiler (Ledger Lines)
    this._drawLedgerLines(x, step, isTreble, layout, rx, isTarget ? '#FFFFFF' : color, alpha * 0.85);

    ctx.save();
    ctx.globalAlpha = alpha;

    if (isTarget) {
      // Bekleme Modu hedef nota vurgusu
      ctx.shadowColor = 'rgba(255, 255, 255, 0.95)';
      ctx.shadowBlur = 16;

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, y, rx * 1.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Diyez işareti (nota başının solunda)
    if (isSharp) {
      drawSharp(ctx, x - rx - s * 0.58, y, s, color);
    }

    // Nota başı (hafif eğimli klasik oval)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(isWhole ? -0.1 : -0.3);

    if (isHollow) {
      // Uzun notalar: içi boş oval (arka plan rengiyle dolgu + net beyaz/gri kontur)
      ctx.fillStyle = '#0A0A0A';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.8, s * 0.165);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Kısa notalar: içi dolu oval
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Nota sapı (Stem) ve bayrak (Flag)
    if (!isWhole) {
      const stemLen = s * 3.15;
      const stemX = stemUp ? x + rx - 0.9 : x - rx + 0.9;
      const stemYStart = y;
      const stemYEnd = stemUp ? y - stemLen : y + stemLen;

      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.35, s * 0.115);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(stemX, stemYStart);
      ctx.lineTo(stemX, stemYEnd);
      ctx.stroke();

      // Sekizlik / Onaltılık bayrak
      if (isEighth) {
        const dir = stemUp ? 1 : -1;
        const drawFlag = (offsetY) => {
          ctx.beginPath();
          ctx.moveTo(stemX, stemYEnd + offsetY);
          ctx.bezierCurveTo(
            stemX + s * 0.65,
            stemYEnd + offsetY + dir * s * 0.45,
            stemX + s * 0.72,
            stemYEnd + offsetY + dir * s * 1.15,
            stemX + s * 0.28,
            stemYEnd + offsetY + dir * s * 1.65
          );
          ctx.stroke();
        };
        drawFlag(0);
        if (isSixteenth) {
          drawFlag(dir * s * 0.55);
        }
      }
    }

    ctx.restore();

    // Çalma çizgisine yaklaşan aktif nota etiketi (C D E / Do Re Mi)
    if (labelText && labelAlpha > 0.04) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, labelAlpha * fadeAlpha);
      const fontSize = Math.max(9.5, Math.min(11, s * 0.78));
      ctx.font = `${isTarget ? 700 : 600} ${fontSize}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = stemUp ? 'top' : 'bottom';

      const labelY = stemUp ? y + ry + 5 : y - ry - 5;
      const metrics = ctx.measureText(labelText);
      const pillW = metrics.width + 8;
      const pillH = fontSize + 4;
      const pillX = x - pillW / 2;
      const pillY = stemUp ? labelY - 1 : labelY - pillH + 1;

      // Arka plan okunabilirlik hapı (porte çizgileriyle çakışmayı önler)
      ctx.fillStyle = isTarget ? '#FFFFFF' : 'rgba(10, 10, 10, 0.88)';
      ctx.beginPath();
      ctx.roundRect?.(pillX, pillY, pillW, pillH, 3);
      if (!ctx.roundRect) {
        ctx.rect(pillX, pillY, pillW, pillH);
      }
      ctx.fill();

      if (!isTarget) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      ctx.fillStyle = isTarget ? '#0A0A0A' : '#F5F5F5';
      ctx.fillText(labelText, x, stemUp ? labelY + 1 : labelY - 1);
      ctx.restore();
    }
  }

  render({
    currentTime,
    bpm = 120,
    handMode = 'both',
    notation = 'cde',
    isWaiting = false,
    targetChord = [],
    notes = [],
    isNoteActiveForHand,
  }) {
    const { ctx, width: w, height: h } = this;

    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, w, h);
    if (w <= 0 || h <= 0) return;

    const layout = this._computeLayout();
    const {
      lineSpacing,
      trebleTopY,
      trebleBottomY,
      bassTopY,
      bassBottomY,
      leftBarX,
      clefX,
      playheadX,
      rightEdge,
      scrollWidth,
    } = layout;

    const trebleActive = handMode === 'both' || handMode === 'right';
    const bassActive = handMode === 'both' || handMode === 'left';

    // 1) Büyük Porte Çizgileri (Üst: Sol Anahtarı / Sağ El, Alt: Fa Anahtarı / Sol El)
    this._drawStaffLines(trebleTopY, leftBarX, rightEdge, lineSpacing, trebleActive ? 0.34 : 0.11);
    this._drawStaffLines(bassTopY, leftBarX, rightEdge, lineSpacing, bassActive ? 0.34 : 0.11);

    // 2) Akolad (Grand Staff Brace) ve Anahtar Sembolleri
    drawGrandStaffBrace(ctx, leftBarX, trebleTopY, bassBottomY, 'rgba(255, 255, 255, 0.55)');

    const yG4 = trebleBottomY - lineSpacing; // Treble 2. çizgi (G4)
    const yF3 = bassBottomY - lineSpacing * 3; // Bass 4. çizgi (F3)
    drawTrebleClef(
      ctx,
      clefX,
      yG4,
      lineSpacing,
      trebleActive ? 'rgba(255, 255, 255, 0.92)' : 'rgba(255, 255, 255, 0.22)'
    );
    drawBassClef(
      ctx,
      clefX,
      yF3,
      lineSpacing,
      bassActive ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.22)'
    );

    // 3) Akan Ölçü / Vuruş Çizgileri (BPM ile senkronize, sağdan sola)
    const beatSec = bpm > 0 ? 60 / bpm : 0.5;
    const pxPerSec = scrollWidth / SHEET_LOOKAHEAD_SEC;
    const firstBeatIdx = Math.ceil(currentTime / beatSec);
    const lastBeatIdx = Math.floor((currentTime + SHEET_LOOKAHEAD_SEC) / beatSec);

    ctx.save();
    for (let bi = firstBeatIdx; bi <= lastBeatIdx; bi++) {
      const t = bi * beatSec;
      const x = Math.round(playheadX + (t - currentTime) * pxPerSec) + 0.5;
      if (x <= playheadX + 2 || x >= rightEdge) continue;

      const isMeasure = bi % 4 === 0;
      ctx.strokeStyle = isMeasure ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.045)';
      ctx.lineWidth = isMeasure ? 1.1 : 1;

      if (isMeasure) {
        // Ölçü çizgisi tüm Büyük Porte boyunca
        ctx.beginPath();
        ctx.moveTo(x, trebleTopY);
        ctx.lineTo(x, bassBottomY);
        ctx.stroke();
      } else {
        // Hafif vuruş kılavuzları her porte içinde
        ctx.beginPath();
        ctx.moveTo(x, trebleTopY);
        ctx.lineTo(x, trebleBottomY);
        ctx.moveTo(x, bassTopY);
        ctx.lineTo(x, bassBottomY);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 4) Dikey Çalma Çizgisi (Playhead)
    ctx.save();
    const phTop = Math.max(12, trebleTopY - lineSpacing * 2.2);
    const phBottom = Math.min(h - 12, bassBottomY + lineSpacing * 2.2);

    // Hafif parıltılı dikey şerit
    const phGrad = ctx.createLinearGradient(playheadX - 10, 0, playheadX + 10, 0);
    phGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    phGrad.addColorStop(0.5, isWaiting ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.08)');
    phGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = phGrad;
    ctx.fillRect(playheadX - 10, phTop, 20, phBottom - phTop);

    ctx.strokeStyle = isWaiting ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = isWaiting ? 2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.round(playheadX) + 0.5, phTop);
    ctx.lineTo(Math.round(playheadX) + 0.5, phBottom);
    ctx.stroke();
    ctx.restore();

    // 5) Görünür Notaları Topla ve Çiz
    const targetIds = new Set(
      isWaiting ? targetChord.filter((n) => !n.hit).map((n) => n.id) : []
    );

    const pastFadeSec = 0.35;
    const winStart = currentTime - pastFadeSec;
    const winEnd = currentTime + SHEET_LOOKAHEAD_SEC + 0.25;

    const visibleNotes = [];
    for (const note of notes) {
      if (note.time < winStart || note.time > winEnd) continue;
      visibleNotes.push(note);
    }

    // Aynı anda ve 1 basamak mesafedeki ikili akorlarda (2'li aralık) nota başlarını çakıştırmamak için mikro yatay kaydırma
    const xOffsets = new Map();
    for (let i = 0; i < visibleNotes.length; i++) {
      const a = visibleNotes[i];
      const aStaff = a.hand === 'right';
      const aDia = midiToDiatonic(a.midi);
      for (let j = i + 1; j < visibleNotes.length; j++) {
        const b = visibleNotes[j];
        if (Math.abs(b.time - a.time) > 0.04) break;
        const bStaff = b.hand === 'right';
        if (aStaff !== bStaff) continue;
        const bDia = midiToDiatonic(b.midi);
        if (Math.abs(bDia.step - aDia.step) === 1 && !xOffsets.has(b.id)) {
          xOffsets.set(b.id, lineSpacing * 0.92);
        }
      }
    }

    // Çalma çizgisine yaklaşan aktif notaların etiket çakışmasını azaltmak için yaklaşım penceresi
    const labelApproachSec = 1.35;

    for (const note of visibleNotes) {
      const isTreble = note.hand === 'right';
      const { step, isSharp } = midiToDiatonic(note.midi);
      const dt = note.time - currentTime;

      const x = playheadX + dt * pxPerSec + (xOffsets.get(note.id) || 0);
      if (x < clefX + lineSpacing * 1.4 || x > rightEdge + 12) continue;

      const y = this._stepToY(step, isTreble, layout);
      const activeHand = isNoteActiveForHand(note);
      const isTarget = targetIds.has(note.id);
      const beats = note.duration / beatSec;

      // Sol taraftan anahtarlara çarpmadan yumuşak çıkış
      let fadeAlpha = 1.0;
      if (dt < 0 && !isTarget) {
        fadeAlpha = Math.max(0, 1 + dt / pastFadeSec);
      } else if (dt > SHEET_LOOKAHEAD_SEC - 0.35) {
        fadeAlpha = Math.max(0, (SHEET_LOOKAHEAD_SEC + 0.15 - dt) / 0.5);
      }

      const color = isTarget
        ? '#FFFFFF'
        : isTreble
          ? '#FFFFFF'
          : '#B8B8B8';

      // Yaklaşan aktif nota etiketi (karmaşa yaratmadan yalnızca çalma çizgisine yaklaşanlarda)
      let labelText = null;
      let labelAlpha = 0;
      if (activeHand && (!note.hit || isTarget)) {
        if (isTarget) {
          labelText = formatNoteName(note.midi, notation);
          labelAlpha = 1.0;
        } else if (dt >= -0.05 && dt <= labelApproachSec) {
          labelText = formatNoteName(note.midi, notation);
          // Sağdan yaklaşırken yumuşakça belirir
          const tNorm = 1 - Math.max(0, dt) / labelApproachSec;
          labelAlpha = Math.min(0.95, 0.25 + tNorm * 0.85);
        }
      }

      this._drawNote({
        x,
        y,
        step,
        isSharp,
        isTreble,
        beats,
        isTarget,
        isHit: note.hit,
        activeHand,
        fadeAlpha,
        color,
        layout,
        labelText,
        labelAlpha,
      });
    }
  }
}
