import { useState } from 'react';
import { Check, Pencil, Trophy, User, X } from 'lucide-react';
import { AudioManager } from '../game/AudioManager';
import { ACHIEVEMENTS, validatePlayerName } from '../game/catalog';
import type { SaveData } from '../game/types';

interface ProfileModalProps {
  save: SaveData;
  onRename: (name: string) => void;
  onClose: () => void;
}

export function ProfileModal({ save, onRename, onClose }: ProfileModalProps) {
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(save.playerName);
  const [error, setError] = useState('');
  const [savedFlag, setSavedFlag] = useState(false);

  const startEdit = () => {
    AudioManager.playUiClick();
    setNameDraft(save.playerName);
    setError('');
    setSavedFlag(false);
    setEditing(true);
  };

  const commitName = () => {
    const check = validatePlayerName(nameDraft);
    if (!check.valid) {
      setError(check.error || 'Name must be 3 to 8 characters.');
      return;
    }
    AudioManager.playUiClick();
    onRename(check.cleaned);
    setEditing(false);
    setError('');
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="animate-bonk-pop w-full max-w-lg bg-slate-900 border-2 border-white/15 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-amber-400" />
            <h2 className="font-display font-bold text-xl text-white">Player Profile</h2>
          </div>
          <button onClick={onClose} aria-label="Close profile" className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-slate-800/75 border border-white/10 rounded-xl p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-slate-400">Display Name (3–8 characters)</div>
                {editing ? (
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      autoFocus
                      type="text"
                      value={nameDraft}
                      maxLength={8}
                      onChange={(e) => {
                        setNameDraft(e.target.value);
                        if (error) setError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitName();
                        if (e.key === 'Escape') {
                          setEditing(false);
                          setError('');
                        }
                      }}
                      placeholder="3-8 chars"
                      className="flex-1 bg-slate-950 border border-amber-400/70 rounded-xl px-3.5 py-2 text-sm font-bold text-white outline-none"
                    />
                    <button
                      onClick={commitName}
                      className="bonk-btn flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>Save</span>
                    </button>
                    <button
                      onClick={() => {
                        setEditing(false);
                        setError('');
                      }}
                      aria-label="Cancel rename"
                      className="p-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-2.5">
                    <span className="font-display font-bold text-2xl text-white truncate">{save.playerName}</span>
                    <button
                      onClick={startEdit}
                      aria-label="Rename player"
                      title="Rename player (3–8 characters)"
                      className="bonk-btn p-1.5 rounded-lg bg-slate-700 hover:bg-amber-400 hover:text-slate-950 text-amber-300 border border-white/10 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {savedFlag && (
                      <span className="text-xs font-bold text-emerald-400">Saved!</span>
                    )}
                  </div>
                )}
              </div>
              {editing && (
                <div className="text-[11px] font-bold text-slate-400 tabular-nums self-end pb-2">
                  {nameDraft.trim().length}/8
                </div>
              )}
            </div>
            {error && (
              <div className="mt-2 text-xs font-bold text-red-400">{error}</div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5 tabular-nums">
            {[
              ['Matches', save.stats.matchesPlayed],
              ['Wins', save.stats.wins],
              ['Knockouts', save.stats.kos],
              ['Bombs Thrown', save.stats.bombsThrown],
              ['Coins Grabbed', save.stats.coinsCollected],
              ['Hockey Goals', save.stats.goalsScored],
            ].map(([label, val]) => (
              <div key={String(label)} className="bg-slate-800/80 border border-white/10 rounded-xl p-2.5 text-center">
                <div className="text-xl font-display font-bold text-amber-300">{val}</div>
                <div className="text-[11px] text-slate-400">{label}</div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-300 bg-slate-800/60 border border-white/10 rounded-xl px-3.5 py-2.5">
            <span className="flex items-center gap-1.5 font-bold">
              <Trophy className="w-4 h-4 text-amber-400" />
              Achievements Unlocked
            </span>
            <span className="font-bold text-white tabular-nums">
              {save.claimedAchievements.length} / {ACHIEVEMENTS.length}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
