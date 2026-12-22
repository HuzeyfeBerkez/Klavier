/**
 * KLAVIER — Kalıcı MIDI Kütüphanesi (IndexedDB) & Kullanıcı Tercihleri (localStorage)
 */

const DB_NAME = 'klavier_db';
const DB_VERSION = 1;
const STORE_NAME = 'midi_songs';

const KEY_LAST_SONG = 'klavier_last_song';
const KEY_NOTATION = 'klavier_note_notation';
const KEY_VIEW_MODE = 'klavier_view_mode';
const KEY_SOUND_MODE = 'klavier_sound_mode';
const KEY_AUTO_ACCOMPANY = 'klavier_auto_accompany';
const KEY_ACCOMPANY_VOL = 'klavier_accompany_vol';
const KEY_DC_SETTINGS = 'klavier_dc_mixer';

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Browser does not support IndexedDB.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('addedAt', 'addedAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Failed to open IndexedDB.'));
    };
  });
  return dbPromise;
}

export async function saveMidiSong({ fileName, title, data }) {
  const db = await openDB();
  const record = {
    id: `midi_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    fileName,
    title,
    data: data instanceof ArrayBuffer ? data.slice(0) : data,
    addedAt: Date.now(),
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error || new Error('Failed to save MIDI.'));
  });
}

export async function getAllMidiSongs() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const items = req.result || [];
      items.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
      resolve(items);
    };
    req.onerror = () => reject(req.error || new Error('Failed to read saved MIDI list.'));
  });
}

export async function getMidiSong(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error('Failed to read MIDI record.'));
  });
}

export async function deleteMidiSong(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to delete MIDI.'));
  });
}

export function getLastSongId() {
  try {
    return localStorage.getItem(KEY_LAST_SONG) || 'fur_elise';
  } catch (_) {
    return 'fur_elise';
  }
}

export function saveLastSongId(songId) {
  try {
    localStorage.setItem(KEY_LAST_SONG, songId);
  } catch (_) {}
}

export function getSavedNotation() {
  try {
    const val = localStorage.getItem(KEY_NOTATION);
    return val === 'solfege' ? 'solfege' : 'cde';
  } catch (_) {
    return 'cde';
  }
}

export function saveNotation(notation) {
  try {
    localStorage.setItem(KEY_NOTATION, notation === 'solfege' ? 'solfege' : 'cde');
  } catch (_) {}
}

export function getSavedViewMode() {
  try {
    const val = localStorage.getItem(KEY_VIEW_MODE);
    return val === 'sheet' ? 'sheet' : 'waterfall';
  } catch (_) {
    return 'waterfall';
  }
}

export function saveViewMode(mode) {
  try {
    localStorage.setItem(KEY_VIEW_MODE, mode === 'sheet' ? 'sheet' : 'waterfall');
  } catch (_) {}
}

export function getSavedSoundMode() {
  try {
    const val = localStorage.getItem(KEY_SOUND_MODE);
    return val === 'piano' ? 'piano' : 'app';
  } catch (_) {
    return 'app';
  }
}

export function saveSoundMode(mode) {
  try {
    localStorage.setItem(KEY_SOUND_MODE, mode === 'piano' ? 'piano' : 'app');
  } catch (_) {}
}

export function getSavedAutoAccompany() {
  try {
    const val = localStorage.getItem(KEY_AUTO_ACCOMPANY);
    return val === '0' ? false : true;
  } catch (_) {
    return true;
  }
}

export function saveAutoAccompany(enabled) {
  try {
    localStorage.setItem(KEY_AUTO_ACCOMPANY, enabled ? '1' : '0');
  } catch (_) {}
}

export function getSavedAccompanyVolume() {
  try {
    const raw = localStorage.getItem(KEY_ACCOMPANY_VOL);
    if (raw === null) return 0.45;
    const parsed = parseFloat(raw);
    return Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 0.45;
  } catch (_) {
    return 0.45;
  }
}

export function saveAccompanyVolume(val) {
  try {
    const clamped = Math.max(0, Math.min(1, Number(val) || 0));
    localStorage.setItem(KEY_ACCOMPANY_VOL, String(clamped));
  } catch (_) {}
}

const DEFAULT_DC_SETTINGS = {
  outputDeviceId: '',
  micDeviceId: '',
  includeMic: true,
  micLevel: 1.0,
  pianoLevel: 0.85,
};

export function getSavedDcSettings() {
  try {
    const raw = localStorage.getItem(KEY_DC_SETTINGS);
    if (!raw) return { ...DEFAULT_DC_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      outputDeviceId: typeof parsed.outputDeviceId === 'string' ? parsed.outputDeviceId : '',
      micDeviceId: typeof parsed.micDeviceId === 'string' ? parsed.micDeviceId : '',
      includeMic: parsed.includeMic !== false,
      micLevel: Number.isFinite(parsed.micLevel) ? Math.max(0, Math.min(1.5, parsed.micLevel)) : 1.0,
      pianoLevel: Number.isFinite(parsed.pianoLevel) ? Math.max(0.1, Math.min(1.2, parsed.pianoLevel)) : 0.85,
    };
  } catch (_) {
    return { ...DEFAULT_DC_SETTINGS };
  }
}

export function saveDcSettings(settings) {
  try {
    localStorage.setItem(KEY_DC_SETTINGS, JSON.stringify({ ...DEFAULT_DC_SETTINGS, ...settings }));
  } catch (_) {}
}
