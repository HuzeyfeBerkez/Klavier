/**
 * KLAVIER — Müzik Yardımcıları, SMF (.mid) Ayrıştırıcı, Demo Parçalar & Web MIDI API
 */

// ============================================================================
// 1. MÜZİK TEORİSİ YARDIMCILARI
// ============================================================================
export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const SOLFEGE_NAMES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
export const BLACK_OFFSETS = new Set([1, 3, 6, 8, 10]);

export function isBlackKey(midi) {
  return BLACK_OFFSETS.has(midi % 12);
}

export function midiToName(midi) {
  const octave = Math.floor(midi / 12) - 1;
  return NOTE_NAMES[midi % 12] + octave;
}

export function formatNoteName(midi, notation = 'cde') {
  const octave = Math.floor(midi / 12) - 1;
  const names = notation === 'solfege' ? SOLFEGE_NAMES : NOTE_NAMES;
  return names[midi % 12] + octave;
}

// ============================================================================
// 2. PURE JS STANDARD MIDI FILE (.mid) AYRIŞTIRICISI (SMF Type 0 & Type 1)
// ============================================================================
export function parseMidiFile(arrayBuffer, fallbackTitle = 'Uploaded MIDI') {
  const data = new DataView(arrayBuffer);
  let offset = 0;

  function readString(len) {
    let str = '';
    for (let i = 0; i < len; i++) str += String.fromCharCode(data.getUint8(offset++));
    return str;
  }
  function readUint32() {
    const val = data.getUint32(offset, false);
    offset += 4;
    return val;
  }
  function readUint16() {
    const val = data.getUint16(offset, false);
    offset += 2;
    return val;
  }
  function readUint8() {
    return data.getUint8(offset++);
  }
  function readVLQ() {
    let value = 0;
    let byte;
    do {
      byte = readUint8();
      value = (value << 7) | (byte & 0x7f);
    } while (byte & 0x80);
    return value;
  }

  if (arrayBuffer.byteLength < 14 || readString(4) !== 'MThd') {
    throw new Error('Invalid MIDI file (MThd header not found).');
  }

  const headerLen = readUint32();
  readUint16(); // format
  const numTracks = readUint16();
  const division = readUint16();
  offset = 8 + headerLen;

  if (division & 0x8000) {
    throw new Error('SMPTE time-coded MIDI files are not supported.');
  }
  const ticksPerBeat = division || 480;

  const rawEvents = [];
  const tempoEvents = [{ tick: 0, uspb: 500000, order: 0 }];
  const timeSigEvents = [{ tick: 0, num: 4, den: 4, order: 0 }];
  let metaOrder = 1;

  for (let t = 0; t < numTracks; t++) {
    if (offset + 8 > arrayBuffer.byteLength) break;
    const chunkId = readString(4);
    const chunkLen = readUint32();
    const trackEnd = Math.min(offset + chunkLen, arrayBuffer.byteLength);

    if (chunkId !== 'MTrk') {
      offset = trackEnd;
      continue;
    }

    let tick = 0;
    let runningStatus = 0;

    while (offset < trackEnd) {
      const delta = readVLQ();
      tick += delta;
      if (offset >= trackEnd) break;

      let status = readUint8();
      if (status < 0x80) {
        offset--;
        status = runningStatus;
      } else if (status < 0xf0) {
        runningStatus = status;
      }

      if (status === 0xff) {
        const metaType = readUint8();
        const metaLen = readVLQ();
        if (metaType === 0x51 && metaLen === 3) {
          const uspb = (readUint8() << 16) | (readUint8() << 8) | readUint8();
          if (uspb > 0) {
            tempoEvents.push({ tick, uspb, order: metaOrder++ });
          }
        } else if (metaType === 0x58 && metaLen >= 2) {
          const num = readUint8();
          const denPow = readUint8();
          offset += metaLen - 2;
          const den = Math.pow(2, denPow);
          if (num > 0 && den > 0) {
            timeSigEvents.push({ tick, num, den, order: metaOrder++ });
          }
        } else {
          offset += metaLen;
        }
      } else if (status === 0xf0 || status === 0xf7) {
        const sysLen = readVLQ();
        offset += sysLen;
      } else {
        const cmd = status & 0xf0;
        const channel = status & 0x0f;
        if (cmd === 0xc0 || cmd === 0xd0) {
          readUint8();
        } else {
          const d1 = readUint8();
          const d2 = readUint8();
          if (cmd === 0x90 && d2 > 0) {
            rawEvents.push({ type: 'on', tick, track: t, channel, midi: d1, velocity: d2 / 127 });
          } else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) {
            rawEvents.push({ type: 'off', tick, track: t, channel, midi: d1 });
          }
        }
      }
    }
    offset = trackEnd;
  }

  // Tempo haritası (aynı tick'teki tekrarları son gelen değerle birleştir)
  tempoEvents.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const dedupTempo = [];
  for (const te of tempoEvents) {
    if (dedupTempo.length > 0 && dedupTempo[dedupTempo.length - 1].tick === te.tick) {
      dedupTempo[dedupTempo.length - 1] = te;
    } else {
      dedupTempo.push(te);
    }
  }

  const tempoMap = [];
  let accTime = 0;
  let lastTick = 0;
  let currentUspb = dedupTempo[0].uspb;

  for (const te of dedupTempo) {
    accTime += ((te.tick - lastTick) * currentUspb) / (ticksPerBeat * 1e6);
    tempoMap.push({ tick: te.tick, time: accTime, uspb: te.uspb });
    lastTick = te.tick;
    currentUspb = te.uspb;
  }

  // Ölçü haritası (aynı tick'teki tekrarları son gelen değerle birleştir)
  timeSigEvents.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const dedupTimeSig = [];
  for (const ts of timeSigEvents) {
    if (dedupTimeSig.length > 0 && dedupTimeSig[dedupTimeSig.length - 1].tick === ts.tick) {
      dedupTimeSig[dedupTimeSig.length - 1] = ts;
    } else {
      dedupTimeSig.push(ts);
    }
  }

  function tickToSeconds(tick) {
    let seg = tempoMap[0];
    for (let i = 1; i < tempoMap.length; i++) {
      if (tempoMap[i].tick <= tick) seg = tempoMap[i];
      else break;
    }
    return seg.time + ((tick - seg.tick) * seg.uspb) / (ticksPerBeat * 1e6);
  }

  // Davul kanalını (channel 9) melodik kanal varsa hariç tut
  const hasMelodic = rawEvents.some((e) => e.channel !== 9);
  const filtered = hasMelodic ? rawEvents.filter((e) => e.channel !== 9) : rawEvents;

  // Note On / Off eşleştirme
  filtered.sort((a, b) => a.tick - b.tick || (a.type === 'off' ? -1 : 1));
  const activeNotes = new Map();
  const notes = [];
  let idCounter = 1;

  for (const ev of filtered) {
    const key = `${ev.track}_${ev.channel}_${ev.midi}`;
    if (ev.type === 'on') {
      if (!activeNotes.has(key)) activeNotes.set(key, []);
      activeNotes.get(key).push(ev);
    } else {
      const stack = activeNotes.get(key);
      if (stack && stack.length > 0) {
        const startEv = stack.shift();
        const startTime = tickToSeconds(startEv.tick);
        const endTime = tickToSeconds(ev.tick);
        const duration = Math.max(0.08, endTime - startTime);
        if (startEv.midi >= 21 && startEv.midi <= 108) {
          notes.push({
            id: idCounter++,
            midi: startEv.midi,
            time: startTime,
            duration,
            velocity: startEv.velocity,
            track: startEv.track,
            hand: 'right',
            hit: false,
            autoPlayed: false,
          });
        }
      }
    }
  }

  if (notes.length === 0) {
    throw new Error('No playable notes found in MIDI file.');
  }

  // Başlangıç boşluğunu kırp (ilk nota 0.7 sn'de gelsin)
  notes.sort((a, b) => a.time - b.time || a.midi - b.midi);
  const firstTime = notes[0].time;
  for (const n of notes) {
    n.time = n.time - firstTime + 0.7;
  }

  // Akıllı Sağ El / Sol El Ayrımı
  const noteTracks = [...new Set(notes.map((n) => n.track))];
  if (noteTracks.length >= 2) {
    const trackStats = noteTracks.map((tr) => {
      const trNotes = notes.filter((n) => n.track === tr);
      const avg = trNotes.reduce((sum, x) => sum + x.midi, 0) / trNotes.length;
      return { track: tr, avg };
    });
    trackStats.sort((a, b) => b.avg - a.avg);
    const midpoint = (trackStats[0].avg + trackStats[trackStats.length - 1].avg) / 2;
    const handByTrack = new Map();
    trackStats.forEach((st, idx) => {
      if (idx === 0) handByTrack.set(st.track, 'right');
      else if (idx === trackStats.length - 1) handByTrack.set(st.track, 'left');
      else handByTrack.set(st.track, st.avg >= midpoint ? 'right' : 'left');
    });
    for (const n of notes) {
      n.hand = handByTrack.get(n.track) || 'right';
    }
  } else {
    // Tek track varsa Orta Do (C4 = 60) sınırına göre böl
    for (const n of notes) {
      n.hand = n.midi >= 60 ? 'right' : 'left';
    }
  }

  const duration = Math.max(...notes.map((n) => n.time + n.duration)) + 1.0;

  // 1) Gerçek notaların çalındığı zaman aralığında süre-ağırlıklı medyan çeyrek-nota BPM hesapla
  const rawLastTime = firstTime + (duration - 1.0 - 0.7);
  const tempoSegments = [];
  for (let i = 0; i < tempoMap.length; i++) {
    const segStart = Math.max(firstTime, tempoMap[i].time);
    const segEnd = Math.min(rawLastTime, i + 1 < tempoMap.length ? tempoMap[i + 1].time : rawLastTime);
    const weight = segEnd - segStart;
    if (weight > 0.01 && tempoMap[i].uspb > 0) {
      tempoSegments.push({ bpm: 60000000 / tempoMap[i].uspb, weight });
    }
  }

  let effectiveBpm = 120;
  if (tempoSegments.length > 0) {
    tempoSegments.sort((a, b) => a.bpm - b.bpm);
    const totalWeight = tempoSegments.reduce((s, x) => s + x.weight, 0);
    let accW = 0;
    effectiveBpm = tempoSegments[tempoSegments.length - 1].bpm;
    for (const seg of tempoSegments) {
      accW += seg.weight;
      if (accW >= totalWeight * 0.5) {
        effectiveBpm = seg.bpm;
        break;
      }
    }
  } else if (tempoMap.length > 0) {
    effectiveBpm = 60000000 / tempoMap[tempoMap.length - 1].uspb;
  }

  // 2) Ölçü birimi (Time Signature) düzeltmesi: 2/2 (cut time) ve 6/8, 9/8, 12/8 bileşik ölçüler
  let activeTimeSig = dedupTimeSig[0] || { num: 4, den: 4 };
  for (const ts of dedupTimeSig) {
    if (tickToSeconds(ts.tick) <= firstTime + 0.05) {
      activeTimeSig = ts;
    } else {
      break;
    }
  }
  if (activeTimeSig.den === 2) {
    // 2/2, 3/2: bir vuruş = ikilik nota (2 çeyrek nota)
    effectiveBpm /= 2;
  } else if (activeTimeSig.den === 8 && activeTimeSig.num >= 6 && activeTimeSig.num % 3 === 0) {
    // 6/8, 9/8, 12/8: bir vuruş = noktalı dörtlük (1.5 çeyrek nota)
    effectiveBpm /= 1.5;
  }

  // 3) Çift zamanlı (double-time) kodlanmış MIDI dosyalarını gerçek nota yoğunluğuna göre algıla
  //    (ör. 85-90 BPM'lik bir parça MIDI başlığında 170-180 BPM olarak kaydedilmişse yarıya indir)
  if (effectiveBpm >= 138 && notes.length >= 8) {
    const chordTimes = [];
    for (const n of notes) {
      if (chordTimes.length === 0 || n.time - chordTimes[chordTimes.length - 1] > 0.045) {
        chordTimes.push(n.time);
      }
    }
    const iois = [];
    for (let i = 1; i < chordTimes.length; i++) {
      const gap = chordTimes[i] - chordTimes[i - 1];
      if (gap >= 0.05 && gap <= 3.0) iois.push(gap);
    }
    const durs = notes.map((n) => n.duration).sort((a, b) => a - b);
    const medianDur = durs[Math.floor(durs.length * 0.5)] || 0;

    if (iois.length >= 4) {
      iois.sort((a, b) => a - b);
      const medianIoi = iois[Math.floor(iois.length * 0.5)];
      const beatSec = 60 / effectiveBpm;

      // Gerçek hızlı parçalarda notalar vuruşun yarısı veya daha sık aralıkla gelir;
      // çift zamanlı kodlanan parçalarda notalar/süreler MIDI vuruşuna göre 2 kat yavaş akar.
      if (medianIoi >= beatSec * 0.85 || medianDur >= beatSec * 1.45) {
        effectiveBpm /= 2;
      }
    }
  }

  const bpm = Math.max(20, Math.min(300, Math.round(effectiveBpm)));

  return {
    title: fallbackTitle.replace(/\.(mid|midi)$/i, ''),
    bpm,
    notes,
    duration,
  };
}

// ============================================================================
// 3. HAZIR İKİ ELLİ DEMO PARÇALAR
// ============================================================================
export function buildDemoSong(title, bpm, items) {
  const beatSec = 60 / bpm;
  const leadIn = 0.8;
  let id = 1;
  const notes = items.map(([midi, beat, durBeats, hand, velocity = 0.78]) => ({
    id: id++,
    midi,
    time: leadIn + beat * beatSec,
    duration: Math.max(0.1, durBeats * beatSec * 0.92),
    velocity,
    hand,
    hit: false,
    autoPlayed: false,
  }));
  notes.sort((a, b) => a.time - b.time || a.midi - b.midi);
  const duration = Math.max(...notes.map((n) => n.time + n.duration)) + 1.0;
  return { title, bpm, notes, duration };
}

export const DEMO_SONGS = {
  fur_elise: () =>
    buildDemoSong('Für Elise (Beginner)', 112, [
      // 1. Cümle (Sağ El)
      [76, 0, 0.5, 'right'], [75, 0.5, 0.5, 'right'],
      [76, 1, 0.5, 'right'], [75, 1.5, 0.5, 'right'], [76, 2, 0.5, 'right'], [71, 2.5, 0.5, 'right'], [74, 3, 0.5, 'right'], [72, 3.5, 0.5, 'right'],
      [69, 4, 1.5, 'right'],
      // Sol El Arpej (Am)
      [45, 4, 0.5, 'left', 0.65], [52, 4.5, 0.5, 'left', 0.62], [57, 5, 0.5, 'left', 0.62],
      [60, 5.5, 0.5, 'right'], [64, 6, 0.5, 'right'], [69, 6.5, 0.5, 'right'],
      [71, 7, 1.5, 'right'],
      // Sol El Arpej (E)
      [40, 7, 0.5, 'left', 0.65], [52, 7.5, 0.5, 'left', 0.62], [56, 8, 0.5, 'left', 0.62],
      [64, 8.5, 0.5, 'right'], [68, 9, 0.5, 'right'], [71, 9.5, 0.5, 'right'],
      [72, 10, 1.5, 'right'],
      // Sol El Arpej (Am)
      [45, 10, 0.5, 'left', 0.65], [52, 10.5, 0.5, 'left', 0.62], [57, 11, 0.5, 'left', 0.62],
      [64, 11.5, 0.5, 'right'],

      // 2. Cümle ve Karar
      [76, 12, 0.5, 'right'], [75, 12.5, 0.5, 'right'],
      [76, 13, 0.5, 'right'], [75, 13.5, 0.5, 'right'], [76, 14, 0.5, 'right'], [71, 14.5, 0.5, 'right'], [74, 15, 0.5, 'right'], [72, 15.5, 0.5, 'right'],
      [69, 16, 1.5, 'right'],
      [45, 16, 0.5, 'left', 0.65], [52, 16.5, 0.5, 'left', 0.62], [57, 17, 0.5, 'left', 0.62],
      [60, 17.5, 0.5, 'right'], [64, 18, 0.5, 'right'], [69, 18.5, 0.5, 'right'],
      [71, 19, 1.5, 'right'],
      [40, 19, 0.5, 'left', 0.65], [52, 19.5, 0.5, 'left', 0.62], [56, 20, 0.5, 'left', 0.62],
      [64, 20.5, 0.5, 'right'], [72, 21, 0.5, 'right'], [71, 21.5, 0.5, 'right'],
      [69, 22, 2.0, 'right'],
      [45, 22, 2.0, 'left', 0.65], [52, 22, 2.0, 'left', 0.58],
    ]),

  twinkle: () =>
    buildDemoSong('Twinkle Twinkle (Both Hands)', 104, [
      // C C G G A A G-
      [60, 0, 1, 'right'], [60, 1, 1, 'right'], [67, 2, 1, 'right'], [67, 3, 1, 'right'],
      [69, 4, 1, 'right'], [69, 5, 1, 'right'], [67, 6, 2, 'right'],
      [48, 0, 2, 'left', 0.6], [52, 2, 2, 'left', 0.6], [53, 4, 2, 'left', 0.6], [52, 6, 2, 'left', 0.6],

      // F F E E D D C-
      [65, 8, 1, 'right'], [65, 9, 1, 'right'], [64, 10, 1, 'right'], [64, 11, 1, 'right'],
      [62, 12, 1, 'right'], [62, 13, 1, 'right'], [60, 14, 2, 'right'],
      [50, 8, 2, 'left', 0.6], [48, 10, 2, 'left', 0.6], [55, 12, 2, 'left', 0.6], [48, 14, 2, 'left', 0.6],

      // G G F F E E D-
      [67, 16, 1, 'right'], [67, 17, 1, 'right'], [65, 18, 1, 'right'], [65, 19, 1, 'right'],
      [64, 20, 1, 'right'], [64, 21, 1, 'right'], [62, 22, 2, 'right'],
      [52, 16, 2, 'left', 0.6], [50, 18, 2, 'left', 0.6], [48, 20, 2, 'left', 0.6], [55, 22, 2, 'left', 0.6],

      // G G F F E E D-
      [67, 24, 1, 'right'], [67, 25, 1, 'right'], [65, 26, 1, 'right'], [65, 27, 1, 'right'],
      [64, 28, 1, 'right'], [64, 29, 1, 'right'], [62, 30, 2, 'right'],
      [52, 24, 2, 'left', 0.6], [50, 26, 2, 'left', 0.6], [48, 28, 2, 'left', 0.6], [55, 30, 2, 'left', 0.6],

      // C C G G A A G-
      [60, 32, 1, 'right'], [60, 33, 1, 'right'], [67, 34, 1, 'right'], [67, 35, 1, 'right'],
      [69, 36, 1, 'right'], [69, 37, 1, 'right'], [67, 38, 2, 'right'],
      [48, 32, 2, 'left', 0.6], [52, 34, 2, 'left', 0.6], [53, 36, 2, 'left', 0.6], [52, 38, 2, 'left', 0.6],

      // F F E E D D C-
      [65, 40, 1, 'right'], [65, 41, 1, 'right'], [64, 42, 1, 'right'], [64, 43, 1, 'right'],
      [62, 44, 1, 'right'], [62, 45, 1, 'right'], [60, 46, 2, 'right'],
      [50, 40, 2, 'left', 0.6], [48, 42, 2, 'left', 0.6], [55, 44, 2, 'left', 0.6], [48, 46, 2, 'left', 0.6],
    ]),

  canon_d: () =>
    buildDemoSong('Canon in D (Simple)', 84, [
      // Bölüm 1: Klasik armoni yürüyüşü (D - A - Bm - F#m - G - D - G - A)
      [66, 0, 2, 'right'], [50, 0, 2, 'left', 0.62], [57, 1, 1, 'left', 0.55],
      [64, 2, 2, 'right'], [45, 2, 2, 'left', 0.62], [52, 3, 1, 'left', 0.55],
      [62, 4, 2, 'right'], [47, 4, 2, 'left', 0.62], [54, 5, 1, 'left', 0.55],
      [61, 6, 2, 'right'], [42, 6, 2, 'left', 0.62], [49, 7, 1, 'left', 0.55],
      [59, 8, 2, 'right'], [43, 8, 2, 'left', 0.62], [50, 9, 1, 'left', 0.55],
      [57, 10, 2, 'right'], [50, 10, 2, 'left', 0.62], [54, 11, 1, 'left', 0.55],
      [59, 12, 2, 'right'], [43, 12, 2, 'left', 0.62], [50, 13, 1, 'left', 0.55],
      [61, 14, 2, 'right'], [45, 14, 2, 'left', 0.62], [52, 15, 1, 'left', 0.55],

      // Bölüm 2: Melodik varyasyon
      [74, 16, 1, 'right'], [73, 17, 1, 'right'], [50, 16, 2, 'left', 0.62],
      [71, 18, 1, 'right'], [69, 19, 1, 'right'], [45, 18, 2, 'left', 0.62],
      [67, 20, 1, 'right'], [66, 21, 1, 'right'], [47, 20, 2, 'left', 0.62],
      [67, 22, 1, 'right'], [64, 23, 1, 'right'], [42, 22, 2, 'left', 0.62],
      [62, 24, 1, 'right'], [66, 25, 1, 'right'], [43, 24, 2, 'left', 0.62],
      [69, 26, 1, 'right'], [67, 27, 1, 'right'], [50, 26, 2, 'left', 0.62],
      [66, 28, 1, 'right'], [62, 29, 1, 'right'], [43, 28, 2, 'left', 0.62],
      [64, 30, 2, 'right'], [45, 30, 2, 'left', 0.62],
      [66, 32, 3, 'right'], [62, 32, 3, 'right'], [50, 32, 3, 'left', 0.65],
    ]),
};

// ============================================================================
// 4. WEB MIDI API — TÜM GİRİŞLER & KANAL BAĞIMSIZ BITWISE AYRIŞTIRMA
// ============================================================================
export class MidiController {
  constructor({ onNoteOn, onNoteOff, onSustain, onStatusChange }) {
    this.onNoteOn = onNoteOn;
    this.onNoteOff = onNoteOff;
    this.onSustain = onSustain;
    this.onStatusChange = onStatusChange;
    this.midiAccess = null;
    this._handleMidiMessage = this._handleMidiMessage.bind(this);
  }

  async init() {
    if (!navigator.requestMIDIAccess) {
      this.onStatusChange?.({
        connected: false,
        text: 'Browser Does Not Support MIDI',
      });
      return;
    }
    try {
      this.midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      this.bindAllInputs();
      this.midiAccess.onstatechange = () => this.bindAllInputs();
    } catch (_) {
      this.onStatusChange?.({
        connected: false,
        text: 'MIDI Permission Denied — Keyboard Active',
      });
    }
  }

  bindAllInputs() {
    if (!this.midiAccess) return;
    const connectedNames = [];

    for (const input of this.midiAccess.inputs.values()) {
      if (input.state === 'connected') {
        connectedNames.push(input.name || 'USB MIDI Device');
        input.onmidimessage = this._handleMidiMessage;
      } else {
        input.onmidimessage = null;
      }
    }

    if (connectedNames.length > 0) {
      this.onStatusChange?.({
        connected: true,
        text:
          connectedNames.length === 1
            ? `MIDI Connected: ${connectedNames[0]}`
            : `MIDI Connected (${connectedNames.length} Devices)`,
      });
    } else {
      this.onStatusChange?.({
        connected: false,
        text: 'No MIDI Found — Keyboard Active',
      });
    }
  }

  _handleMidiMessage(event) {
    const data = event.data;
    if (!data || data.length < 2) return;

    // Tüm MIDI kanallarını (1-16) desteklemek için bitwise maskeleme
    const cmd = data[0] & 0xf0;
    const noteNum = data[1];
    const velocity = data.length > 2 ? data[2] : 0;

    if (cmd === 0x90 && velocity > 0) {
      this.onNoteOn?.(noteNum, velocity / 127);
    } else if (cmd === 0x80 || (cmd === 0x90 && velocity === 0)) {
      this.onNoteOff?.(noteNum);
    } else if (cmd === 0xb0 && noteNum === 64) {
      this.onSustain?.(velocity >= 64);
    }
  }
}
