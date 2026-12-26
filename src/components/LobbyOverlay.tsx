import { Check, Copy, Crown, LogOut, Play } from 'lucide-react';
import { useState } from 'react';
import { AudioManager } from '../game/AudioManager';
import { ARENA_MAP, ARENAS, GAME_MODES, MODE_MAP } from '../game/catalog';
import { MultiplayerManager } from '../game/MultiplayerManager';
import type { ArenaId, GameModeId, RoomState } from '../game/types';

interface LobbyOverlayProps {
  room: RoomState;
  localPlayerId: string;
  notice?: string;
  onLeave: () => void;
}

export function LobbyOverlay({ room, localPlayerId, notice, onLeave }: LobbyOverlayProps) {
  const [copied, setCopied] = useState(false);
  const local = room.players.find((p) => p.id === localPlayerId);
  const isHost = room.hostId === localPlayerId;
  const canStart = isHost && room.players.length >= 2;

  const copyCode = () => {
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-5">
      {/* Top: Room Code + Mode Preview + Leave */}
      <div className="flex items-start justify-between gap-4 pointer-events-auto">
        <div className="bg-slate-900/90 border border-white/15 rounded-2xl px-4 py-2.5 flex items-center gap-4">
          <div>
            <div className="text-[11px] font-bold text-slate-400">Room Code</div>
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-2xl tracking-[0.18em] text-amber-400 tabular-nums">
                {room.code}
              </span>
              <button
                onClick={copyCode}
                aria-label="Copy room code"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="h-9 w-px bg-white/15" />
          <div className="text-xs leading-snug">
            <div className="font-bold text-white flex items-center gap-2">
              <span>{MODE_MAP[room.settings.modeId]?.name}</span>
              <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[10px] font-bold tabular-nums">
                {room.settings.playlistRounds} ROUNDS
              </span>
            </div>
            <div className="text-slate-300">
              {ARENA_MAP[room.settings.arenaId]?.name} · {room.players.length}/{room.settings.maxPlayers}
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            AudioManager.playUiClick();
            onLeave();
          }}
          className="bonk-btn flex items-center gap-1.5 bg-red-600/90 hover:bg-red-500 text-white font-bold text-sm px-4 py-2.5 rounded-xl cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Leave</span>
        </button>
      </div>

      {/* Notice banner */}
      {notice && (
        <div className="self-center bg-slate-900/90 border border-amber-400/50 text-amber-200 text-xs font-bold px-4 py-1.5 rounded-xl">
          {notice}
        </div>
      )}

      {/* Bottom Dock: Player roster + Host controls + Start/Ready */}
      <div className="pointer-events-auto flex flex-col gap-2.5 bg-slate-900/90 border border-white/15 rounded-2xl p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {room.players.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-2 bg-slate-800 border border-white/10 rounded-xl px-3 py-1.5 text-xs font-bold"
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.loadout.skinColor }} />
              <span className="text-white">{p.name}</span>
              {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400" />}
              <span className={p.ready ? 'text-emerald-400' : 'text-slate-400'}>
                {p.ready ? 'Ready' : 'Waiting'}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {isHost ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-950/60 border border-white/10 rounded-lg p-0.5">
                {([5, 8, 10] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => {
                      AudioManager.playUiClick();
                      MultiplayerManager.updateRoomSettings({ playlistRounds: r, isPlaylist: true });
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold tabular-nums cursor-pointer transition-colors ${
                      room.settings.playlistRounds === r
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {r}R
                  </button>
                ))}
              </div>
              <select
                value={room.settings.modeId}
                onChange={(e) => MultiplayerManager.updateRoomSettings({ modeId: e.target.value as GameModeId })}
                className="bg-slate-800 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white"
              >
                {GAME_MODES.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
              <select
                value={room.settings.arenaId}
                onChange={(e) => MultiplayerManager.updateRoomSettings({ arenaId: e.target.value as ArenaId })}
                className="bg-slate-800 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white"
              >
                {ARENAS.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
              <span className="text-xs text-slate-300">
                {room.players.length < 2 ? 'Waiting for 1+ more player to join' : 'All set to brawl'}
              </span>
            </div>
          ) : (
            <div className="text-xs text-slate-300">
              {room.settings.playlistRounds}-Round Tournament · Waiting for host to start
            </div>
          )}

          <div className="flex items-center gap-2">
            {!isHost && (
              <button
                onClick={() => {
                  AudioManager.playUiClick();
                  MultiplayerManager.setReady(!local?.ready);
                }}
                className={`bonk-btn px-5 py-2 rounded-xl font-bold text-sm cursor-pointer ${
                  local?.ready ? 'bg-slate-700 text-white' : 'bg-emerald-400 text-slate-950'
                }`}
              >
                {local?.ready ? 'Unready' : 'Ready Up'}
              </button>
            )}
            {isHost && (
              <button
                disabled={!canStart}
                onClick={() => {
                  AudioManager.playUiClick();
                  MultiplayerManager.startMatch({ round: 1, seed: Math.floor(Math.random() * 100000) });
                }}
                className="bonk-btn flex items-center gap-2 px-6 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-slate-950 font-display font-bold text-base cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>Start Match</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
