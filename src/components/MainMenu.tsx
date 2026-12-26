import { useState } from 'react';
import { Check, Coins, Gem, Pencil, Play, Radio, Settings, ShoppingBag, User, Users, X } from 'lucide-react';
import { AudioManager } from '../game/AudioManager';
import { validatePlayerName } from '../game/catalog';
import type { SaveData } from '../game/types';

interface MainMenuProps {
  save: SaveData;
  onRenamePlayer: (name: string) => void;
  onOpenPlay: () => void;
  onOpenLocal: () => void;
  onOpenCharacters: () => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
}

export function MainMenu({
  save,
  onRenamePlayer,
  onOpenPlay,
  onOpenLocal,
  onOpenCharacters,
  onOpenShop,
  onOpenSettings,
  onOpenProfile,
}: MainMenuProps) {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(save.playerName);
  const [nameError, setNameError] = useState('');

  const click = (fn: () => void) => () => {
    AudioManager.unlock();
    AudioManager.playUiClick();
    fn();
  };

  const openInlineRename = () => {
    AudioManager.unlock();
    AudioManager.playUiClick();
    setNameDraft(save.playerName);
    setNameError('');
    setEditingName(true);
  };

  const cancelRename = () => {
    setEditingName(false);
    setNameError('');
    setNameDraft(save.playerName);
  };

  const commitRename = () => {
    const check = validatePlayerName(nameDraft);
    if (!check.valid) {
      setNameError(check.error || 'Name must be 3 to 8 characters.');
      return;
    }
    AudioManager.playUiClick();
    onRenamePlayer(check.cleaned);
    setEditingName(false);
    setNameError('');
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar: Profile + Currencies + Settings */}
      <div className="flex items-start justify-between gap-4 pointer-events-auto">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 bg-slate-900/90 border border-white/15 rounded-xl px-3.5 py-2">
            <button
              onClick={click(onOpenProfile)}
              className="w-8 h-8 rounded-lg bg-amber-500 hover:bg-amber-400 flex items-center justify-center text-slate-950 font-bold shrink-0 cursor-pointer transition-colors"
              aria-label="Open player profile"
            >
              <User className="w-4 h-4" />
            </button>

            {editingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  autoFocus
                  type="text"
                  value={nameDraft}
                  maxLength={8}
                  onChange={(e) => {
                    setNameDraft(e.target.value);
                    if (nameError) setNameError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename();
                    if (e.key === 'Escape') cancelRename();
                  }}
                  placeholder="3-8 chars"
                  className="w-28 bg-slate-950 border border-amber-400/70 rounded-lg px-2 py-1 text-sm font-bold text-white outline-none"
                />
                <button
                  onClick={commitRename}
                  aria-label="Save name"
                  className="p-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={cancelRename}
                  aria-label="Cancel rename"
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="leading-tight flex items-center gap-2">
                <button
                  onClick={click(onOpenProfile)}
                  className="text-left cursor-pointer"
                >
                  <div className="text-sm font-bold text-white">{save.playerName}</div>
                  <div className="text-[11px] text-amber-300 tabular-nums">
                    {save.stats.wins} Wins · {save.stats.kos} KOs
                  </div>
                </button>
                <button
                  onClick={openInlineRename}
                  aria-label="Rename player"
                  title="Rename (3–8 characters)"
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-slate-300 border border-white/10 transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
          {editingName && nameError && (
            <div className="text-[11px] font-bold text-red-300 bg-red-950/90 border border-red-500/40 rounded-lg px-2.5 py-1 w-fit">
              {nameError}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 bg-slate-900/90 border border-white/15 rounded-xl px-3 py-2 text-sm font-bold text-amber-300 tabular-nums whitespace-nowrap">
            <Coins className="w-4 h-4 text-amber-400" />
            <span>{save.coins}</span>
          </div>
          <div className="flex items-center gap-1.5 bg-slate-900/90 border border-white/15 rounded-xl px-3 py-2 text-sm font-bold text-sky-300 tabular-nums whitespace-nowrap">
            <Gem className="w-4 h-4 text-sky-400" />
            <span>{save.tokens}</span>
          </div>
          <button
            onClick={click(onOpenSettings)}
            aria-label="Settings"
            className="bonk-btn bg-slate-900/90 hover:bg-slate-800 border border-white/15 rounded-xl p-2.5 text-white cursor-pointer"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Layout: Left Title + Primary Actions; Center/Right stays clear for 3D character showcase */}
      <div className="flex items-end justify-between gap-6 w-full">
        <div className="pointer-events-auto flex flex-col gap-3 max-w-sm">
          <div>
            <h1 className="font-display font-bold text-5xl sm:text-6xl md:text-7xl leading-none tracking-tight text-amber-400 bonk-title-shadow">
              BONK<br />BLAST!
            </h1>
            <p className="mt-2 text-xs sm:text-sm font-extrabold tracking-[0.14em] text-white/95 drop-shadow">
              THROW. FIGHT. EXPLODE. REPEAT!
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 mt-1">
            <button
              onClick={click(onOpenPlay)}
              className="bonk-btn flex items-center justify-center gap-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-xl px-7 py-3 rounded-2xl border-2 border-slate-950/60 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>Play</span>
            </button>

            <button
              onClick={click(onOpenLocal)}
              className="bonk-btn flex items-center justify-center gap-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-lg px-5 py-3 rounded-2xl border-2 border-slate-950/60 cursor-pointer whitespace-nowrap"
            >
              <Radio className="w-5 h-5" />
              <span>Local Play</span>
            </button>
          </div>
        </div>

        {/* Bottom-right compact secondary actions */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2.5">
          <button
            onClick={click(onOpenCharacters)}
            className="bonk-btn flex items-center gap-2 bg-slate-900/90 hover:bg-slate-800 text-white font-bold text-sm px-4 py-2.5 rounded-xl border border-white/15 cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-emerald-400" />
            <span>Characters</span>
          </button>

          <button
            onClick={click(onOpenShop)}
            className="bonk-btn flex items-center gap-2 bg-slate-900/90 hover:bg-slate-800 text-white font-bold text-sm px-4 py-2.5 rounded-xl border border-white/15 cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4 text-amber-400" />
            <span>Shop</span>
          </button>
        </div>
      </div>
    </div>
  );
}
