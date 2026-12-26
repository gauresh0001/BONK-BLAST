export type AppScreen =
  | 'intro'
  | 'menu'
  | 'characters'
  | 'shop'
  | 'lobby'
  | 'playing'
  | 'results'
  | 'champion';

export type CharacterId =
  | 'rookie'
  | 'bomber'
  | 'ninja'
  | 'astronaut'
  | 'pirate'
  | 'robot'
  | 'chef'
  | 'monster';

export type BombType =
  | 'normal'
  | 'sticky'
  | 'bouncy'
  | 'freeze'
  | 'gravity'
  | 'clone'
  | 'swap'
  | 'giant';

export type WeaponType =
  | 'foam_hammer'
  | 'boxing_glove'
  | 'toy_bat'
  | 'rubber_chicken'
  | 'spring_mallet'
  | 'plunger';

export type GadgetType =
  | 'shield'
  | 'speed_boots'
  | 'banana_trap'
  | 'spring_trap'
  | 'decoy'
  | 'smoke_bomb';

export type GameModeId =
  | 'bomb_survival'
  | 'last_man_standing'
  | 'bomb_tag'
  | 'bomb_hockey'
  | 'team_blast'
  | 'king_of_bomb'
  | 'treasure_chaos'
  | 'hot_potato';

export type ArenaId =
  | 'volcano'
  | 'sky_islands'
  | 'toy_factory'
  | 'pirate_ship'
  | 'ice_kingdom'
  | 'candy_land'
  | 'space_station'
  | 'desert_temple';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';
export type FrameRateCap = 30 | 60;

export interface PlayerLoadout {
  characterId: CharacterId;
  skinColor: string;
  hatId: string;
  faceId: string;
  costumeId: string;
  poseId: string;
  emoteId: string;
  gadgetId: GadgetType;
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  roleTitle: string;
  defaultColor: string;
  secondaryColor: string;
  accentColor: string;
  skinTone: string;
  costCoins: number;
  costTokens: number;
}

export interface CosmeticItem {
  id: string;
  category: 'skin' | 'hat' | 'face' | 'costume' | 'pose' | 'emote';
  name: string;
  color?: string;
  costCoins: number;
  costTokens: number;
}

export interface BombDef {
  type: BombType;
  name: string;
  fuseSec: number;
  radius: number;
  knockback: number;
  damage: number;
  color: string;
  accent: string;
  summary: string;
}

export interface WeaponDef {
  type: WeaponType;
  name: string;
  range: number;
  knockback: number;
  damage: number;
  cooldownSec: number;
  durability: number;
  color: string;
  accent: string;
}

export interface GadgetDef {
  type: GadgetType;
  name: string;
  cooldownSec: number;
  durationSec: number;
  color: string;
  summary: string;
}

export interface GameModeDef {
  id: GameModeId;
  name: string;
  shortDesc: string;
  rules: string;
  isTeam: boolean;
  hasRespawn: boolean;
  defaultDurationSec: number;
  accent: string;
}

export interface ArenaDef {
  id: ArenaId;
  name: string;
  themeDesc: string;
  hazardDesc: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  accent: string;
  friction: number;
  gravityScale: number;
  radius: number;
}

export interface ButtonLayoutConfig {
  scale: number;
  opacity: number;
  offsetX: number;
  offsetY: number;
}

export interface GameSettings {
  graphics: GraphicsPreset;
  fpsCap: FrameRateCap;
  musicVolume: number;
  sfxVolume: number;
  cameraSensitivity: number;
  controlSensitivity: number;
  vibration: boolean;
  language: string;
  controls: ButtonLayoutConfig;
}

export interface MatchStats {
  matchesPlayed: number;
  wins: number;
  kos: number;
  bombsThrown: number;
  coinsCollected: number;
  damageDealt: number;
  goalsScored: number;
  highestCombo: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  rewardCoins: number;
  rewardTokens: number;
  statKey: keyof MatchStats;
  target: number;
}

export interface DailyChallenge {
  id: string;
  title: string;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
  statKey: keyof MatchStats;
}

export interface SaveData {
  version: number;
  playerName: string;
  coins: number;
  tokens: number;
  unlockedCharacters: CharacterId[];
  unlockedCosmetics: string[];
  loadout: PlayerLoadout;
  settings: GameSettings;
  stats: MatchStats;
  claimedAchievements: string[];
  dailyDate: string;
  dailyChallenges: DailyChallenge[];
}

export interface RoomSettings {
  modeId: GameModeId;
  arenaId: ArenaId;
  durationSec: number;
  maxPlayers: number;
  isPlaylist: boolean;
  playlistRounds: number;
}

export interface LobbyPlayer {
  id: string;
  name: string;
  isHost: boolean;
  ready: boolean;
  team: number;
  loadout: PlayerLoadout;
  score: number;
  playlistPoints: number;
  roundWins: number;
  totalKos: number;
  totalRawScore: number;
  connected: boolean;
  isBot: boolean;
}

export interface RoomState {
  code: string;
  hostId: string;
  phase: 'lobby' | 'playing' | 'results';
  round: number;
  settings: RoomSettings;
  playlistQueue: Array<{ modeId: GameModeId; arenaId: ArenaId }>;
  players: LobbyPlayer[];
}

export interface TournamentPlayerStanding {
  points: number;
  roundWins: number;
  totalKos: number;
  totalRawScore: number;
  totalCoins: number;
  totalGoals: number;
  lastRank: number;
}

export interface MatchConfig {
  source: 'quick' | 'playlist' | 'practice' | 'lan';
  modeId: GameModeId;
  arenaId: ArenaId;
  durationSec: number;
  botCount: number;
  isPlaylist: boolean;
  playlistRound: number;
  playlistTotalRounds: number;
  playlistQueue: Array<{ modeId: GameModeId; arenaId: ArenaId }>;
  playlistScores: Record<string, number>;
  tournamentStandings: Record<string, TournamentPlayerStanding>;
  room?: RoomState;
  localPlayerId: string;
  isHost: boolean;
  seed: number;
}

export interface PlayerInputState {
  moveX: number;
  moveZ: number;
  cameraYaw: number;
  jump: boolean;
  punch: boolean;
  kick: boolean;
  grab: boolean;
  throwAction: boolean;
  dodge: boolean;
  gadget: boolean;
  emote: boolean;
}

export interface HudPlayerEntry {
  id: string;
  name: string;
  team: number;
  hp: number;
  maxHp: number;
  score: number;
  coins: number;
  kos: number;
  alive: boolean;
  hasTagBomb: boolean;
  hasShield: boolean;
  isFrozen: boolean;
  isBot: boolean;
  isLocal: boolean;
  color: string;
}

export interface MatchEventNotice {
  id: string;
  text: string;
  accent: string;
}

export interface MatchHudSnapshot {
  phase: 'countdown' | 'playing' | 'ended';
  countdown: number;
  timeLeft: number;
  modeId: GameModeId;
  arenaId: ArenaId;
  objectiveText: string;
  teamScores: [number, number];
  controlOwner: string | null;
  controlTeam: number;
  tagTimer: number;
  localHp: number;
  localMaxHp: number;
  localScore: number;
  localAlive: boolean;
  localFrozen: boolean;
  localShield: boolean;
  localSpeedBoost: boolean;
  localHasTagBomb: boolean;
  localHeldLabel: string | null;
  localHeldType: 'none' | 'bomb' | 'weapon' | 'player';
  localWeaponUses: number;
  localGadgetId: GadgetType;
  localGadgetCd: number;
  localGadgetMaxCd: number;
  localKickCd: number;
  localDodgeCd: number;
  localThrowCharge: number;
  players: HudPlayerEntry[];
  feed: MatchEventNotice[];
  fps: number;
  aliveCount: number;
  isPlaylist: boolean;
  playlistRound: number;
  playlistTotalRounds: number;
}

export interface MatchResultRow {
  id: string;
  name: string;
  characterId: CharacterId;
  loadout: PlayerLoadout;
  color: string;
  team: number;
  score: number;
  kos: number;
  coins: number;
  goals: number;
  survived: boolean;
  isLocal: boolean;
  isBot: boolean;
  placement: number;
  placementPoints: number;
  bonusPoints: number;
  playlistPointsAdded: number;
  playlistTotalPoints: number;
  roundWins: number;
  totalKos: number;
  totalRawScore: number;
  overallRank: number;
  previousOverallRank: number;
}

export interface MatchResultPayload {
  config: MatchConfig;
  winnerId: string;
  winnerName: string;
  winningTeam: number | null;
  champion: MatchResultRow;
  rows: MatchResultRow[];
  overallStandings: MatchResultRow[];
  coinsEarned: number;
  tokensEarned: number;
  isPlaylistFinal: boolean;
  roundNumber: number;
  totalRounds: number;
  autoAdvanceSec: number;
  nextModeId?: GameModeId;
  nextArenaId?: ArenaId;
}

export interface NetActorSnapshot {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  alive: boolean;
  score: number;
  coins: number;
  kos: number;
  anim: string;
  ragdoll: number;
  frozen: number;
  shield: boolean;
  speed: number;
  hasTag: boolean;
  heldKind: 'none' | 'bomb' | 'weapon' | 'player';
  heldLabel: string;
  team: number;
}

export interface NetWorldSnapshot {
  timeLeft: number;
  phase: 'countdown' | 'playing' | 'ended';
  countdown: number;
  teamScores: [number, number];
  controlTeam: number;
  controlOwner: string | null;
  tagTimer: number;
  actors: NetActorSnapshot[];
  ball?: { x: number; y: number; z: number; vx: number; vy: number; vz: number };
}
