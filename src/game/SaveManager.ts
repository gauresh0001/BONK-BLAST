import { createDailyChallenges } from './catalog';
import type { CharacterId, GameSettings, MatchStats, SaveData } from './types';

const STORAGE_KEY = 'bonk_blast_v1_save';

const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'high',
  fpsCap: 60,
  musicVolume: 0.45,
  sfxVolume: 0.78,
  cameraSensitivity: 1.0,
  controlSensitivity: 1.0,
  vibration: true,
  language: 'en',
  controls: {
    scale: 1.0,
    opacity: 0.88,
    offsetX: 0,
    offsetY: 0,
  },
};

const DEFAULT_STATS: MatchStats = {
  matchesPlayed: 0,
  wins: 0,
  kos: 0,
  bombsThrown: 0,
  coinsCollected: 0,
  damageDealt: 0,
  goalsScored: 0,
  highestCombo: 0,
};

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    playerName: 'Player1',
    coins: 450,
    tokens: 3,
    unlockedCharacters: ['rookie', 'bomber'],
    unlockedCosmetics: ['skin_coral', 'skin_cobalt', 'none', 'face_none', 'default', 'wave', 'cheer'],
    loadout: {
      characterId: 'rookie',
      skinColor: '#ff5d47',
      hatId: 'none',
      faceId: 'face_none',
      costumeId: 'default',
      poseId: 'wave',
      emoteId: 'cheer',
      gadgetId: 'shield',
    },
    settings: { ...DEFAULT_SETTINGS, controls: { ...DEFAULT_SETTINGS.controls } },
    stats: { ...DEFAULT_STATS },
    claimedAchievements: [],
    dailyDate: todayKey(),
    dailyChallenges: createDailyChallenges(),
  };
}

function safeMergeSave(raw: unknown): SaveData {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const src = raw as Partial<SaveData>;

  const mergedSettings: GameSettings = {
    graphics: ['low', 'medium', 'high', 'ultra'].includes(String(src.settings?.graphics))
      ? src.settings!.graphics
      : base.settings.graphics,
    fpsCap: src.settings?.fpsCap === 30 ? 30 : 60,
    musicVolume: typeof src.settings?.musicVolume === 'number' ? Math.max(0, Math.min(1, src.settings.musicVolume)) : base.settings.musicVolume,
    sfxVolume: typeof src.settings?.sfxVolume === 'number' ? Math.max(0, Math.min(1, src.settings.sfxVolume)) : base.settings.sfxVolume,
    cameraSensitivity: typeof src.settings?.cameraSensitivity === 'number' ? Math.max(0.4, Math.min(2.2, src.settings.cameraSensitivity)) : base.settings.cameraSensitivity,
    controlSensitivity: typeof src.settings?.controlSensitivity === 'number' ? Math.max(0.5, Math.min(1.8, src.settings.controlSensitivity)) : base.settings.controlSensitivity,
    vibration: typeof src.settings?.vibration === 'boolean' ? src.settings.vibration : base.settings.vibration,
    language: typeof src.settings?.language === 'string' ? src.settings.language : 'en',
    controls: {
      scale: typeof src.settings?.controls?.scale === 'number' ? Math.max(0.75, Math.min(1.3, src.settings.controls.scale)) : 1.0,
      opacity: typeof src.settings?.controls?.opacity === 'number' ? Math.max(0.45, Math.min(1.0, src.settings.controls.opacity)) : 0.88,
      offsetX: typeof src.settings?.controls?.offsetX === 'number' ? Math.max(-40, Math.min(40, src.settings.controls.offsetX)) : 0,
      offsetY: typeof src.settings?.controls?.offsetY === 'number' ? Math.max(-40, Math.min(40, src.settings.controls.offsetY)) : 0,
    },
  };

  const today = todayKey();
  const dailyValid = src.dailyDate === today && Array.isArray(src.dailyChallenges) && src.dailyChallenges.length > 0;

  return {
    version: 1,
    playerName: typeof src.playerName === 'string' && src.playerName.trim().length >= 3
      ? src.playerName.replace(/[^\w\s\-]/g, '').trim().slice(0, 8)
      : base.playerName,
    coins: typeof src.coins === 'number' && Number.isFinite(src.coins) && src.coins >= 0 ? Math.floor(src.coins) : base.coins,
    tokens: typeof src.tokens === 'number' && Number.isFinite(src.tokens) && src.tokens >= 0 ? Math.floor(src.tokens) : base.tokens,
    unlockedCharacters: Array.isArray(src.unlockedCharacters) && src.unlockedCharacters.length > 0
      ? Array.from(new Set(['rookie', 'bomber', ...(src.unlockedCharacters as CharacterId[])]))
      : base.unlockedCharacters,
    unlockedCosmetics: Array.isArray(src.unlockedCosmetics) && src.unlockedCosmetics.length > 0
      ? Array.from(new Set([...base.unlockedCosmetics, ...src.unlockedCosmetics]))
      : base.unlockedCosmetics,
    loadout: {
      characterId: (src.loadout?.characterId || base.loadout.characterId) as CharacterId,
      skinColor: typeof src.loadout?.skinColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(src.loadout.skinColor)
        ? src.loadout.skinColor
        : base.loadout.skinColor,
      hatId: typeof src.loadout?.hatId === 'string' ? src.loadout.hatId : base.loadout.hatId,
      faceId: typeof src.loadout?.faceId === 'string' ? src.loadout.faceId : base.loadout.faceId,
      costumeId: typeof src.loadout?.costumeId === 'string' ? src.loadout.costumeId : base.loadout.costumeId,
      poseId: typeof src.loadout?.poseId === 'string' ? src.loadout.poseId : base.loadout.poseId,
      emoteId: typeof src.loadout?.emoteId === 'string' ? src.loadout.emoteId : base.loadout.emoteId,
      gadgetId: src.loadout?.gadgetId || base.loadout.gadgetId,
    },
    settings: mergedSettings,
    stats: {
      matchesPlayed: Number(src.stats?.matchesPlayed) || 0,
      wins: Number(src.stats?.wins) || 0,
      kos: Number(src.stats?.kos) || 0,
      bombsThrown: Number(src.stats?.bombsThrown) || 0,
      coinsCollected: Number(src.stats?.coinsCollected) || 0,
      damageDealt: Number(src.stats?.damageDealt) || 0,
      goalsScored: Number(src.stats?.goalsScored) || 0,
      highestCombo: Number(src.stats?.highestCombo) || 0,
    },
    claimedAchievements: Array.isArray(src.claimedAchievements) ? src.claimedAchievements : [],
    dailyDate: today,
    dailyChallenges: dailyValid ? src.dailyChallenges! : createDailyChallenges(),
  };
}

class SaveManagerClass {
  private cache: SaveData | null = null;

  load(): SaveData {
    if (this.cache) return this.cache;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        this.cache = createDefaultSave();
        this.save(this.cache);
        return this.cache;
      }
      const parsed = JSON.parse(raw);
      this.cache = safeMergeSave(parsed);
      return this.cache;
    } catch {
      this.cache = createDefaultSave();
      return this.cache;
    }
  }

  save(data: SaveData): void {
    this.cache = data;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Storage full or unavailable
    }
  }

  update(updater: (current: SaveData) => SaveData): SaveData {
    const next = updater(this.load());
    this.save(next);
    return next;
  }

  reset(): SaveData {
    const fresh = createDefaultSave();
    this.save(fresh);
    return fresh;
  }
}

export const SaveManager = new SaveManagerClass();
