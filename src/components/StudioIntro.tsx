import { useEffect } from 'react';

interface StudioIntroProps {
  onDone: () => void;
}

export function StudioIntro({ onDone }: StudioIntroProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 2900);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  return (
    <div
      onClick={onDone}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onDone();
      }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black cursor-pointer"
      aria-label="Skip studio intro"
    >
      <div className="animate-studio-intro text-center px-6">
        <h1 className="text-white font-display font-bold tracking-[0.22em] text-3xl sm:text-5xl md:text-6xl uppercase">
          GAURESH GAMES
        </h1>
      </div>
      <span className="absolute bottom-6 text-xs text-white/35 tracking-wide">
        Tap to skip
      </span>
    </div>
  );
}
