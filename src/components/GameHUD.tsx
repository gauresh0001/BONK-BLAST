import { useRef, useState } from 'react';
import { Bomb, Hand, Pause, Shield, Smile, Wind, Zap } from 'lucide-react';
import { GADGET_MAP, MODE_MAP } from '../game/catalog';
import type { GameSettings, MatchHudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: MatchHudSnapshot;
  settings: GameSettings;
  onMove: (x: number, z: number) => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onAction: (a: 'jump' | 'punch' | 'kick' | 'grab' | 'throw' | 'dodge' | 'gadget' | 'emote') => void;
  onThrowHeld: (held: boolean) => void;
  onPause: () => void;
}

export function GameHUD({
  hud,
  settings,
  onMove,
  onCameraDrag,
  onAction,
  onThrowHeld,
  onPause,
}: GameHUDProps) {
  const modeDef = MODE_MAP[hud.modeId];
  const gDef = GADGET_MAP[hud.localGadgetId];

  // Virtual joystick state
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  // Camera drag zone
  const camPointerId = useRef<number | null>(null);
  const camLast = useRef({ x: 0, y: 0 });

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyPointerId.current = e.pointerId;
    joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    if (!joyOrigin.current) return;
    const maxR = 42;
    let dx = cx - joyOrigin.current.x;
    let dy = cy - joyOrigin.current.y;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onMove(dx / maxR, dy / maxR);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    joyOrigin.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const btnScale = settings.controls.scale;
  const btnOpacity = settings.controls.opacity;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Touch-drag camera zone in upper center/right */}
      <div
        className="absolute inset-x-0 top-14 bottom-32 pointer-events-auto"
        onPointerDown={(e) => {
          camPointerId.current = e.pointerId;
          camLast.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (camPointerId.current !== e.pointerId) return;
          onCameraDrag(e.clientX - camLast.current.x, e.clientY - camLast.current.y);
          camLast.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => { camPointerId.current = null; }}
        onPointerCancel={() => { camPointerId.current = null; }}
      />

      {/* Top Match Bar */}
      <div className="absolute top-2.5 inset-x-3 flex items-start justify-between gap-3">
        {/* Left: Health + Equipped item */}
        <div className="bg-slate-900/85 border border-white/15 rounded-xl px-3 py-1.5 min-w-[155px]">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-white">{hud.localAlive ? 'HP' : 'KO!'}</span>
            <span className="text-amber-300 tabular-nums">{hud.localScore} pts</span>
          </div>
          <div className="mt-1 h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${
                hud.localHp > 50 ? 'bg-emerald-400' : hud.localHp > 25 ? 'bg-amber-400' : 'bg-red-500'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, (hud.localHp / hud.localMaxHp) * 100))}%` }}
            />
          </div>
          <div className="flex items-center gap-2 mt-1 text-[10px] font-bold text-slate-300">
            <span>{hud.localHeldLabel ? `${hud.localHeldLabel}${hud.localHeldType === 'weapon' ? ` (${hud.localWeaponUses})` : ''}` : 'Hands Free'}</span>
            {hud.localShield && <span className="text-sky-300">· Shield</span>}
            {hud.localFrozen && <span className="text-cyan-300">· Frozen!</span>}
          </div>
        </div>

        {/* Center: Prominent Round Counter + Timer & Mode Objective */}
        <div className="flex flex-col items-center bg-slate-900/90 border border-white/15 rounded-xl px-4 py-1.5 shadow-lg">
          <div className="flex items-center gap-2.5">
            {hud.isPlaylist && (
              <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-display font-bold text-xs tracking-wide tabular-nums whitespace-nowrap">
                ROUND {hud.playlistRound}/{hud.playlistTotalRounds}
              </span>
            )}
            {modeDef.isTeam && (
              <span className="font-display font-bold text-lg text-red-400 tabular-nums">{hud.teamScores[0]}</span>
            )}
            <span className={`font-display font-bold text-2xl leading-none tabular-nums ${hud.timeLeft <= 10 ? 'text-red-400' : 'text-white'}`}>
              {hud.timeLeft}
            </span>
            {modeDef.isTeam && (
              <span className="font-display font-bold text-lg text-sky-400 tabular-nums">{hud.teamScores[1]}</span>
            )}
          </div>
          <div className="text-[10px] font-bold text-slate-300 whitespace-nowrap mt-0.5">
            {modeDef.name}
            {hud.modeId === 'bomb_tag' || hud.modeId === 'hot_potato' ? ` · Boom in ${hud.tagTimer}s` : ''}
            {hud.modeId === 'king_of_bomb' && hud.controlOwner ? ` · ${hud.controlOwner}` : ''}
          </div>
        </div>

        {/* Right: Alive + FPS + Pause */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="bg-slate-900/85 border border-white/15 rounded-xl px-3 py-1.5 text-right text-[11px] font-bold tabular-nums">
            <div className="text-white">{hud.aliveCount} Alive</div>
            <div className="text-slate-400">{hud.fps} FPS</div>
          </div>
          <button
            onClick={onPause}
            aria-label="Pause"
            className="bonk-btn bg-slate-900/90 hover:bg-slate-800 border border-white/15 rounded-xl p-2.5 text-white cursor-pointer"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Event feed */}
      <div className="absolute left-3 top-20 flex flex-col gap-1 max-w-[230px]">
        {hud.feed.slice(0, 3).map((item) => (
          <div
            key={item.id}
            className="bg-slate-950/70 border border-white/10 rounded-lg px-2.5 py-1 text-[11px] font-bold truncate"
            style={{ color: item.accent }}
          >
            {item.text}
          </div>
        ))}
      </div>

      {/* Warning banner when holding ticking bomb */}
      {hud.localHasTagBomb && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-red-600/95 border-2 border-yellow-300 text-white font-display font-bold text-sm px-4 py-1 rounded-xl">
          YOU HAVE THE BOMB — HIT SOMEONE TO PASS IT!
        </div>
      )}

      {/* Countdown Overlay */}
      {hud.phase === 'countdown' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
          {hud.isPlaylist && (
            <div className="px-4 py-1 rounded-xl bg-slate-900/90 border border-amber-400/60 text-amber-300 font-display font-bold text-lg tracking-wider tabular-nums">
              ROUND {hud.playlistRound}/{hud.playlistTotalRounds} · {modeDef.name.toUpperCase()}
            </div>
          )}
          <div className="font-display font-bold text-8xl text-amber-400 bonk-title-shadow">
            {hud.countdown > 0 ? hud.countdown : 'GO!'}
          </div>
        </div>
      )}

      {/* Left Virtual Movement Joystick */}
      <div
        onPointerDown={handleJoyDown}
        onPointerMove={(e) => { if (joyPointerId.current === e.pointerId) updateJoy(e.clientX, e.clientY); }}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        style={{ opacity: btnOpacity, transform: `scale(${btnScale})`, transformOrigin: 'bottom left' }}
        className="absolute left-5 bottom-5 w-32 h-32 rounded-full bg-slate-950/45 border-2 border-white/25 pointer-events-auto flex items-center justify-center touch-none"
      >
        <div
          className="w-14 h-14 rounded-full bg-white/80 border-2 border-slate-900 shadow-lg"
          style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
        />
      </div>

      {/* Right Action Buttons */}
      <div
        style={{ opacity: btnOpacity, transform: `scale(${btnScale})`, transformOrigin: 'bottom right' }}
        className="absolute right-4 bottom-4 pointer-events-auto grid grid-cols-3 gap-2 items-end"
      >
        {/* Row 1: Emote, Dodge, Gadget */}
        <button
          onPointerDown={(e) => { e.stopPropagation(); onAction('emote'); }}
          className="bonk-btn w-12 h-12 rounded-full bg-slate-900/85 border-2 border-white/25 text-amber-300 flex items-center justify-center cursor-pointer"
          aria-label="Emote"
        >
          <Smile className="w-5 h-5" />
        </button>

        <button
          onPointerDown={(e) => { e.stopPropagation(); onAction('dodge'); }}
          className="bonk-btn relative w-13 h-13 rounded-full bg-emerald-500/90 border-2 border-slate-950 text-slate-950 font-bold text-[10px] flex flex-col items-center justify-center cursor-pointer"
          aria-label="Dodge"
        >
          <Wind className="w-4 h-4" />
          <span>{hud.localDodgeCd > 0 ? hud.localDodgeCd.toFixed(1) : 'DODGE'}</span>
        </button>

        <button
          onPointerDown={(e) => { e.stopPropagation(); onAction('gadget'); }}
          className="bonk-btn relative w-14 h-14 rounded-full border-2 border-slate-950 text-slate-950 font-bold text-[10px] flex flex-col items-center justify-center cursor-pointer"
          style={{ backgroundColor: hud.localGadgetCd > 0 ? '#475569' : gDef.color }}
          aria-label="Gadget"
        >
          <Shield className="w-4 h-4" />
          <span>{hud.localGadgetCd > 0 ? Math.ceil(hud.localGadgetCd) : 'GADGET'}</span>
        </button>

        {/* Row 2: Grab, Throw, Kick */}
        <button
          onPointerDown={(e) => { e.stopPropagation(); onAction('grab'); }}
          className="bonk-btn w-14 h-14 rounded-full bg-violet-500/95 border-2 border-slate-950 text-white font-bold text-[10px] flex flex-col items-center justify-center cursor-pointer"
          aria-label="Grab"
        >
          <Hand className="w-4 h-4" />
          <span>GRAB</span>
        </button>

        <button
          onPointerDown={(e) => { e.stopPropagation(); onThrowHeld(true); }}
          onPointerUp={(e) => { e.stopPropagation(); onThrowHeld(false); }}
          onPointerCancel={() => onThrowHeld(false)}
          className="bonk-btn w-14 h-14 rounded-full bg-orange-500/95 border-2 border-slate-950 text-slate-950 font-bold text-[10px] flex flex-col items-center justify-center cursor-pointer"
          aria-label="Throw"
        >
          <Bomb className="w-4 h-4" />
          <span>THROW</span>
        </button>

        <button
          onPointerDown={(e) => { e.stopPropagation(); onAction('kick'); }}
          className="bonk-btn w-14 h-14 rounded-full border-2 border-slate-950 text-white font-bold text-[10px] flex flex-col items-center justify-center cursor-pointer"
          style={{ backgroundColor: hud.localKickCd > 0 ? '#64748b' : '#ef4444' }}
          aria-label="Kick"
        >
          <Zap className="w-4 h-4" />
          <span>{hud.localKickCd > 0 ? hud.localKickCd.toFixed(1) : 'KICK'}</span>
        </button>

        {/* Row 3: Big Jump & Big Punch */}
        <div />
        <button
          onPointerDown={(e) => { e.stopPropagation(); onAction('punch'); }}
          className="bonk-btn w-16 h-16 rounded-full bg-amber-400 border-2 border-slate-950 text-slate-950 font-display font-bold text-xs flex items-center justify-center cursor-pointer"
          aria-label="Punch"
        >
          PUNCH
        </button>

        <button
          onPointerDown={(e) => { e.stopPropagation(); onAction('jump'); }}
          className="bonk-btn w-16 h-16 rounded-full bg-sky-400 border-2 border-slate-950 text-slate-950 font-display font-bold text-xs flex items-center justify-center cursor-pointer"
          aria-label="Jump"
        >
          JUMP
        </button>
      </div>
    </div>
  );
}
