import { useState } from 'react';
import { Bot, Play, Shuffle, Swords, Trophy, X, Zap } from 'lucide-react';
import { AudioManager } from '../game/AudioManager';
import {
  ARENAS,
  buildPlaylistQueue,
  GADGETS,
  GAME_MODES,
  MATCH_LENGTH_PRESETS,
} from '../game/catalog';
import type { ArenaId, GadgetType, GameModeId, MatchConfig } from '../game/types';

interface PlaySetupModalProps {
  localPlayerId: string;
  selectedGadget: GadgetType;
  onSelectGadget: (g: GadgetType) => void;
  onStart: (config: MatchConfig) => void;
  onClose: () => void;
}

const PRESET_ICONS = {
  quick_5: Zap,
  standard_8: Swords,
  championship_10: Trophy,
} as const;

export function PlaySetupModal({
  localPlayerId,
  selectedGadget,
  onSelectGadget,
  onStart,
  onClose,
}: PlaySetupModalProps) {
  const [tab, setTab] = useState<'quick' | 'playlist' | 'practice'>('quick');
  const [modeId, setModeId] = useState<GameModeId>('bomb_survival');
  const [arenaId, setArenaId] = useState<ArenaId>('volcano');
  const [durationSec, setDurationSec] = useState(90);
  const [botCount, setBotCount] = useState(3);
  const [selectedRounds, setSelectedRounds] = useState<5 | 8 | 10>(5);

  const launch = () => {
    AudioManager.unlock();
    AudioManager.playUiClick();
    const queue = tab === 'playlist'
      ? buildPlaylistQueue(selectedRounds)
      : buildPlaylistQueue(selectedRounds, { modeId, arenaId });

    onStart({
      source: tab === 'practice' ? 'practice' : tab === 'playlist' ? 'playlist' : 'quick',
      modeId: queue[0].modeId,
      arenaId: queue[0].arenaId,
      durationSec,
      botCount,
      isPlaylist: true,
      playlistRound: 1,
      playlistTotalRounds: selectedRounds,
      playlistQueue: queue,
      playlistScores: {},
      tournamentStandings: {},
      localPlayerId,
      isHost: true,
      seed: Math.floor(Math.random() * 100000),
    });
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-3 sm:p-5">
      <div className="animate-bonk-pop w-full max-w-4xl max-h-[92vh] flex flex-col bg-slate-900 border-2 border-white/15 rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            {([
              { id: 'quick', label: 'Quick Play', icon: Swords },
              { id: 'playlist', label: 'Random Playlist', icon: Shuffle },
              { id: 'practice', label: 'Practice Bots', icon: Bot },
            ] as const).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => {
                  AudioManager.playUiClick();
                  setTab(id);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap transition-colors ${
                  tab === id
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="bonk-scroll flex-1 p-4 sm:p-5 space-y-4">
          {/* Match Length Cards: 5 / 8 / 10 Rounds */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                Match Length
              </span>
              <span className="text-[11px] text-slate-400">
                Auto-advances through every round · Cumulative champion scoring
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {MATCH_LENGTH_PRESETS.map((preset) => {
                const Icon = PRESET_ICONS[preset.id];
                const active = selectedRounds === preset.rounds;
                return (
                  <button
                    key={preset.id}
                    onClick={() => {
                      AudioManager.playUiClick();
                      setSelectedRounds(preset.rounds);
                    }}
                    className={`relative text-left p-3.5 rounded-2xl border-2 cursor-pointer transition-all ${
                      active
                        ? 'bg-slate-800 border-amber-400 shadow-lg'
                        : 'bg-slate-800/55 border-white/10 hover:bg-slate-800/90 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-950 font-bold shrink-0"
                        style={{ backgroundColor: preset.accent }}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <span
                        className="font-display font-bold text-2xl tabular-nums leading-none"
                        style={{ color: active ? preset.accent : '#cbd5e1' }}
                      >
                        {preset.rounds}
                        <span className="text-[10px] font-sans font-bold text-slate-400 ml-1 uppercase">rds</span>
                      </span>
                    </div>
                    <div className="mt-2 font-display font-bold text-base text-white">{preset.title}</div>
                    <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">{preset.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {tab === 'playlist' ? (
            <div className="bg-slate-800/70 rounded-xl p-4 border border-white/10 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                <Shuffle className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-display font-bold text-amber-300">
                  Full Random {selectedRounds}-Round Rotation
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Every round picks a fresh mode & arena automatically. Placement points (100 / 75 / 50 / 35 / 10) plus capped KO & objective bonuses crown the overall champion!
                </p>
              </div>
            </div>
          ) : (
            <>
              <div>
                <div className="text-xs font-bold text-slate-400 mb-2">
                  Round 1 Mode (Auto-rotates after Round 1)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {GAME_MODES.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        AudioManager.playUiClick();
                        setModeId(m.id);
                      }}
                      className={`text-left p-2.5 rounded-xl border cursor-pointer transition-colors ${
                        modeId === m.id
                          ? 'bg-amber-400/20 border-amber-400 text-white'
                          : 'bg-slate-800/75 border-white/10 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <div className="text-sm font-bold truncate">{m.name}</div>
                      <div className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">{m.shortDesc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-400 mb-2">
                  Round 1 Arena (8 Distinct Maps)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ARENAS.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => {
                        AudioManager.playUiClick();
                        setArenaId(a.id);
                      }}
                      className={`text-left p-2.5 rounded-xl border cursor-pointer transition-colors ${
                        arenaId === a.id
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : 'bg-slate-800/75 border-white/10 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: a.accent }} />
                        <span className="text-sm font-bold truncate">{a.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5 truncate">{a.themeDesc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Match Options + Gadget */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-800/60 rounded-xl p-3.5 border border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-300">Round Duration</span>
                <div className="flex gap-1.5">
                  {[60, 90, 120].map((sec) => (
                    <button
                      key={sec}
                      onClick={() => setDurationSec(sec)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums cursor-pointer ${
                        durationSec === sec ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 text-slate-200'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-300">
                  {tab === 'practice' ? 'AI Bots (Practice Only)' : 'Opponents (AI Bots)'}
                </span>
                <div className="flex gap-1.5">
                  {[1, 3, 5, 7].map((c) => (
                    <button
                      key={c}
                      onClick={() => setBotCount(c)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums cursor-pointer ${
                        botCount === c ? 'bg-emerald-400 text-slate-950' : 'bg-slate-900 text-slate-200'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-slate-800/60 rounded-xl p-3.5 border border-white/10">
              <div className="text-xs font-bold text-slate-300 mb-2">Equipped Gadget</div>
              <div className="grid grid-cols-3 gap-1.5">
                {GADGETS.map((g) => (
                  <button
                    key={g.type}
                    onClick={() => {
                      AudioManager.playUiClick();
                      onSelectGadget(g.type);
                    }}
                    className={`px-2 py-1.5 rounded-lg text-[11px] font-bold truncate cursor-pointer border ${
                      selectedGadget === g.type
                        ? 'bg-sky-500/25 border-sky-400 text-white'
                        : 'bg-slate-900 border-white/10 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-white/10 bg-slate-950/60">
          <div className="text-xs text-slate-400">
            WASD move · Space jump · Click punch · K kick · E grab · Q throw · F gadget · Shift dodge
          </div>
          <button
            onClick={launch}
            className="bonk-btn flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-lg px-6 py-2.5 rounded-xl border-2 border-slate-950/50 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Start {selectedRounds}-Round Match</span>
          </button>
        </div>
      </div>
    </div>
  );
}
