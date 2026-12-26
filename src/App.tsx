import { useCallback, useEffect, useRef, useState } from 'react';
import { CharacterScreen } from './components/CharacterScreen';
import { GameHUD } from './components/GameHUD';
import { LandscapeGuard } from './components/LandscapeGuard';
import { LobbyOverlay } from './components/LobbyOverlay';
import { LocalPlayModal } from './components/LocalPlayModal';
import { MainMenu } from './components/MainMenu';
import { MatchResultsModal } from './components/MatchResultsModal';
import { PlaySetupModal } from './components/PlaySetupModal';
import { ProfileModal } from './components/ProfileModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopScreen } from './components/ShopScreen';
import { StudioIntro } from './components/StudioIntro';
import { AudioManager } from './game/AudioManager';
import { ACHIEVEMENTS, CHARACTER_MAP, sanitizePlayerName } from './game/catalog';
import { GameEngine } from './game/GameEngine';
import { MultiplayerManager } from './game/MultiplayerManager';
import { SaveManager } from './game/SaveManager';
import type {
  AppScreen,
  CharacterId,
  CosmeticItem,
  GameSettings,
  MatchConfig,
  MatchHudSnapshot,
  MatchResultPayload,
  PlayerLoadout,
  RoomState,
  SaveData,
  TournamentPlayerStanding,
} from './game/types';

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => SaveManager.load());
  const [screen, setScreen] = useState<AppScreen>('intro');
  const [showPlayModal, setShowPlayModal] = useState(false);
  const [showLocalModal, setShowLocalModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showPause, setShowPause] = useState(false);

  const [room, setRoom] = useState<RoomState | null>(null);
  const [lobbyNotice, setLobbyNotice] = useState<string | undefined>(undefined);
  const [hud, setHud] = useState<MatchHudSnapshot | null>(null);
  const [results, setResults] = useState<MatchResultPayload | null>(null);

  const saveRef = useRef(save);
  saveRef.current = save;

  const persist = useCallback((updater: (cur: SaveData) => SaveData) => {
    const next = SaveManager.update(updater);
    setSave(next);
    return next;
  }, []);

  const handleMatchEnd = useCallback(
    (payload: MatchResultPayload) => {
      setResults(payload);
      setShowPause(false);

      if (payload.isPlaylistFinal) {
        setScreen('champion');
        const champLoadout = payload.champion?.loadout || saveRef.current.loadout;
        engineRef.current?.enterChampionShowcase(champLoadout);
      } else {
        setScreen('results');
      }

      const localRow = payload.rows.find((r) => r.isLocal);
      persist((cur) => {
        const nextStats = {
          ...cur.stats,
          matchesPlayed: cur.stats.matchesPlayed + 1,
          wins: cur.stats.wins + (localRow?.placement === 1 ? 1 : 0),
          kos: cur.stats.kos + (localRow?.kos || 0),
          coinsCollected: cur.stats.coinsCollected + (localRow?.coins || 0),
          goalsScored: cur.stats.goalsScored + (localRow?.goals || 0),
        };
        const nextDaily = cur.dailyChallenges.map((dc) => {
          if (dc.claimed) return dc;
          const inc =
            dc.statKey === 'matchesPlayed' ? 1 :
            dc.statKey === 'kos' ? (localRow?.kos || 0) :
            dc.statKey === 'bombsThrown' ? 2 : 0;
          return { ...dc, progress: dc.progress + inc };
        });
        return {
          ...cur,
          coins: cur.coins + payload.coinsEarned,
          tokens: cur.tokens + payload.tokensEarned,
          stats: nextStats,
          dailyChallenges: nextDaily,
        };
      });
    },
    [persist]
  );

  // Mount Three.js engine once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    AudioManager.setVolumes(save.settings.musicVolume, save.settings.sfxVolume, save.settings.vibration);

    const engine = new GameEngine(host, save.settings, save.loadout, save.playerName, {
      onHud: (snap) => setHud(snap),
      onMatchEnd: handleMatchEnd,
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      AudioManager.stopMusic();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to real WebSocket multiplayer room updates
  useEffect(() => {
    const unsub = MultiplayerManager.subscribe({
      onRoom: (nextRoom, notice) => {
        setRoom(nextRoom);
        setLobbyNotice(notice);
        if (nextRoom) {
          setShowLocalModal(false);
          setScreen('lobby');
          engineRef.current?.updateLobby(nextRoom);
        } else if (screen === 'lobby') {
          setScreen('menu');
          engineRef.current?.enterMenu(saveRef.current.loadout, 'sky_islands');
        }
      },
      onMatchStart: (activeRoom, seed) => {
        const localId = MultiplayerManager.playerId;
        const ranked = [...activeRoom.players].sort((a, b) =>
          b.playlistPoints - a.playlistPoints ||
          b.roundWins - a.roundWins ||
          b.totalKos - a.totalKos ||
          b.totalRawScore - a.totalRawScore
        );
        const tournamentStandings: Record<string, TournamentPlayerStanding> = {};
        ranked.forEach((p, idx) => {
          tournamentStandings[p.id] = {
            points: p.playlistPoints || 0,
            roundWins: p.roundWins || 0,
            totalKos: p.totalKos || 0,
            totalRawScore: p.totalRawScore || 0,
            totalCoins: 0,
            totalGoals: 0,
            lastRank: idx + 1,
          };
        });

        const config: MatchConfig = {
          source: 'lan',
          modeId: activeRoom.settings.modeId,
          arenaId: activeRoom.settings.arenaId,
          durationSec: activeRoom.settings.durationSec,
          botCount: 0,
          isPlaylist: true,
          playlistRound: activeRoom.round,
          playlistTotalRounds: activeRoom.settings.playlistRounds,
          playlistQueue: activeRoom.playlistQueue || [],
          playlistScores: Object.fromEntries(activeRoom.players.map((p) => [p.id, p.playlistPoints])),
          tournamentStandings,
          room: activeRoom,
          localPlayerId: localId,
          isHost: activeRoom.hostId === localId,
          seed,
        };
        setRoom(activeRoom);
        setResults(null);
        setShowPause(false);
        setScreen('playing');
        engineRef.current?.startMatch(config, saveRef.current.loadout, saveRef.current.playerName);
      },
    });
    return unsub;
  }, [screen]);

  const startLocalMatch = useCallback((config: MatchConfig) => {
    AudioManager.startMusic();
    setShowPlayModal(false);
    setShowLocalModal(false);
    setResults(null);
    setShowPause(false);
    setScreen('playing');
    engineRef.current?.startMatch(config, saveRef.current.loadout, saveRef.current.playerName);
  }, []);

  const handleRenamePlayer = useCallback(
    (rawName: string) => {
      const cleaned = sanitizePlayerName(rawName, saveRef.current.playerName);
      const next = persist((cur) => ({ ...cur, playerName: cleaned }));
      if (MultiplayerManager.room) {
        MultiplayerManager.updateCharacter(cleaned, next.loadout);
      }
    },
    [persist]
  );

  const handleSettingsChange = useCallback(
    (next: GameSettings) => {
      persist((cur) => ({ ...cur, settings: next }));
      AudioManager.setVolumes(next.musicVolume, next.sfxVolume, next.vibration);
      engineRef.current?.updateSettings(next);
    },
    [persist]
  );

  const handleUpdateLoadout = useCallback(
    (patch: Partial<PlayerLoadout>) => {
      const next = persist((cur) => ({ ...cur, loadout: { ...cur.loadout, ...patch } }));
      engineRef.current?.updateShowcaseLoadout(next.loadout, true);
      if (MultiplayerManager.room) {
        MultiplayerManager.updateCharacter(next.playerName, next.loadout);
      }
    },
    [persist]
  );

  const handleBuyCharacter = useCallback(
    (id: CharacterId) => {
      const def = CHARACTER_MAP[id];
      if (!def) return;
      const next = persist((cur) => {
        if (cur.unlockedCharacters.includes(id)) return cur;
        if (cur.coins < def.costCoins || cur.tokens < def.costTokens) return cur;
        return {
          ...cur,
          coins: cur.coins - def.costCoins,
          tokens: cur.tokens - def.costTokens,
          unlockedCharacters: [...cur.unlockedCharacters, id],
          loadout: { ...cur.loadout, characterId: id, skinColor: def.defaultColor },
        };
      });
      engineRef.current?.updateShowcaseLoadout(next.loadout, true);
    },
    [persist]
  );

  const handleBuyCosmetic = useCallback(
    (item: CosmeticItem) => {
      const next = persist((cur) => {
        if (cur.unlockedCosmetics.includes(item.id)) return cur;
        if (cur.coins < item.costCoins || cur.tokens < item.costTokens) return cur;
        const patch: Partial<PlayerLoadout> = {};
        if (item.category === 'skin' && item.color) patch.skinColor = item.color;
        if (item.category === 'hat') patch.hatId = item.id;
        if (item.category === 'face') patch.faceId = item.id;
        if (item.category === 'costume') patch.costumeId = item.id;
        if (item.category === 'pose') patch.poseId = item.id;
        if (item.category === 'emote') patch.emoteId = item.id;
        return {
          ...cur,
          coins: cur.coins - item.costCoins,
          tokens: cur.tokens - item.costTokens,
          unlockedCosmetics: [...cur.unlockedCosmetics, item.id],
          loadout: { ...cur.loadout, ...patch },
        };
      });
      engineRef.current?.updateShowcaseLoadout(next.loadout, true);
    },
    [persist]
  );

  const handleClaimDaily = useCallback(
    (id: string) => {
      persist((cur) => {
        let bonus = 0;
        const list = cur.dailyChallenges.map((d) => {
          if (d.id === id && !d.claimed && d.progress >= d.target) {
            bonus = d.rewardCoins;
            return { ...d, claimed: true };
          }
          return d;
        });
        return { ...cur, coins: cur.coins + bonus, dailyChallenges: list };
      });
    },
    [persist]
  );

  const handleClaimAchievement = useCallback(
    (id: string) => {
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (!def) return;
      persist((cur) => {
        if (cur.claimedAchievements.includes(id)) return cur;
        if (cur.stats[def.statKey] < def.target) return cur;
        return {
          ...cur,
          coins: cur.coins + def.rewardCoins,
          tokens: cur.tokens + def.rewardTokens,
          claimedAchievements: [...cur.claimedAchievements, id],
        };
      });
    },
    [persist]
  );

  const returnToMenu = useCallback(() => {
    setShowPause(false);
    setResults(null);
    setScreen('menu');
    engineRef.current?.enterMenu(saveRef.current.loadout, 'sky_islands');
  }, []);

  const handleNextPlaylistRound = useCallback(() => {
    if (!results) return;
    const cfg = results.config;
    const nextRound = cfg.playlistRound + 1;
    const nextScores: Record<string, number> = { ...cfg.playlistScores };
    const nextStandings: Record<string, TournamentPlayerStanding> = { ...cfg.tournamentStandings };

    results.overallStandings.forEach((r) => {
      nextScores[r.id] = r.playlistTotalPoints;
      const prev = nextStandings[r.id];
      nextStandings[r.id] = {
        points: r.playlistTotalPoints,
        roundWins: r.roundWins,
        totalKos: r.totalKos,
        totalRawScore: r.totalRawScore,
        totalCoins: (prev?.totalCoins || 0) + r.coins,
        totalGoals: (prev?.totalGoals || 0) + r.goals,
        lastRank: r.overallRank,
      };
    });

    if (cfg.source === 'lan' && cfg.isHost && room) {
      MultiplayerManager.startMatch({ round: nextRound, seed: Math.floor(Math.random() * 100000) });
      return;
    }

    const nextEntry = cfg.playlistQueue[nextRound - 1] || cfg.playlistQueue[0];
    if (!nextEntry) return;
    startLocalMatch({
      ...cfg,
      modeId: nextEntry.modeId,
      arenaId: nextEntry.arenaId,
      playlistRound: nextRound,
      playlistScores: nextScores,
      tournamentStandings: nextStandings,
      seed: Math.floor(Math.random() * 100000),
    });
  }, [results, room, startLocalMatch]);

  const handleRematch = useCallback(() => {
    if (!results) return;
    if (results.config.source === 'lan' && results.config.isHost) {
      MultiplayerManager.startMatch({ round: 1, seed: Math.floor(Math.random() * 100000) });
    } else {
      const firstEntry = results.config.playlistQueue[0];
      startLocalMatch({
        ...results.config,
        modeId: firstEntry?.modeId || results.config.modeId,
        arenaId: firstEntry?.arenaId || results.config.arenaId,
        playlistRound: 1,
        playlistScores: {},
        tournamentStandings: {},
        seed: Math.floor(Math.random() * 100000),
      });
    }
  }, [results, startLocalMatch]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Dedicated isolated WebGL canvas host */}
      <div ref={canvasHostRef} className="fixed inset-0 z-0" />

      <LandscapeGuard />

      {screen === 'intro' && (
        <StudioIntro
          onDone={() => {
            AudioManager.unlock();
            AudioManager.startMusic();
            setScreen('menu');
            engineRef.current?.enterMenu(saveRef.current.loadout, 'sky_islands');
          }}
        />
      )}

      {screen === 'menu' && (
        <MainMenu
          save={save}
          onRenamePlayer={handleRenamePlayer}
          onOpenPlay={() => setShowPlayModal(true)}
          onOpenLocal={() => setShowLocalModal(true)}
          onOpenCharacters={() => {
            setScreen('characters');
            engineRef.current?.enterCharacterShowcase(saveRef.current.loadout);
          }}
          onOpenShop={() => setScreen('shop')}
          onOpenSettings={() => setShowSettings(true)}
          onOpenProfile={() => setShowProfile(true)}
        />
      )}

      {screen === 'characters' && (
        <CharacterScreen
          save={save}
          onRotate={(dx) => engineRef.current?.rotateShowcase(dx)}
          onUpdateLoadout={handleUpdateLoadout}
          onBuyCharacter={handleBuyCharacter}
          onBuyCosmetic={handleBuyCosmetic}
          onBack={returnToMenu}
        />
      )}

      {screen === 'shop' && (
        <ShopScreen
          save={save}
          onBuyCharacter={handleBuyCharacter}
          onBuyCosmetic={handleBuyCosmetic}
          onClaimDaily={handleClaimDaily}
          onClaimAchievement={handleClaimAchievement}
          onBack={returnToMenu}
        />
      )}

      {screen === 'lobby' && room && (
        <LobbyOverlay
          room={room}
          localPlayerId={MultiplayerManager.playerId}
          notice={lobbyNotice}
          onLeave={() => {
            MultiplayerManager.leaveRoom();
            returnToMenu();
          }}
        />
      )}

      {screen === 'playing' && hud && (
        <GameHUD
          hud={hud}
          settings={save.settings}
          onMove={(x, z) => engineRef.current?.setTouchMove(x, z)}
          onCameraDrag={(dx, dy) => engineRef.current?.rotateCameraBy(dx, dy)}
          onAction={(a) => engineRef.current?.triggerAction(a)}
          onThrowHeld={(held) => engineRef.current?.setThrowHeld(held)}
          onPause={() => setShowPause(true)}
        />
      )}

      {showPause && screen === 'playing' && (
        <div className="fixed inset-0 z-40 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="animate-bonk-pop bg-slate-900 border-2 border-white/15 rounded-2xl p-6 w-full max-w-xs space-y-3 text-center">
            <h2 className="font-display font-bold text-3xl text-white">Paused</h2>
            <button
              onClick={() => setShowPause(false)}
              className="bonk-btn w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 font-display font-bold text-lg cursor-pointer"
            >
              Resume
            </button>
            <button
              onClick={() => { setShowPause(false); setShowSettings(true); }}
              className="bonk-btn w-full py-2.5 rounded-xl bg-slate-800 text-white font-bold text-sm cursor-pointer"
            >
              Settings
            </button>
            <button
              onClick={() => {
                if (MultiplayerManager.room) MultiplayerManager.leaveRoom();
                returnToMenu();
              }}
              className="bonk-btn w-full py-2.5 rounded-xl bg-red-600/90 text-white font-bold text-sm cursor-pointer"
            >
              Exit Match
            </button>
          </div>
        </div>
      )}

      {(screen === 'results' || screen === 'champion') && results && (
        <MatchResultsModal
          result={results}
          isChampionScreen={screen === 'champion'}
          onNextRound={handleNextPlaylistRound}
          onRematch={handleRematch}
          onReturnLobby={() => {
            if (room) {
              MultiplayerManager.returnToLobby();
              setResults(null);
              setScreen('lobby');
              engineRef.current?.updateLobby(room);
            } else {
              returnToMenu();
            }
          }}
          onMainMenu={returnToMenu}
        />
      )}

      {showPlayModal && (
        <PlaySetupModal
          localPlayerId="local_player"
          selectedGadget={save.loadout.gadgetId}
          onSelectGadget={(g) => handleUpdateLoadout({ gadgetId: g })}
          onStart={startLocalMatch}
          onClose={() => setShowPlayModal(false)}
        />
      )}

      {showLocalModal && (
        <LocalPlayModal
          playerName={save.playerName}
          loadout={save.loadout}
          onClose={() => setShowLocalModal(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={save.settings}
          onChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showProfile && (
        <ProfileModal
          save={save}
          onRename={handleRenamePlayer}
          onClose={() => setShowProfile(false)}
        />
      )}
    </div>
  );
}
