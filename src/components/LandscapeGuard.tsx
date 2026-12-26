import { RotateCw } from 'lucide-react';
import { useEffect, useState } from 'react';

export function LandscapeGuard() {
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);

  useEffect(() => {
    const check = () => {
      const mobileNarrow = window.innerWidth < 600 && window.innerHeight > window.innerWidth;
      setIsPortraitMobile(mobileNarrow);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!isPortraitMobile) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
      <RotateCw className="w-12 h-12 text-amber-400 mb-4" />
      <h2 className="font-display font-bold text-2xl text-white">Rotate to Landscape</h2>
      <p className="text-sm text-slate-300 mt-2 max-w-xs">
        BONK BLAST! is built for permanent landscape play. Turn your phone sideways to continue.
      </p>
    </div>
  );
}
