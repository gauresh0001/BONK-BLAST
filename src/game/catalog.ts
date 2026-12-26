import type {
  AchievementDef,
  ArenaDef,
  ArenaId,
  BombDef,
  BombType,
  CharacterDef,
  CharacterId,
  CosmeticItem,
  DailyChallenge,
  GadgetDef,
  GadgetType,
  GameModeDef,
  GameModeId,
  WeaponDef,
  WeaponType,
} from './types';

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'rookie',
    name: 'Rookie',
    roleTitle: 'All-Round Brawler',
    defaultColor: '#ff5d47',
    secondaryColor: '#1e3a8a',
    accentColor: '#facc15',
    skinTone: '#ffdfc4',
    costCoins: 0,
    costTokens: 0,
  },
  {
    id: 'bomber',
    name: 'Bomber',
    roleTitle: 'Fuse Specialist',
    defaultColor: '#2563eb',
    secondaryColor: '#0f172a',
    accentColor: '#fb923c',
    skinTone: '#f5cfa0',
    costCoins: 0,
    costTokens: 0,
  },
  {
    id: 'ninja',
    name: 'Ninja',
    roleTitle: 'Sneaky Sprinter',
    defaultColor: '#1e293b',
    secondaryColor: '#ef4444',
    accentColor: '#f8fafc',
    skinTone: '#ffe2c6',
    costCoins: 250,
    costTokens: 0,
  },
  {
    id: 'astronaut',
    name: 'Astronaut',
    roleTitle: 'Orbit Hopper',
    defaultColor: '#f1f5f9',
    secondaryColor: '#0ea5e9',
    accentColor: '#f97316',
    skinTone: '#ffd8b8',
    costCoins: 350,
    costTokens: 0,
  },
  {
    id: 'pirate',
    name: 'Pirate',
    roleTitle: 'Deck Menace',
    defaultColor: '#991b1b',
    secondaryColor: '#451a03',
    accentColor: '#fbbf24',
    skinTone: '#e8b891',
    costCoins: 450,
    costTokens: 0,
  },
  {
    id: 'robot',
    name: 'Robot',
    roleTitle: 'Clank Bot',
    defaultColor: '#14b8a6',
    secondaryColor: '#334155',
    accentColor: '#fde047',
    skinTone: '#cbd5e1',
    costCoins: 500,
    costTokens: 2,
  },
  {
    id: 'chef',
    name: 'Chef',
    roleTitle: 'Sauce Tosser',
    defaultColor: '#fafafa',
    secondaryColor: '#e11d48',
    accentColor: '#fbbf24',
    skinTone: '#ffdcc2',
    costCoins: 600,
    costTokens: 3,
  },
  {
    id: 'monster',
    name: 'Monster',
    roleTitle: 'Goofy Brute',
    defaultColor: '#22c55e',
    secondaryColor: '#065f46',
    accentColor: '#a855f7',
    skinTone: '#86efac',
    costCoins: 750,
    costTokens: 4,
  },
];

export const CHARACTER_MAP = Object.fromEntries(CHARACTERS.map((c) => [c.id, c])) as Record<CharacterId, CharacterDef>;

export const COSMETICS: CosmeticItem[] = [
  // Color skins
  { id: 'skin_coral', category: 'skin', name: 'Coral Blast', color: '#ff5d47', costCoins: 0, costTokens: 0 },
  { id: 'skin_cobalt', category: 'skin', name: 'Cobalt Pop', color: '#2563eb', costCoins: 0, costTokens: 0 },
  { id: 'skin_amber', category: 'skin', name: 'Solar Amber', color: '#f59e0b', costCoins: 120, costTokens: 0 },
  { id: 'skin_emerald', category: 'skin', name: 'Mint Punch', color: '#10b981', costCoins: 120, costTokens: 0 },
  { id: 'skin_berry', category: 'skin', name: 'Berry Fizz', color: '#ec4899', costCoins: 180, costTokens: 0 },
  { id: 'skin_obsidian', category: 'skin', name: 'Charcoal Ops', color: '#334155', costCoins: 240, costTokens: 1 },
  { id: 'skin_gold', category: 'skin', name: 'Champion Gold', color: '#eab308', costCoins: 500, costTokens: 3 },
  { id: 'skin_crimson', category: 'skin', name: 'Volcano Red', color: '#dc2626', costCoins: 180, costTokens: 0 },
  // Hats
  { id: 'none', category: 'hat', name: 'No Hat', costCoins: 0, costTokens: 0 },
  { id: 'hat_cap', category: 'hat', name: 'Turbo Cap', costCoins: 100, costTokens: 0 },
  { id: 'hat_crown', category: 'hat', name: 'Party Crown', costCoins: 420, costTokens: 2 },
  { id: 'hat_propeller', category: 'hat', name: 'Propeller Beanie', costCoins: 220, costTokens: 0 },
  { id: 'hat_tophat', category: 'hat', name: 'Gentleman Top Hat', costCoins: 280, costTokens: 1 },
  { id: 'hat_bucket', category: 'hat', name: 'Traffic Cone', costCoins: 190, costTokens: 0 },
  // Face accessories
  { id: 'face_none', category: 'face', name: 'Clear Face', costCoins: 0, costTokens: 0 },
  { id: 'face_shades', category: 'face', name: 'Cool Shades', costCoins: 140, costTokens: 0 },
  { id: 'face_visor', category: 'face', name: 'Sport Visor', costCoins: 180, costTokens: 0 },
  { id: 'face_mustache', category: 'face', name: 'Mega Mustache', costCoins: 160, costTokens: 0 },
  { id: 'face_monocle', category: 'face', name: 'Fancy Monocle', costCoins: 260, costTokens: 1 },
  // Costumes
  { id: 'default', category: 'costume', name: 'Classic Gear', costCoins: 0, costTokens: 0 },
  { id: 'costume_cape', category: 'costume', name: 'Hero Cape', costCoins: 280, costTokens: 1 },
  { id: 'costume_backpack', category: 'costume', name: 'Jet Pack', costCoins: 320, costTokens: 1 },
  { id: 'costume_bowtie', category: 'costume', name: 'Giant Bowtie', costCoins: 150, costTokens: 0 },
  // Victory poses
  { id: 'wave', category: 'pose', name: 'Happy Wave', costCoins: 0, costTokens: 0 },
  { id: 'flex', category: 'pose', name: 'Power Flex', costCoins: 150, costTokens: 0 },
  { id: 'spin', category: 'pose', name: 'Tornado Spin', costCoins: 220, costTokens: 0 },
  { id: 'bounce', category: 'pose', name: 'Victory Hop', costCoins: 180, costTokens: 0 },
  // Emotes
  { id: 'cheer', category: 'emote', name: 'Big Cheer', costCoins: 0, costTokens: 0 },
  { id: 'taunt', category: 'emote', name: 'Bonk Taunt', costCoins: 120, costTokens: 0 },
  { id: 'laugh', category: 'emote', name: 'Belly Laugh', costCoins: 160, costTokens: 0 },
  { id: 'salute', category: 'emote', name: 'Crisp Salute', costCoins: 200, costTokens: 0 },
];

export const BOMBS: BombDef[] = [
  {
    type: 'normal',
    name: 'Normal Bomb',
    fuseSec: 2.6,
    radius: 4.5,
    knockback: 18,
    damage: 34,
    color: '#1e293b',
    accent: '#fb923c',
    summary: 'Reliable blast with big knockback.',
  },
  {
    type: 'sticky',
    name: 'Sticky Bomb',
    fuseSec: 2.4,
    radius: 4.2,
    knockback: 17,
    damage: 36,
    color: '#a855f7',
    accent: '#f0abfc',
    summary: 'Sticks onto rivals or surfaces.',
  },
  {
    type: 'bouncy',
    name: 'Bouncy Bomb',
    fuseSec: 3.1,
    radius: 4.3,
    knockback: 19,
    damage: 30,
    color: '#ec4899',
    accent: '#fde047',
    summary: 'Ricochets across the arena floor.',
  },
  {
    type: 'freeze',
    name: 'Freeze Bomb',
    fuseSec: 2.3,
    radius: 5.0,
    knockback: 11,
    damage: 20,
    color: '#06b6d4',
    accent: '#e0f2fe',
    summary: 'Chills and freezes nearby fighters.',
  },
  {
    type: 'gravity',
    name: 'Gravity Bomb',
    fuseSec: 3.2,
    radius: 6.2,
    knockback: 21,
    damage: 28,
    color: '#4f46e5',
    accent: '#a5b4fc',
    summary: 'Pulls rivals inward, then blasts out.',
  },
  {
    type: 'clone',
    name: 'Clone Bomb',
    fuseSec: 2.7,
    radius: 4.4,
    knockback: 18,
    damage: 32,
    color: '#10b981',
    accent: '#fef08a',
    summary: 'Spawns decoys — only one is real!',
  },
  {
    type: 'swap',
    name: 'Swap Bomb',
    fuseSec: 2.1,
    radius: 4.2,
    knockback: 9,
    damage: 14,
    color: '#f59e0b',
    accent: '#38bdf8',
    summary: 'Swaps places with the nearest rival.',
  },
  {
    type: 'giant',
    name: 'Giant Bomb',
    fuseSec: 4.0,
    radius: 7.4,
    knockback: 26,
    damage: 46,
    color: '#b91c1c',
    accent: '#fef08a',
    summary: 'Huge boom, extra-long fuse.',
  },
];

export const BOMB_MAP = Object.fromEntries(BOMBS.map((b) => [b.type, b])) as Record<BombType, BombDef>;

export const WEAPONS: WeaponDef[] = [
  { type: 'foam_hammer', name: 'Foam Hammer', range: 2.6, knockback: 17, damage: 20, cooldownSec: 0.55, durability: 6, color: '#ef4444', accent: '#facc15' },
  { type: 'boxing_glove', name: 'Boxing Glove', range: 2.8, knockback: 22, damage: 18, cooldownSec: 0.65, durability: 5, color: '#dc2626', accent: '#f8fafc' },
  { type: 'toy_bat', name: 'Toy Bat', range: 2.7, knockback: 16, damage: 16, cooldownSec: 0.42, durability: 7, color: '#2563eb', accent: '#fde047' },
  { type: 'rubber_chicken', name: 'Rubber Chicken', range: 2.4, knockback: 14, damage: 12, cooldownSec: 0.35, durability: 8, color: '#eab308', accent: '#ef4444' },
  { type: 'spring_mallet', name: 'Spring Mallet', range: 2.9, knockback: 24, damage: 22, cooldownSec: 0.78, durability: 4, color: '#10b981', accent: '#e2e8f0' },
  { type: 'plunger', name: 'Cartoon Plunger', range: 2.5, knockback: 15, damage: 14, cooldownSec: 0.48, durability: 6, color: '#ec4899', accent: '#92400e' },
];

export const WEAPON_MAP = Object.fromEntries(WEAPONS.map((w) => [w.type, w])) as Record<WeaponType, WeaponDef>;

export const GADGETS: GadgetDef[] = [
  { type: 'shield', name: 'Mini Shield', cooldownSec: 12, durationSec: 5, color: '#38bdf8', summary: 'Blocks the next incoming hit or blast.' },
  { type: 'speed_boots', name: 'Speed Boots', cooldownSec: 10, durationSec: 4, color: '#facc15', summary: 'Short burst of super running speed.' },
  { type: 'banana_trap', name: 'Banana Trap', cooldownSec: 9, durationSec: 14, color: '#eab308', summary: 'Drops a slick peel that flips rivals.' },
  { type: 'spring_trap', name: 'Spring Trap', cooldownSec: 11, durationSec: 14, color: '#22c55e', summary: 'Launches anyone who steps on it sky-high.' },
  { type: 'decoy', name: 'Decoy', cooldownSec: 13, durationSec: 7, color: '#a855f7', summary: 'Spawns a fake lookalike to fool fighters.' },
  { type: 'smoke_bomb', name: 'Smoke Bomb', cooldownSec: 12, durationSec: 5, color: '#94a3b8', summary: 'Deploys a cartoon smoke puff cover.' },
];

export const GADGET_MAP = Object.fromEntries(GADGETS.map((g) => [g.type, g])) as Record<GadgetType, GadgetDef>;

export const GAME_MODES: GameModeDef[] = [
  {
    id: 'bomb_survival',
    name: 'Bomb Survival',
    shortDesc: 'Dodge raining bombs & stay standing',
    rules: 'Bombs continuously drop into the arena. Knock rivals out and avoid getting blown off the ledge.',
    isTeam: false,
    hasRespawn: false,
    defaultDurationSec: 90,
    accent: '#f97316',
  },
  {
    id: 'last_man_standing',
    name: 'Last Man Standing',
    shortDesc: 'Free-for-all knockout brawl',
    rules: 'Use punches, weapons, and bombs to eliminate every rival. Arena hazards speed up over time.',
    isTeam: false,
    hasRespawn: false,
    defaultDurationSec: 90,
    accent: '#ef4444',
  },
  {
    id: 'bomb_tag',
    name: 'Bomb Tag',
    shortDesc: 'Pass the ticking bomb fast',
    rules: 'One fighter holds the armed bomb. Hit or grab someone to pass it before boom!',
    isTeam: false,
    hasRespawn: false,
    defaultDurationSec: 90,
    accent: '#facc15',
  },
  {
    id: 'bomb_hockey',
    name: 'Bomb Hockey',
    shortDesc: '2-team explosive ball showdown',
    rules: 'Punch, kick, or blast the giant explosive ball into the rival team goal.',
    isTeam: true,
    hasRespawn: true,
    defaultDurationSec: 100,
    accent: '#0ea5e9',
  },
  {
    id: 'team_blast',
    name: 'Team Blast',
    shortDesc: 'Red vs Blue KO brawl',
    rules: 'Two teams clash with fast respawns. Every rival KO scores a point for your squad.',
    isTeam: true,
    hasRespawn: true,
    defaultDurationSec: 90,
    accent: '#8b5cf6',
  },
  {
    id: 'king_of_bomb',
    name: 'King of the Bomb',
    shortDesc: 'Hold the golden center ring',
    rules: 'Stand inside the central control zone to rack up points. Blast rivals out to steal control.',
    isTeam: false,
    hasRespawn: true,
    defaultDurationSec: 90,
    accent: '#eab308',
  },
  {
    id: 'treasure_chaos',
    name: 'Treasure Chaos',
    shortDesc: 'Collect & steal scattered coins',
    rules: 'Grab glowing coins across the arena. Getting bonked spills your coins onto the floor!',
    isTeam: false,
    hasRespawn: true,
    defaultDurationSec: 80,
    accent: '#10b981',
  },
  {
    id: 'hot_potato',
    name: 'Hot Potato',
    shortDesc: 'Shorter fuse every elimination',
    rules: 'Tag rivals to ditch the sizzling potato bomb. Each round gets faster until one remains.',
    isTeam: false,
    hasRespawn: false,
    defaultDurationSec: 90,
    accent: '#ec4899',
  },
];

export const MODE_MAP = Object.fromEntries(GAME_MODES.map((m) => [m.id, m])) as Record<GameModeId, GameModeDef>;

export const ARENAS: ArenaDef[] = [
  {
    id: 'volcano',
    name: 'Volcano Arena',
    themeDesc: 'Basalt caldera & magma moat',
    hazardDesc: 'Falling lava rocks & crumbling rims',
    skyTop: '#3b1010',
    skyBottom: '#f97316',
    fogColor: '#7c2d12',
    accent: '#fb923c',
    friction: 1.0,
    gravityScale: 1.0,
    radius: 13.5,
  },
  {
    id: 'sky_islands',
    name: 'Sky Islands',
    themeDesc: 'Floating meadows & windmills',
    hazardDesc: 'Moving bridges & gusting wind',
    skyTop: '#0284c7',
    skyBottom: '#bae6fd',
    fogColor: '#93c5fd',
    accent: '#38bdf8',
    friction: 1.0,
    gravityScale: 0.96,
    radius: 13.5,
  },
  {
    id: 'toy_factory',
    name: 'Toy Factory',
    themeDesc: 'Playroom floor & giant gears',
    hazardDesc: 'Conveyor belts & foam sweepers',
    skyTop: '#1e3a5f',
    skyBottom: '#f59e0b',
    fogColor: '#334155',
    accent: '#facc15',
    friction: 1.05,
    gravityScale: 1.0,
    radius: 14,
  },
  {
    id: 'pirate_ship',
    name: 'Pirate Ship',
    themeDesc: 'Sunlit galleon on open sea',
    hazardDesc: 'Swinging anchor & deck cannons',
    skyTop: '#0369a1',
    skyBottom: '#7dd3fc',
    fogColor: '#60a5fa',
    accent: '#d97706',
    friction: 0.98,
    gravityScale: 1.0,
    radius: 13.8,
  },
  {
    id: 'ice_kingdom',
    name: 'Ice Kingdom',
    themeDesc: 'Glacier court & crystal spires',
    hazardDesc: 'Slippery ice & falling icicles',
    skyTop: '#1e40af',
    skyBottom: '#e0f2fe',
    fogColor: '#bae6fd',
    accent: '#67e8f9',
    friction: 0.28,
    gravityScale: 1.0,
    radius: 13.5,
  },
  {
    id: 'candy_land',
    name: 'Candy Land',
    themeDesc: 'Frosting plaza & lollipops',
    hazardDesc: 'Bouncy gumdrops & sticky caramel',
    skyTop: '#be185d',
    skyBottom: '#fbcfe8',
    fogColor: '#f9a8d4',
    accent: '#ec4899',
    friction: 1.08,
    gravityScale: 0.96,
    radius: 13.5,
  },
  {
    id: 'space_station',
    name: 'Space Station',
    themeDesc: 'Orbital deck & ringed planet',
    hazardDesc: 'Low gravity & laser sweepers',
    skyTop: '#090d1a',
    skyBottom: '#1e293b',
    fogColor: '#0f172a',
    accent: '#22d3ee',
    friction: 0.95,
    gravityScale: 0.62,
    radius: 13.5,
  },
  {
    id: 'desert_temple',
    name: 'Desert Temple',
    themeDesc: 'Sandstone ruins & obelisks',
    hazardDesc: 'Sliding walls & shaky floor tiles',
    skyTop: '#b45309',
    skyBottom: '#fde68a',
    fogColor: '#f59e0b',
    accent: '#fbbf24',
    friction: 1.0,
    gravityScale: 1.0,
    radius: 13.5,
  },
];

export const ARENA_MAP = Object.fromEntries(ARENAS.map((a) => [a.id, a])) as Record<ArenaId, ArenaDef>;

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_match', title: 'First Bonk', desc: 'Complete your first match', rewardCoins: 100, rewardTokens: 1, statKey: 'matchesPlayed', target: 1 },
  { id: 'first_win', title: 'Crown Chaser', desc: 'Win a match in any mode', rewardCoins: 180, rewardTokens: 1, statKey: 'wins', target: 1 },
  { id: 'five_wins', title: 'Arena Legend', desc: 'Win 5 matches total', rewardCoins: 400, rewardTokens: 2, statKey: 'wins', target: 5 },
  { id: 'ko_10', title: 'Knockout Kid', desc: 'Land 10 knockouts', rewardCoins: 200, rewardTokens: 1, statKey: 'kos', target: 10 },
  { id: 'bombs_25', title: 'Fuse Fanatic', desc: 'Throw 25 bombs', rewardCoins: 220, rewardTokens: 1, statKey: 'bombsThrown', target: 25 },
  { id: 'coins_30', title: 'Treasure Hunter', desc: 'Collect 30 arena coins', rewardCoins: 260, rewardTokens: 1, statKey: 'coinsCollected', target: 30 },
  { id: 'goals_5', title: 'Blast Striker', desc: 'Score 5 Bomb Hockey goals', rewardCoins: 240, rewardTokens: 1, statKey: 'goalsScored', target: 5 },
];

export function createDailyChallenges(): DailyChallenge[] {
  return [
    { id: 'dc_play_2', title: 'Play 2 matches today', target: 2, progress: 0, rewardCoins: 120, claimed: false, statKey: 'matchesPlayed' },
    { id: 'dc_ko_3', title: 'Score 3 knockouts', target: 3, progress: 0, rewardCoins: 150, claimed: false, statKey: 'kos' },
    { id: 'dc_bomb_5', title: 'Throw 5 bombs', target: 5, progress: 0, rewardCoins: 100, claimed: false, statKey: 'bombsThrown' },
  ];
}

export interface MatchLengthPreset {
  rounds: 5 | 8 | 10;
  id: 'quick_5' | 'standard_8' | 'championship_10';
  title: string;
  subtitle: string;
  description: string;
  accent: string;
}

export const MATCH_LENGTH_PRESETS: MatchLengthPreset[] = [
  {
    rounds: 5,
    id: 'quick_5',
    title: 'Quick Match',
    subtitle: '5 Rounds',
    description: 'Fast, explosive 5-round party showdown.',
    accent: '#22c55e',
  },
  {
    rounds: 8,
    id: 'standard_8',
    title: 'Standard Match',
    subtitle: '8 Rounds',
    description: 'Full rotation across 8 wild modes & arenas.',
    accent: '#38bdf8',
  },
  {
    rounds: 10,
    id: 'championship_10',
    title: 'Championship Match',
    subtitle: '10 Rounds',
    description: 'The ultimate tournament crown battle.',
    accent: '#fbbf24',
  },
];

export const PLACEMENT_POINTS = [100, 75, 50, 35, 10, 10, 10, 10];

export function validatePlayerName(raw: string): { valid: boolean; cleaned: string; error?: string } {
  const cleaned = raw.replace(/[^\w\s\-]/g, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length < 3) {
    return { valid: false, cleaned, error: 'Name must be 3 to 8 characters.' };
  }
  if (cleaned.length > 8) {
    return { valid: false, cleaned: cleaned.slice(0, 8), error: 'Max 8 characters allowed.' };
  }
  return { valid: true, cleaned };
}

export function sanitizePlayerName(raw: string, fallback = 'Player'): string {
  const cleaned = raw.replace(/[^\w\s\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);
  if (cleaned.length >= 3) return cleaned;
  return fallback.slice(0, 8);
}

export function computePlacementPoints(placement: number): number {
  return PLACEMENT_POINTS[Math.max(0, Math.min(PLACEMENT_POINTS.length - 1, placement - 1))] ?? 10;
}

export function buildPlaylistQueue(
  roundCount = 5,
  firstEntry?: { modeId: GameModeId; arenaId: ArenaId }
): Array<{ modeId: GameModeId; arenaId: ArenaId }> {
  const modePool = [...GAME_MODES].sort(() => Math.random() - 0.5);
  const arenaPool = [...ARENAS].sort(() => Math.random() - 0.5);
  const queue: Array<{ modeId: GameModeId; arenaId: ArenaId }> = [];

  if (firstEntry) {
    queue.push(firstEntry);
  }

  let mIdx = 0;
  let aIdx = 0;
  while (queue.length < roundCount) {
    const mode = modePool[mIdx % modePool.length];
    const arena = arenaPool[aIdx % arenaPool.length];
    mIdx++;
    aIdx++;
    const prev = queue[queue.length - 1];
    if (prev && prev.modeId === mode.id && modePool.length > 1) {
      continue;
    }
    queue.push({ modeId: mode.id, arenaId: arena.id });
  }
  return queue;
}
