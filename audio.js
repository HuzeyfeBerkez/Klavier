/**
 * KLAVIER — 88 Tuşlu Çok Katmanlı Orijinal Salamander Grand Piano V3 (OGG) Ses Motoru
 * Kaynak: github.com/darosh/samples-piano (@audio-samples/piano-velocity2/5/8/12/15)
 * Ses örnekleri üzerinde hiçbir filtreleme veya efekt uygulanmadan orijinal haliyle çalınır.
 */
import { midiToName } from './midi.js';

const PIANO_BASE_URL = './assets/piano/';

// 88 tuş (A0 / MIDI 21 .. C8 / MIDI 108) boyunca her nota en fazla ±1 yarım ton kaydırmayla
// doğrudan kayıtlı bir OGG örneğine eşlenir (30 örnek / katman).
const PIANO_SAMPLE_NOTES = [
  ['A0', 'A0'],
  ['C1', 'C1'],
  ['D#1', 'Ds1'],
  ['F#1', 'Fs1'],
  ['A1', 'A1'],
  ['C2', 'C2'],
  ['D#2', 'Ds2'],
  ['F#2', 'Fs2'],
  ['A2', 'A2'],
  ['C3', 'C3'],
  ['D#3', 'Ds3'],
  ['F#3', 'Fs3'],
  ['A3', 'A3'],
  ['C4', 'C4'],
  ['D#4', 'Ds4'],
  ['F#4', 'Fs4'],
  ['A4', 'A4'],
  ['C5', 'C5'],
  ['D#5', 'Ds5'],
  ['F#5', 'Fs5'],
  ['A5', 'A5'],
  ['C6', 'C6'],
  ['D#6', 'Ds6'],
  ['F#6', 'Fs6'],
  ['A6', 'A6'],
  ['C7', 'C7'],
  ['D#7', 'Ds7'],
  ['F#7', 'Fs7'],
  ['A7', 'A7'],
  ['C8', 'C8'],
];

// 5 gerçek dinamik (velocity) kayıt katmanı: pp (v2) -> mp (v5) -> mf (v8) -> f (v12) -> ff (v15)
const VELOCITY_LAYERS = [
  { id: 'v2', maxVel: 0.22 },
  { id: 'v5', maxVel: 0.44 },
  { id: 'v8', maxVel: 0.66 },
  { id: 'v12', maxVel: 0.85 },
  { id: 'v15', maxVel: 1.01 },
];

function buildLayerUrls(layerId) {
  const urls = {};
  for (const [note, filePrefix] of PIANO_SAMPLE_NOTES) {
    urls[note] = `${filePrefix}${layerId}.ogg`;
  }
  return urls;
}

// PC hoparlörlerinde yeterli duyum için +%60 temiz taban ses kazancı
const BASE_VOLUME_BOOST = 1.6;
const SCHEDULE_CUSHION_SEC = 0.005;

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class PianoSynth {
  constructor({ onLoadingChange } = {}) {
    this.onLoadingChange = onLoadingChange;
    this.enabled = true;
    this.volume = 0.75;
    this.soundMode = 'app'; // 'app' (Uygulama Sesi) | 'piano' (Piyano Sesi — MIDI girişi sessiz, eşlik aktif)
    this.loaded = false;
    this.initialized = false;

    this.layers = []; // [{ id, maxVel, sampler, loaded }]
    this.masterGain = null;
    this.limiter = null;

    // Dahili Mikrofon + Piyano Mikseri (VB-Cable / Discord yayını)
    this.mirrorPianoGain = null;
    this.mirrorDest = null;
    this.mirrorAudio = null;
    this.micStream = null;
    this.micSource = null;
    this.micHighpass = null;
    this.micGain = null;

    this.dcEnabled = false;
    this.dcOutputDeviceId = '';
    this.dcOutputLabel = '';
    this.dcMicDeviceId = '';
    this.dcMicLabel = '';
    this.dcIncludeMic = true;
    this.dcMicLevel = 1.0;
    this.dcPianoLevel = 0.85;

    this.sustainPedal = false;
    this.heldNotes = new Set();
    this.sustainedNotes = new Set();
    this.activeNoteLayers = new Map(); // midi -> Set<Tone.Sampler>
  }

  _targetGain() {
    return this.enabled ? this.volume * BASE_VOLUME_BOOST : 0;
  }

  _safeNow() {
    return window.Tone.immediate() + SCHEDULE_CUSHION_SEC;
  }

  _pickLayer(velocity) {
    for (const layer of this.layers) {
      if (velocity <= layer.maxVel && layer.loaded) {
        return layer;
      }
    }
    return this.layers.find((l) => l.loaded) || null;
  }

  _releaseMidiNote(midi, now) {
    const samplers = this.activeNoteLayers.get(midi);
    if (!samplers || samplers.size === 0) return;
    const noteName = midiToName(midi);
    for (const sampler of samplers) {
      try {
        sampler.triggerRelease(noteName, now);
      } catch (_) {}
    }
    this.activeNoteLayers.delete(midi);
  }

  init() {
    if (this.initialized) return;
    if (typeof window.Tone === 'undefined') {
      this.onLoadingChange?.('error');
      return;
    }

    this.initialized = true;
    this.onLoadingChange?.('loading');

    const Tone = window.Tone;
    try {
      Tone.context.lookAhead = 0.015;
    } catch (_) {}

    // Saf Orijinal Sinyal Zinciri: 5 Katmanlı OGG Sampler -> Master Gain -> Limiter(-1 dB) -> Destination
    this.limiter = new Tone.Limiter(-1).toDestination();
    this.masterGain = new Tone.Gain(this._targetGain()).connect(this.limiter);

    // Paralel Discord / VB-Cable mikser çıkışı (yalnızca DC Yayın açıkken aktif; kulaklığa mikrofon dönmez)
    try {
      const rawCtx = Tone.getContext().rawContext;
      if (rawCtx && typeof rawCtx.createMediaStreamDestination === 'function') {
        this.mirrorDest = rawCtx.createMediaStreamDestination();
        this.mirrorPianoGain = new Tone.Gain(0);
        this.limiter.connect(this.mirrorPianoGain);
        Tone.connect(this.mirrorPianoGain, this.mirrorDest);

        this.micHighpass = rawCtx.createBiquadFilter();
        this.micHighpass.type = 'highpass';
        this.micHighpass.frequency.value = 100;
        this.micHighpass.Q.value = 0.707;

        this.micGain = rawCtx.createGain();
        this.micGain.gain.value = this.dcMicLevel;
        this.micHighpass.connect(this.micGain);
        this.micGain.connect(this.mirrorDest);

        this.mirrorAudio = new Audio();
        this.mirrorAudio.srcObject = this.mirrorDest.stream;
        this.mirrorAudio.autoplay = false;
      }
    } catch (_) {}

    let loadedLayers = 0;
    let failedLayers = 0;
    const totalLayers = VELOCITY_LAYERS.length;

    this.layers = VELOCITY_LAYERS.map((cfg) => {
      const layerObj = {
        id: cfg.id,
        maxVel: cfg.maxVel,
        loaded: false,
        sampler: null,
      };

      layerObj.sampler = new Tone.Sampler({
        urls: buildLayerUrls(cfg.id),
        baseUrl: `${PIANO_BASE_URL}${cfg.id}/`,
        release: 1.4,
        attack: 0,
        onload: () => {
          layerObj.loaded = true;
          loadedLayers += 1;
          if (loadedLayers + failedLayers >= totalLayers) {
            this.loaded = loadedLayers > 0;
            this.onLoadingChange?.(this.loaded ? 'ready' : 'error');
          }
        },
        onerror: () => {
          failedLayers += 1;
          if (loadedLayers + failedLayers >= totalLayers) {
            this.loaded = loadedLayers > 0;
            this.onLoadingChange?.(this.loaded ? 'ready' : 'error');
          }
        },
      }).connect(this.masterGain);

      return layerObj;
    });
  }

  ensureContext() {
    if (!this.initialized) {
      this.init();
    }
    const Tone = window.Tone;
    if (Tone && Tone.context && Tone.context.state !== 'running') {
      Tone.start().catch(() => {});
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain) {
      this.masterGain.gain.rampTo(this._targetGain(), 0.02);
    }
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (this.masterGain) {
      this.masterGain.gain.rampTo(this._targetGain(), 0.02);
    }
  }

  setSoundMode(mode) {
    this.soundMode = mode === 'piano' ? 'piano' : 'app';
    if (this.soundMode === 'piano' && this.loaded) {
      const userNotes = [...new Set([...this.heldNotes, ...this.sustainedNotes])];
      this.heldNotes.clear();
      this.sustainedNotes.clear();
      this.sustainPedal = false;
      const now = this._safeNow();
      for (const midi of userNotes) {
        this._releaseMidiNote(midi, now);
      }
    }
  }

  setSustain(down) {
    if (this.soundMode === 'piano') {
      this.sustainPedal = false;
      return;
    }
    this.sustainPedal = down;
    if (!down && this.loaded) {
      const now = this._safeNow();
      for (const midi of this.sustainedNotes) {
        if (!this.heldNotes.has(midi)) {
          this._releaseMidiNote(midi, now);
        }
      }
      this.sustainedNotes.clear();
    }
  }

  noteOn(midi, velocity = 0.75, autoReleaseSec = null, source = 'app', gainScale = 1.0) {
    if (!this.enabled) return;
    if (this.soundMode === 'piano' && source === 'midi') return;
    if (midi < 21 || midi > 108) return;
    const clampedScale = Math.max(0, Math.min(1.5, gainScale));
    if (clampedScale <= 0.001) return;
    this.ensureContext();
    if (!this.loaded) return;

    const rawVel = Math.max(0.04, Math.min(1, velocity));
    const layer = this._pickLayer(rawVel);
    if (!layer || !layer.sampler) return;

    try {
      const noteName = midiToName(midi);
      // Katmanlar zaten kendi dinamik seviyelerinde kaydedildiği için yumuşak geçiş kazancı uygula
      const baseGain = Math.max(0.45, Math.min(1.0, 0.45 + rawVel * 0.55));
      const triggerGain = Math.max(0.01, Math.min(1.0, baseGain * clampedScale));
      const now = this._safeNow();

      if (autoReleaseSec !== null) {
        layer.sampler.triggerAttackRelease(noteName, Math.max(0.08, autoReleaseSec), now, triggerGain);
      } else {
        this.heldNotes.add(midi);
        this.sustainedNotes.delete(midi);
        if (!this.activeNoteLayers.has(midi)) {
          this.activeNoteLayers.set(midi, new Set());
        }
        this.activeNoteLayers.get(midi).add(layer.sampler);
        layer.sampler.triggerAttack(noteName, now, triggerGain);
      }
    } catch (_) {}
  }

  noteOff(midi, source = 'app') {
    if (this.soundMode === 'piano' && source === 'midi') return;
    this.heldNotes.delete(midi);
    if (!this.loaded) return;

    if (this.sustainPedal) {
      this.sustainedNotes.add(midi);
      return;
    }

    this._releaseMidiNote(midi, this._safeNow());
  }

  stopAll() {
    this.heldNotes.clear();
    this.sustainedNotes.clear();
    this.activeNoteLayers.clear();
    if (!this.loaded) return;

    const now = this._safeNow();
    for (const layer of this.layers) {
      if (layer.loaded && layer.sampler) {
        try {
          layer.sampler.releaseAll(now);
        } catch (_) {}
      }
    }
  }

  // ==========================================================================
  // DAHİLİ MİKROFON + PİYANO MİKSERİ (VB-CABLE / DISCORD)
  // ==========================================================================
  isVirtualOutputLabel(label = '') {
    return /cable input|vb-audio.*cable|virtual.*cable|blackhole/i.test(label);
  }

  isVirtualInputLabel(label = '') {
    return /cable output|vb-audio|voicemeeter|stereo mix|what u hear|virtual/i.test(label);
  }

  async listAudioDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) {
      return { outputs: [], inputs: [] };
    }

    let devices = await navigator.mediaDevices.enumerateDevices();
    const hasLabels = devices.some((d) => (d.kind === 'audiooutput' || d.kind === 'audioinput') && d.label?.trim());

    // Cihaz etiketlerini açmak için tek seferlik kısa izin (izin sonrası akış hemen kapatılır)
    if (!hasLabels && navigator.mediaDevices.getUserMedia) {
      try {
        const tmp = await navigator.mediaDevices.getUserMedia({ audio: true });
        for (const tr of tmp.getTracks()) tr.stop();
        devices = await navigator.mediaDevices.enumerateDevices();
      } catch (_) {}
    }

    const outputs = devices
      .filter((d) => d.kind === 'audiooutput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications')
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label || `Audio Output ${idx + 1}`,
        isVirtual: this.isVirtualOutputLabel(d.label || ''),
      }));

    // Geri besleme (feedback) çınlamasını önlemek için sanal kablo girişlerini (CABLE Output vb.) kesinlikle hariç tut
    const inputs = devices
      .filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications')
      .filter((d) => !this.isVirtualInputLabel(d.label || ''))
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label || `Microphone ${idx + 1}`,
      }));

    return { outputs, inputs };
  }

  pickBestVirtualOutput(outputs, preferredId = '') {
    if (!outputs?.length) return null;
    if (preferredId) {
      const exact = outputs.find((d) => d.deviceId === preferredId);
      if (exact) return exact;
    }
    return outputs.find((d) => /^cable input\b/i.test(d.label)) || outputs.find((d) => d.isVirtual) || null;
  }

  pickBestPhysicalMic(inputs, preferredId = '') {
    if (!inputs?.length) return null;
    if (preferredId) {
      const exact = inputs.find((d) => d.deviceId === preferredId);
      if (exact) return exact;
    }
    return inputs[0];
  }

  _stopMicCapture() {
    if (this.micSource) {
      try {
        this.micSource.disconnect();
      } catch (_) {}
      this.micSource = null;
    }
    if (this.micStream) {
      for (const tr of this.micStream.getTracks()) {
        try {
          tr.stop();
        } catch (_) {}
      }
      this.micStream = null;
    }
  }

  async _startMicCapture(micDeviceId) {
    this._stopMicCapture();
    if (!this.dcIncludeMic || !micDeviceId || !navigator.mediaDevices?.getUserMedia || !this.micGain) {
      return { ok: true, skipped: true };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: { exact: micDeviceId },
          echoCancellation: false,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const rawCtx = window.Tone.getContext().rawContext;
      this.micStream = stream;
      this.micSource = rawCtx.createMediaStreamSource(stream);
      this.micGain.gain.setTargetAtTime(this.dcMicLevel, rawCtx.currentTime, 0.02);
      this.micSource.connect(this.micHighpass || this.micGain);
      return { ok: true };
    } catch (err) {
      this._stopMicCapture();
      return { ok: false, error: err?.message };
    }
  }

  setDcLevels({ micLevel, pianoLevel } = {}) {
    if (typeof micLevel === 'number') {
      this.dcMicLevel = Math.max(0, Math.min(1.5, micLevel));
      if (this.micGain && window.Tone?.getContext) {
        const rawCtx = window.Tone.getContext().rawContext;
        this.micGain.gain.setTargetAtTime(this.dcIncludeMic ? this.dcMicLevel : 0, rawCtx.currentTime, 0.02);
      }
    }
    if (typeof pianoLevel === 'number') {
      this.dcPianoLevel = Math.max(0.1, Math.min(1.2, pianoLevel));
      if (this.mirrorPianoGain && this.dcEnabled) {
        this.mirrorPianoGain.gain.rampTo(this.dcPianoLevel, 0.02);
      }
    }
  }

  async setDcIncludeMic(include, preferredMicId = '') {
    this.dcIncludeMic = Boolean(include);
    if (!this.dcEnabled) return { ok: true };

    if (!this.dcIncludeMic) {
      this._stopMicCapture();
      return { ok: true };
    }
    const { inputs } = await this.listAudioDevices();
    const mic = this.pickBestPhysicalMic(inputs, preferredMicId || this.dcMicDeviceId);
    if (!mic) return { ok: false, reason: 'no_mic' };
    this.dcMicDeviceId = mic.deviceId;
    this.dcMicLabel = mic.label;
    return this._startMicCapture(mic.deviceId);
  }

  async enableDcBroadcast({ outputDeviceId = '', micDeviceId = '', includeMic = true, micLevel = 1.0, pianoLevel = 0.85 } = {}) {
    this.ensureContext();
    this.dcIncludeMic = Boolean(includeMic);
    this.dcMicLevel = Math.max(0, Math.min(1.5, micLevel));
    this.dcPianoLevel = Math.max(0.1, Math.min(1.2, pianoLevel));

    if (!this.mirrorAudio || !this.mirrorPianoGain || typeof this.mirrorAudio.setSinkId !== 'function') {
      return { ok: false, reason: 'unsupported', outputs: [], inputs: [] };
    }

    const { outputs, inputs } = await this.listAudioDevices();
    const targetOut = this.pickBestVirtualOutput(outputs, outputDeviceId);
    if (!targetOut) {
      return { ok: false, reason: 'no_virtual_device', outputs, inputs };
    }

    try {
      await this.mirrorAudio.setSinkId(targetOut.deviceId);
      this.mirrorPianoGain.gain.rampTo(this.dcPianoLevel, 0.03);
      await this.mirrorAudio.play();

      this.dcEnabled = true;
      this.dcOutputDeviceId = targetOut.deviceId;
      this.dcOutputLabel = targetOut.label;

      let micUsed = null;
      if (this.dcIncludeMic) {
        const targetMic = this.pickBestPhysicalMic(inputs, micDeviceId);
        if (targetMic) {
          this.dcMicDeviceId = targetMic.deviceId;
          this.dcMicLabel = targetMic.label;
          const micRes = await this._startMicCapture(targetMic.deviceId);
          if (micRes.ok) micUsed = targetMic;
        }
      }

      return { ok: true, output: targetOut, mic: micUsed, outputs, inputs };
    } catch (err) {
      this.disableDcBroadcast();
      return { ok: false, reason: 'play_failed', error: err?.message, outputs, inputs };
    }
  }

  async updateDcDevices({ outputDeviceId, micDeviceId } = {}) {
    if (!this.dcEnabled) return { ok: true };
    if (outputDeviceId && this.mirrorAudio?.setSinkId) {
      try {
        await this.mirrorAudio.setSinkId(outputDeviceId);
        this.dcOutputDeviceId = outputDeviceId;
        await this.mirrorAudio.play();
      } catch (err) {
        return { ok: false, error: err?.message };
      }
    }
    if (micDeviceId && this.dcIncludeMic) {
      this.dcMicDeviceId = micDeviceId;
      return this._startMicCapture(micDeviceId);
    }
    return { ok: true };
  }

  disableDcBroadcast() {
    this.dcEnabled = false;
    this._stopMicCapture();
    if (this.mirrorPianoGain) {
      try {
        this.mirrorPianoGain.gain.rampTo(0, 0.03);
      } catch (_) {}
    }
    if (this.mirrorAudio) {
      try {
        this.mirrorAudio.pause();
      } catch (_) {}
    }
  }
}
