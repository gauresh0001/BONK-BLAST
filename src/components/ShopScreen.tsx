import { useState } from 'react';
import { ArrowLeft, Check, Coins, Gem, ShoppingBag, Trophy } from 'lucide-react';
import { AudioManager } from '../game/AudioManager';
import { ACHIEVEMENTS, CHARACTERS, COSMETICS } from '../game/catalog';
import type { CharacterId, CosmeticItem, SaveData } from '../game/types';

interface ShopScreenProps {
  save: SaveData;
  onBuyCharacter: (id: CharacterId) => void;
  onBuyCosmetic: (item: CosmeticItem) => void;
  onClaimDaily: (id: string) => void;
  onClaimAchievement: (id: string) => void;
  onBack: () => void;
}

export function ShopScreen({
  save,
  onBuyCharacter,
  onBuyCosmetic,
  onClaimDaily,
  onClaimAchievement,
  onBack,
}: ShopScreenProps) {
  const [tab, setTab] = useState<'shop' | 'daily' | 'achievements'>('shop');

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/92 flex flex-col">
      <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <button
            onClick={() => { AudioManager.playUiClick(); onBack(); }}
            className="bonk-btn flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm px-3.5 py-2 rounded-xl cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <h2 className="font-display font-bold text-2xl text-white flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-amber-400" />
            <span>Cosmetic Shop</span>
          </h2>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2 text-sm font-bold tabular-nums">
          <Coins className="w-4 h-4 text-amber-400" />
          <span className="text-amber-300">{save.coins}</span>
          <Gem className="w-4 h-4 text-sky-400 ml-2" />
          <span className="text-sky-300">{save.tokens}</span>
        </div>
      </div>

      <div className="px-4 sm:px-6 pt-3 flex items-center gap-2">
        {([
          ['shop', 'Skins & Gear'],
          ['daily', 'Daily Challenges'],
          ['achievements', 'Achievements'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => { AudioManager.playUiClick(); setTab(id); }}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer ${
              tab === id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto text-xs text-slate-400 hidden sm:inline">
          100% cosmetic items — zero pay-to-win stats
        </span>
      </div>

      <div className="bonk-scroll flex-1 p-4 sm:p-6">
        {tab === 'shop' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-300 mb-2.5">Fighters</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {CHARACTERS.map((ch) => {
                  const owned = save.unlockedCharacters.includes(ch.id);
                  const canAfford = save.coins >= ch.costCoins && save.tokens >= ch.costTokens;
                  return (
                    <div key={ch.id} className="bg-slate-900 border border-white/10 rounded-xl p-3 flex flex-col justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg border border-white/20 shrink-0" style={{ backgroundColor: ch.defaultColor }} />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{ch.name}</div>
                          <div className="text-[11px] text-slate-400 truncate">{ch.roleTitle}</div>
                        </div>
                      </div>
                      <button
                        disabled={owned || !canAfford}
                        onClick={() => { AudioManager.playCoin(); onBuyCharacter(ch.id); }}
                        className={`w-full py-1.5 rounded-lg text-xs font-bold tabular-nums cursor-pointer ${
                          owned
                            ? 'bg-emerald-500/15 text-emerald-400 cursor-default'
                            : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {owned ? 'Owned' : `${ch.costCoins}c${ch.costTokens > 0 ? ` + ${ch.costTokens}t` : ''}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-300 mb-2.5">Hats, Skins, Accessories & Emotes</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {COSMETICS.filter((c) => c.costCoins > 0 || c.costTokens > 0).map((item) => {
                  const owned = save.unlockedCosmetics.includes(item.id);
                  const canAfford = save.coins >= item.costCoins && save.tokens >= item.costTokens;
                  return (
                    <div key={item.id} className="bg-slate-900 border border-white/10 rounded-xl p-3 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-400 uppercase">{item.category}</span>
                          {item.color && <span className="w-4 h-4 rounded-full border border-white/25" style={{ backgroundColor: item.color }} />}
                        </div>
                        <div className="text-sm font-bold text-white mt-1 truncate">{item.name}</div>
                      </div>
                      <button
                        disabled={owned || !canAfford}
                        onClick={() => { AudioManager.playCoin(); onBuyCosmetic(item); }}
                        className={`w-full py-1.5 rounded-lg text-xs font-bold tabular-nums cursor-pointer ${
                          owned
                            ? 'bg-emerald-500/15 text-emerald-400 cursor-default'
                            : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {owned ? 'Owned' : `${item.costCoins}c${item.costTokens > 0 ? ` + ${item.costTokens}t` : ''}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'daily' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-4xl">
            {save.dailyChallenges.map((dc) => {
              const done = dc.progress >= dc.target;
              return (
                <div key={dc.id} className="bg-slate-900 border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white">{dc.title}</div>
                    <div className="mt-2 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, (dc.progress / dc.target) * 100)}%` }} />
                    </div>
                    <div className="text-xs text-slate-400 mt-1 tabular-nums">
                      {Math.min(dc.progress, dc.target)} / {dc.target} · Reward: {dc.rewardCoins} coins
                    </div>
                  </div>
                  <button
                    disabled={!done || dc.claimed}
                    onClick={() => { AudioManager.playCoin(); onClaimDaily(dc.id); }}
                    className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      dc.claimed
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : done
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {dc.claimed ? 'Claimed' : done ? 'Claim Reward' : 'In Progress'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'achievements' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ACHIEVEMENTS.map((ach) => {
              const val = save.stats[ach.statKey];
              const done = val >= ach.target;
              const claimed = save.claimedAchievements.includes(ach.id);
              return (
                <div key={ach.id} className="bg-slate-900 border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Trophy className={`w-4 h-4 ${done ? 'text-amber-400' : 'text-slate-500'}`} />
                      <div className="text-sm font-bold text-white">{ach.title}</div>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{ach.desc}</p>
                    <div className="mt-2 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-sky-400" style={{ width: `${Math.min(100, (val / ach.target) * 100)}%` }} />
                    </div>
                    <div className="text-[11px] text-slate-300 mt-1 tabular-nums">
                      {Math.min(val, ach.target)} / {ach.target} · {ach.rewardCoins}c + {ach.rewardTokens}t
                    </div>
                  </div>
                  <button
                    disabled={!done || claimed}
                    onClick={() => { AudioManager.playCoin(); onClaimAchievement(ach.id); }}
                    className={`w-full py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                      claimed
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : done
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {claimed ? <><Check className="w-3.5 h-3.5" /> Claimed</> : done ? 'Claim Reward' : 'Locked'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
