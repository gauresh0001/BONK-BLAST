import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Coins,
  Crown,
  Gem,
  Home,
  Minus,
  Play,
  RotateCcw,
  Trophy,
  Users,
} from 'lucide-react';
import { AudioManager } from '../game/AudioManager';
import { ARENA_MAP, MODE_MAP } from '../game/catalog';
import type { MatchResultPayload } from '../game/types';

interface MatchResultsModalProps {
  result: MatchResultPayload;
  isChampionScreen: boolean;
  onNextRound: () => void;
  onRematch: () => void;
  onReturnLobby: () => void;
  onMainMenu: () => void;
}

export function MatchResultsModal({
  result,
  isChampionScreen,
  onNextRound,
  onRematch,
  onReturnLobby,
  onMainMenu,
}: MatchResultsModalProps) {
  const isFinal = isChampionScreen || result.isPlaylistFinal;
  const isLan = result.config.source === 'lan';
  const isLanHost = isLan && result.config.isHost;
  const canAutoAdvance = !isFinal && result.autoAdvanceSec > 0 && (!isLan || isLanHost);

  const [secondsLeft, setSecondsLeft] = useState(result.autoAdvanceSec || 4);
  const [progress, setProgress] = useState(0);
  const advancedRef = useRef(false);
  const nextRoundRef = useRef(onNextRound);
  nextRoundRef.current = onNextRound;

  useEffect(() => {
    advancedRef.current = false;
    if (isFinal) return;
    const totalMs = Math.max(1000, (result.autoAdvanceSec || 4) * 1000);
    const startTs = performance.now();

    const timer = window.setInterval(() => {
      const elapsed = performance.now() - startTs;
      const pct = Math.min(1, elapsed / totalMs);
      setProgress(pct);
      setSecondsLeft(Math.max(0, Math.ceil((totalMs - elapsed) / 1000)));
      if (elapsed >= totalMs) {
        window.clearInterval(timer);
        if (canAutoAdvance && !advancedRef.current) {
          advancedRef.current = true;
          nextRoundRef.current();
        }
      }
    }, 60);

    return () => window.clearInterval(timer);
  }, [result.roundNumber, result.autoAdvanceSec, isFinal, canAutoAdvance]);

  const modeDef = MODE_MAP[result.config.modeId];
  const nextMode = result.nextModeId ? MODE_MAP[result.nextModeId] : null;
  const nextArena = result.nextArenaId ? ARENA_MAP[result.nextArenaId] : null;
  const leaderPts = Math.max(1, result.overallStandings[0]?.playlistTotalPoints || 1);

  // ---- FINAL CHAMPION VIEW (Framed over live 3D champion podium) ----
  if (isFinal) {
    const champ = result.champion || result.overallStandings[0] || result.rows[0];
    return (
      <div className="fixed inset-0 z-40 pointer-events-none flex flex-col lg:flex-row items-stretch justify-between p-4 sm:p-6 gap-4">
        {/* Left/Center open area frames the dancing 3D champion on golden podium */}
        <div className="flex flex-col justify-between lg:w-[44%] pointer-events-none">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-400 text-slate-950 font-display font-bold text-xs uppercase tracking-wider shadow-lg">
              <Trophy className="w-3.5 h-3.5" />
              <span>{result.totalRounds}-Round Champion</span>
            </div>
            <h1 className="font-display font-bold text-4xl sm:text-6xl text-white bonk-title-shadow leading-none">
              {champ?.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span className="text-lg font-display font-bold text-amber-300 drop-shadow tabular-nums">
                {champ?.playlistTotalPoints} Total Pts
              </span>
              <span className="text-sm font-bold text-white/90 drop-shadow tabular-nums">
                {champ?.roundWins} Round {champ?.roundWins === 1 ? 'Win' : 'Wins'} · {champ?.totalKos} KOs
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 bg-slate-900/90 border border-amber-400/40 rounded-xl px-4 py-2.5 w-fit text-sm font-bold tabular-nums pointer-events-auto">
            <span className="text-slate-300 text-xs">Your Rewards:</span>
            <span className="flex items-center gap-1 text-amber-300">
              <Coins className="w-4 h-4 text-amber-400" />+{result.coinsEarned}
            </span>
            {result.tokensEarned > 0 && (
              <span className="flex items-center gap-1 text-sky-300">
                <Gem className="w-4 h-4 text-sky-400" />+{result.tokensEarned}
              </span>
            )}
          </div>
        </div>

        {/* Right: Final Standings Panel */}
        <div className="animate-bonk-pop pointer-events-auto lg:w-[52%] max-w-2xl bg-slate-900/95 border-2 border-amber-400/50 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-full">
          <div className="px-5 py-3.5 border-b border-white/10 bg-slate-950/70 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-400" />
              <h2 className="font-display font-bold text-xl text-white">Final Leaderboard</h2>
            </div>
            <span className="text-xs font-bold text-slate-400 tabular-nums">
              {result.totalRounds} Rounds Played
            </span>
          </div>

          <div className="bonk-scroll flex-1 p-3.5 space-y-2">
            {result.overallStandings.map((row, idx) => (
              <div
                key={row.id}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${
                  idx === 0
                    ? 'bg-amber-400/20 border-amber-400/70'
                    : row.isLocal
                      ? 'bg-sky-500/15 border-sky-400/50'
                      : 'bg-slate-800/75 border-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`font-display font-bold text-lg w-7 text-center tabular-nums ${
                      idx === 0 ? 'text-amber-400' : idx === 1 ? 'text-slate-200' : idx === 2 ? 'text-orange-400' : 'text-slate-400'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <span className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/30" style={{ backgroundColor: row.color }} />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                      <span>{row.name}</span>
                      {idx === 0 && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      {row.isLocal && <span className="text-sky-300 text-[11px]">(You)</span>}
                    </div>
                    <div className="text-[11px] text-slate-300 tabular-nums">
                      {row.roundWins} {row.roundWins === 1 ? 'win' : 'wins'} · {row.totalKos} KOs · {row.totalRawScore} score
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="font-display font-bold text-lg text-amber-300 leading-tight">
                    {row.playlistTotalPoints} pts
                  </div>
                  <div className="text-[10px] text-emerald-400">+{row.playlistPointsAdded} final</div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-white/10 bg-slate-950/75">
            <button
              onClick={() => { AudioManager.playUiClick(); onMainMenu(); }}
              className="bonk-btn flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Menu</span>
            </button>

            <div className="flex items-center gap-2">
              {isLan && (
                <button
                  onClick={() => { AudioManager.playUiClick(); onReturnLobby(); }}
                  className="bonk-btn flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>Lobby</span>
                </button>
              )}
              {(!isLan || isLanHost) && (
                <button
                  onClick={() => { AudioManager.playUiClick(); onRematch(); }}
                  className="bonk-btn flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-base cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Rematch</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---- INTERMEDIATE ROUND RESULTS + OVERALL LEADERBOARD + AUTO-ADVANCE ----
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3 sm:p-5">
      <div className="animate-bonk-pop w-full max-w-4xl max-h-[92vh] flex flex-col bg-slate-900 border-2 border-amber-400/50 rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-950/75 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-amber-300 tracking-wide uppercase tabular-nums">
              ROUND {result.roundNumber}/{result.totalRounds} COMPLETE · {modeDef.name}
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-white flex items-center gap-2 leading-tight">
              <Crown className="w-6 h-6 text-amber-400" />
              <span>{result.winnerName} Takes Round {result.roundNumber}!</span>
            </h2>
          </div>

          <div className="flex items-center gap-3 bg-slate-900 border border-white/15 rounded-xl px-3.5 py-2 text-sm font-bold tabular-nums">
            <span className="flex items-center gap-1 text-amber-300">
              <Coins className="w-4 h-4 text-amber-400" />+{result.coinsEarned}
            </span>
            {result.tokensEarned > 0 && (
              <span className="flex items-center gap-1 text-sky-300">
                <Gem className="w-4 h-4 text-sky-400" />+{result.tokensEarned}
              </span>
            )}
          </div>
        </div>

        {/* Two-column landscape body: Round Results + Overall Leaderboard */}
        <div className="bonk-scroll flex-1 p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Left: This Round's Results */}
          <div className="bg-slate-800/50 border border-white/10 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between px-1 pb-1 border-b border-white/10">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Round {result.roundNumber} Results</span>
              <span className="text-[11px] font-bold text-slate-400">Placement + Bonus</span>
            </div>
            {result.rows.map((row) => (
              <div
                key={row.id}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
                  row.isLocal
                    ? 'bg-amber-400/15 border-amber-400/60'
                    : 'bg-slate-900/75 border-white/10'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`font-display font-bold text-base w-6 text-center tabular-nums ${row.placement === 1 ? 'text-amber-400' : 'text-slate-400'}`}>
                    {row.placement}
                  </span>
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: row.color }} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {row.name}
                      {row.isLocal && <span className="ml-1 text-amber-300">(You)</span>}
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      {row.kos} KO · {row.coins} Coins{row.goals > 0 ? ` · ${row.goals} Goals` : ''}
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="text-xs font-bold text-emerald-400">+{row.playlistPointsAdded} pts</div>
                  <div className="text-[10px] text-slate-400">
                    {row.placementPoints}
                    {row.bonusPoints > 0 ? ` + ${row.bonusPoints} bonus` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Right: Overall Tournament Leaderboard */}
          <div className="bg-slate-800/50 border border-amber-400/25 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between px-1 pb-1 border-b border-white/10">
              <span className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" />
                Overall Standings
              </span>
              <span className="text-[11px] font-bold text-slate-400">Total Pts</span>
            </div>
            {result.overallStandings.map((row, idx) => {
              const delta = row.previousOverallRank - row.overallRank;
              const barPct = Math.max(8, Math.round((row.playlistTotalPoints / leaderPts) * 100));
              return (
                <div
                  key={row.id}
                  className={`px-3 py-2 rounded-xl border transition-all ${
                    idx === 0
                      ? 'bg-amber-400/15 border-amber-400/60'
                      : row.isLocal
                        ? 'bg-sky-500/15 border-sky-400/50'
                        : 'bg-slate-900/75 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`font-display font-bold text-base w-6 text-center tabular-nums ${idx === 0 ? 'text-amber-400' : 'text-slate-300'}`}>
                        #{idx + 1}
                      </span>
                      <span className="w-4 flex items-center justify-center shrink-0">
                        {delta > 0 ? (
                          <ArrowUp className="w-3.5 h-3.5 text-emerald-400" />
                        ) : delta < 0 ? (
                          <ArrowDown className="w-3.5 h-3.5 text-red-400" />
                        ) : (
                          <Minus className="w-3 h-3 text-slate-500" />
                        )}
                      </span>
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: row.color }} />
                      <span className="text-xs font-bold text-white truncate">{row.name}</span>
                      {row.roundWins > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-300 tabular-nums shrink-0">
                          <Crown className="w-3 h-3" />
                          {row.roundWins}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-display font-bold text-amber-300 tabular-nums shrink-0">
                      {row.playlistTotalPoints} pts
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-slate-950/80 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: idx === 0 ? '#fbbf24' : row.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer: Auto-Advance Countdown Progress Bar */}
        <div className="border-t border-white/10 bg-slate-950/80">
          <div className="h-1.5 w-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-75"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-amber-400 text-slate-950 font-display font-bold text-lg flex items-center justify-center tabular-nums shrink-0">
                {secondsLeft}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">
                  {isLan && !isLanHost
                    ? `Host starting Round ${result.roundNumber + 1}...`
                    : `Next Round starting in ${secondsLeft}s`}
                </div>
                {nextMode && nextArena && (
                  <div className="text-[11px] text-amber-300 truncate">
                    NEXT: {nextMode.name} · {nextArena.name}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => { AudioManager.playUiClick(); onMainMenu(); }}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
              >
                Leave
              </button>
              {(!isLan || isLanHost) && (
                <button
                  onClick={() => {
                    if (!advancedRef.current) {
                      advancedRef.current = true;
                      AudioManager.playUiClick();
                      onNextRound();
                    }
                  }}
                  className="bonk-btn flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-slate-950" />
                  <span>Start Round {result.roundNumber + 1}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
