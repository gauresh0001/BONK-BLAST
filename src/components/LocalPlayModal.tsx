import { useEffect, useState } from 'react';
import { Radio, Swords, Trophy, Wifi, X, Zap } from 'lucide-react';
import { AudioManager } from '../game/AudioManager';
import { ARENAS, GAME_MODES, MATCH_LENGTH_PRESETS } from '../game/catalog';
import { fetchLanInfo, MultiplayerManager, type LanInfo } from '../game/MultiplayerManager';
import type { ArenaId, GameModeId, PlayerLoadout } from '../game/types';

interface LocalPlayModalProps {
  playerName: string;
  loadout: PlayerLoadout;
  onClose: () => void;
}

const PRESET_ICONS = {
  quick_5: Zap,
  standard_8: Swords,
  championship_10: Trophy,
} as const;

export function LocalPlayModal({ playerName, loadout, onClose }: LocalPlayModalProps) {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [modeId, setModeId] = useState<GameModeId>('bomb_survival');
  const [arenaId, setArenaId] = useState<ArenaId>('volcano');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [playlistRounds, setPlaylistRounds] = useState<5 | 8 | 10>(5);
  const [roomCode, setRoomCode] = useState('');
  const [hostOverride, setHostOverride] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lanInfo, setLanInfo] = useState<LanInfo | null>(null);

  useEffect(() => {
    fetchLanInfo().then(setLanInfo);
    const unsub = MultiplayerManager.subscribe({
      onStatus: (connected, err) => {
        if (err) {
          setError(err);
          setBusy(false);
        } else if (connected) {
          setError('');
        }
      },
      onRoom: (room) => {
        if (room) {
          setBusy(false);
          setStatus('');
        }
      },
    });
    return unsub;
  }, []);

  const handleCreate = async () => {
    AudioManager.playUiClick();
    setError('');
    setBusy(true);
    setStatus('Opening room on LAN WebSocket host...');
    try {
      await MultiplayerManager.createRoom(
        playerName,
        loadout,
        {
          modeId,
          arenaId,
          durationSec: 90,
          maxPlayers,
          isPlaylist: true,
          playlistRounds,
        },
        hostOverride
      );
    } catch (err) {
      setBusy(false);
      setStatus('');
      setError(err instanceof Error ? err.message : 'Unable to create LAN room.');
    }
  };

  const handleJoin = async () => {
    AudioManager.playUiClick();
    const code = roomCode.trim().toUpperCase();
    if (code.length < 4) {
      setError('Enter a valid room code from the host.');
      return;
    }
    setError('');
    setBusy(true);
    setStatus(`Connecting to room ${code}...`);
    try {
      await MultiplayerManager.joinRoom(code, playerName, loadout, hostOverride);
    } catch (err) {
      setBusy(false);
      setStatus('');
      setError(err instanceof Error ? err.message : 'Unable to join room.');
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="animate-bonk-pop w-full max-w-2xl max-h-[92vh] flex flex-col bg-slate-900 border-2 border-white/15 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-sky-400" />
            <h2 className="font-display font-bold text-xl text-white">Local Play (LAN Multiplayer)</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bonk-scroll p-5 space-y-4">
          <div className="flex gap-2">
            <button
              onClick={() => { setTab('create'); setError(''); }}
              className={`flex-1 py-2.5 rounded-xl font-bold text-sm cursor-pointer ${
                tab === 'create' ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-200'
              }`}
            >
              Create Room
            </button>
            <button
              onClick={() => { setTab('join'); setError(''); }}
              className={`flex-1 py-2.5 rounded-xl font-bold text-sm cursor-pointer ${
                tab === 'join' ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-200'
              }`}
            >
              Join Room
            </button>
          </div>

          {tab === 'create' ? (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-bold text-amber-300 uppercase tracking-wider mb-2">
                  Tournament Length
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {MATCH_LENGTH_PRESETS.map((preset) => {
                    const Icon = PRESET_ICONS[preset.id];
                    const active = playlistRounds === preset.rounds;
                    return (
                      <button
                        key={preset.id}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setPlaylistRounds(preset.rounds);
                        }}
                        className={`text-left p-2.5 rounded-xl border-2 cursor-pointer transition-all ${
                          active
                            ? 'bg-slate-800 border-amber-400'
                            : 'bg-slate-800/55 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-950"
                            style={{ backgroundColor: preset.accent }}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <span className="font-display font-bold text-lg tabular-nums" style={{ color: active ? preset.accent : '#cbd5e1' }}>
                            {preset.rounds}R
                          </span>
                        </div>
                        <div className="mt-1.5 text-xs font-bold text-white leading-tight">{preset.title}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block text-xs font-bold text-slate-300">
                  Round 1 Mode
                  <select
                    value={modeId}
                    onChange={(e) => setModeId(e.target.value as GameModeId)}
                    className="mt-1 w-full bg-slate-800 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                  >
                    {GAME_MODES.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-bold text-slate-300">
                  Round 1 Arena
                  <select
                    value={arenaId}
                    onChange={(e) => setArenaId(e.target.value as ArenaId)}
                    className="mt-1 w-full bg-slate-800 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                  >
                    {ARENAS.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-bold text-slate-300">
                  Max Players (2–8)
                  <select
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    className="mt-1 w-full bg-slate-800 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                  >
                    {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>{n} Players</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-300">
                Room Code (5 characters)
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase().slice(0, 6))}
                  placeholder="E.g. K7P2M"
                  className="mt-1 w-full bg-slate-800 border border-white/15 rounded-xl px-4 py-3 text-xl font-display font-bold tracking-[0.2em] text-amber-300 uppercase"
                />
              </label>
            </div>
          )}

          {/* Optional Custom Host IP for Android hotspot / LAN server */}
          <label className="block text-xs font-bold text-slate-400">
            Host Server Address (optional — leave blank to use this server)
            <input
              type="text"
              value={hostOverride}
              onChange={(e) => setHostOverride(e.target.value)}
              placeholder="e.g. 192.168.1.42:3000"
              className="mt-1 w-full bg-slate-950/70 border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
            />
          </label>

          {/* Real LAN Server Info */}
          <div className="flex items-start gap-2.5 bg-slate-800/60 border border-white/10 rounded-xl p-3 text-xs text-slate-300">
            <Wifi className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold text-white">Real WebSocket Host-Authoritative Multiplayer</div>
              <p>
                Players shown in lobbies are strictly real connected clients — zero fake bots. Sessions stay connected across all {playlistRounds} rounds automatically.
                {lanInfo && lanInfo.addresses.length > 0 && (
                  <span className="block mt-1 text-sky-300 tabular-nums">
                    Local Wi-Fi address: {lanInfo.addresses.map((ip) => `${ip}:${lanInfo.port}`).join(' · ')}
                  </span>
                )}
              </p>
              <p className="text-slate-400">
                Note: For pure device-to-device offline Android Wi-Fi Direct / UDP without a Node server, see ANDROID_LAN_GUIDE.md.
              </p>
            </div>
          </div>

          {status && <div className="text-sm font-bold text-sky-300">{status}</div>}
          {error && <div className="text-sm font-bold text-red-400 bg-red-950/50 border border-red-500/30 rounded-xl px-3 py-2">{error}</div>}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-white/10 bg-slate-950/60">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-sm cursor-pointer"
          >
            Cancel
          </button>
          <button
            disabled={busy}
            onClick={tab === 'create' ? handleCreate : handleJoin}
            className="bonk-btn px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-display font-bold text-base cursor-pointer"
          >
            {tab === 'create' ? `Create ${playlistRounds}R Room` : 'Join Room'}
          </button>
        </div>
      </div>
    </div>
  );
}
