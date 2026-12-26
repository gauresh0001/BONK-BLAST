import { useRef, useState } from 'react';
import { ArrowLeft, Check, Coins, Gem, Lock } from 'lucide-react';
import { AudioManager } from '../game/AudioManager';
import { CHARACTERS, COSMETICS, GADGETS } from '../game/catalog';
import type { CharacterId, CosmeticItem, PlayerLoadout, SaveData } from '../game/types';

interface CharacterScreenProps {
  save: SaveData;
  onRotate: (dx: number) => void;
  onUpdateLoadout: (patch: Partial<PlayerLoadout>) => void;
  onBuyCharacter: (id: CharacterId) => void;
  onBuyCosmetic: (item: CosmeticItem) => void;
  onBack: () => void;
}

type CatTab = 'characters' | 'skin' | 'hat' | 'face' | 'costume' | 'pose' | 'emote' | 'gadget';

export function CharacterScreen({
  save,
  onRotate,
  onUpdateLoadout,
  onBuyCharacter,
  onBuyCosmetic,
  onBack,
}: CharacterScreenProps) {
  const [cat, setCat] = useState<CatTab>('characters');
  const dragging = useRef(false);
  const lastX = useRef(0);

  const selectedChar = CHARACTERS.find((c) => c.id === save.loadout.characterId) || CHARACTERS[0];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex">
      {/* Left: Transparent drag area to spin the 3D character turntable */}
      <div
        className="flex-1 pointer-events-auto cursor-grab active:cursor-grabbing flex flex-col justify-between p-4 sm:p-5"
        onPointerDown={(e) => {
          dragging.current = true;
          lastX.current = e.clientX;
        }}
        onPointerMove={(e) => {
          if (!dragging.current) return;
          const dx = e.clientX - lastX.current;
          lastX.current = e.clientX;
          onRotate(dx);
        }}
        onPointerUp={() => { dragging.current = false; }}
        onPointerCancel={() => { dragging.current = false; }}
      >
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => { AudioManager.playUiClick(); onBack(); }}
            onPointerDown={(e) => e.stopPropagation()}
            className="bonk-btn flex items-center gap-1.5 bg-slate-900/90 hover:bg-slate-800 border border-white/15 text-white font-bold text-sm px-4 py-2 rounded-xl cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2 bg-slate-900/85 border border-white/15 rounded-xl px-3 py-1.5 text-xs font-bold tabular-nums">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="text-amber-300">{save.coins}</span>
            <Gem className="w-4 h-4 text-sky-400 ml-1" />
            <span className="text-sky-300">{save.tokens}</span>
          </div>
        </div>

        <div className="mb-2">
          <div className="font-display font-bold text-3xl sm:text-4xl text-white bonk-title-shadow">
            {selectedChar.name}
          </div>
          <div className="text-xs font-bold text-amber-300">
            {selectedChar.roleTitle} · Identical competitive stats · Drag to rotate
          </div>
        </div>
      </div>

      {/* Right: Customization Drawer */}
      <div className="pointer-events-auto w-[310px] sm:w-[370px] h-full bg-slate-900/95 border-l-2 border-white/15 flex flex-col">
        <div className="p-3 border-b border-white/10 flex flex-wrap gap-1.5">
          {([
            ['characters', 'Fighters'],
            ['skin', 'Skins'],
            ['hat', 'Hats'],
            ['face', 'Face'],
            ['costume', 'Gear'],
            ['pose', 'Poses'],
            ['emote', 'Emotes'],
            ['gadget', 'Gadget'],
          ] as Array<[CatTab, string]>).map(([id, label]) => (
            <button
              key={id}
              onClick={() => { AudioManager.playUiClick(); setCat(id); }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                cat === id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="bonk-scroll flex-1 p-3 grid grid-cols-2 gap-2 content-start">
          {cat === 'characters' && CHARACTERS.map((ch) => {
            const owned = save.unlockedCharacters.includes(ch.id);
            const equipped = save.loadout.characterId === ch.id;
            const canAfford = save.coins >= ch.costCoins && save.tokens >= ch.costTokens;
            return (
              <button
                key={ch.id}
                onClick={() => {
                  AudioManager.playUiClick();
                  if (owned) onUpdateLoadout({ characterId: ch.id, skinColor: ch.defaultColor });
                  else if (canAfford) onBuyCharacter(ch.id);
                }}
                className={`text-left p-2.5 rounded-xl border cursor-pointer transition-colors ${
                  equipped
                    ? 'bg-amber-400/20 border-amber-400'
                    : 'bg-slate-800/80 border-white/10 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="w-5 h-5 rounded-md border border-white/25" style={{ backgroundColor: ch.defaultColor }} />
                  {equipped ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : !owned ? (
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  ) : null}
                </div>
                <div className="text-sm font-bold text-white mt-1.5 truncate">{ch.name}</div>
                <div className="text-[11px] mt-0.5 tabular-nums">
                  {equipped ? (
                    <span className="text-emerald-400 font-bold">Equipped</span>
                  ) : owned ? (
                    <span className="text-sky-300">Owned · Tap to equip</span>
                  ) : (
                    <span className={canAfford ? 'text-amber-300 font-bold' : 'text-red-400'}>
                      {ch.costCoins}c{ch.costTokens > 0 ? ` + ${ch.costTokens}t` : ''}
                    </span>
                  )}
                </div>
              </button>
            );
          })}

          {cat === 'gadget' && GADGETS.map((g) => {
            const equipped = save.loadout.gadgetId === g.type;
            return (
              <button
                key={g.type}
                onClick={() => {
                  AudioManager.playUiClick();
                  onUpdateLoadout({ gadgetId: g.type });
                }}
                className={`text-left p-2.5 rounded-xl border cursor-pointer ${
                  equipped ? 'bg-sky-500/20 border-sky-400' : 'bg-slate-800/80 border-white/10 hover:bg-slate-800'
                }`}
              >
                <div className="text-sm font-bold text-white truncate">{g.name}</div>
                <div className="text-[11px] text-slate-300 mt-0.5">{g.summary}</div>
                <div className="text-[11px] text-sky-300 mt-1 tabular-nums">{g.cooldownSec}s cooldown</div>
              </button>
            );
          })}

          {cat !== 'characters' && cat !== 'gadget' && COSMETICS.filter((i) => i.category === cat).map((item) => {
            const owned = save.unlockedCosmetics.includes(item.id) || item.costCoins === 0 && item.costTokens === 0;
            const equipped =
              (cat === 'skin' && save.loadout.skinColor === item.color) ||
              (cat === 'hat' && save.loadout.hatId === item.id) ||
              (cat === 'face' && save.loadout.faceId === item.id) ||
              (cat === 'costume' && save.loadout.costumeId === item.id) ||
              (cat === 'pose' && save.loadout.poseId === item.id) ||
              (cat === 'emote' && save.loadout.emoteId === item.id);
            const canAfford = save.coins >= item.costCoins && save.tokens >= item.costTokens;

            const equip = () => {
              if (cat === 'skin' && item.color) onUpdateLoadout({ skinColor: item.color });
              if (cat === 'hat') onUpdateLoadout({ hatId: item.id });
              if (cat === 'face') onUpdateLoadout({ faceId: item.id });
              if (cat === 'costume') onUpdateLoadout({ costumeId: item.id });
              if (cat === 'pose') onUpdateLoadout({ poseId: item.id });
              if (cat === 'emote') onUpdateLoadout({ emoteId: item.id });
            };

            return (
              <button
                key={item.id}
                onClick={() => {
                  AudioManager.playUiClick();
                  if (owned) equip();
                  else if (canAfford) onBuyCosmetic(item);
                }}
                className={`text-left p-2.5 rounded-xl border cursor-pointer ${
                  equipped ? 'bg-amber-400/20 border-amber-400' : 'bg-slate-800/80 border-white/10 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  {item.color ? (
                    <span className="w-5 h-5 rounded-md border border-white/25" style={{ backgroundColor: item.color }} />
                  ) : (
                    <span className="text-[10px] font-bold text-slate-400 uppercase">{cat}</span>
                  )}
                  {equipped ? <Check className="w-4 h-4 text-emerald-400" /> : !owned ? <Lock className="w-3.5 h-3.5 text-slate-400" /> : null}
                </div>
                <div className="text-xs font-bold text-white mt-1.5 truncate">{item.name}</div>
                <div className="text-[11px] mt-0.5 tabular-nums">
                  {equipped ? (
                    <span className="text-emerald-400 font-bold">Equipped</span>
                  ) : owned ? (
                    <span className="text-sky-300">Owned</span>
                  ) : (
                    <span className={canAfford ? 'text-amber-300 font-bold' : 'text-red-400'}>
                      {item.costCoins}c{item.costTokens > 0 ? ` + ${item.costTokens}t` : ''}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
