import { Settings, X } from 'lucide-react';
import { AudioManager } from '../game/AudioManager';
import type { FrameRateCap, GameSettings, GraphicsPreset } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const update = (patch: Partial<GameSettings>) => {
    onChange({ ...settings, ...patch });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="animate-bonk-pop w-full max-w-2xl max-h-[90vh] flex flex-col bg-slate-900 border-2 border-white/15 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-amber-400" />
            <h2 className="font-display font-bold text-xl text-white">Settings</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bonk-scroll p-5 space-y-4">
          {/* Graphics & FPS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-bold text-slate-300 mb-1.5">Graphics Preset</div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['low', 'medium', 'high', 'ultra'] as GraphicsPreset[]).map((p) => (
                  <button
                    key={p}
                    onClick={() => { AudioManager.playUiClick(); update({ graphics: p }); }}
                    className={`py-2 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                      settings.graphics === p ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold text-slate-300 mb-1.5">Frame Rate Target</div>
              <div className="grid grid-cols-2 gap-1.5">
                {([30, 60] as FrameRateCap[]).map((fps) => (
                  <button
                    key={fps}
                    onClick={() => { AudioManager.playUiClick(); update({ fpsCap: fps }); }}
                    className={`py-2 rounded-lg text-xs font-bold tabular-nums cursor-pointer ${
                      settings.fpsCap === fps ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {fps} FPS
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-bold text-slate-300">
              Music Volume ({Math.round(settings.musicVolume * 100)}%)
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => update({ musicVolume: Number(e.target.value) })}
                className="w-full mt-1.5 accent-amber-400"
              />
            </label>
            <label className="block text-xs font-bold text-slate-300">
              SFX Volume ({Math.round(settings.sfxVolume * 100)}%)
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => update({ sfxVolume: Number(e.target.value) })}
                className="w-full mt-1.5 accent-amber-400"
              />
            </label>
            <label className="block text-xs font-bold text-slate-300">
              Camera Sensitivity ({settings.cameraSensitivity.toFixed(1)}x)
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={settings.cameraSensitivity}
                onChange={(e) => update({ cameraSensitivity: Number(e.target.value) })}
                className="w-full mt-1.5 accent-sky-400"
              />
            </label>
            <label className="block text-xs font-bold text-slate-300">
              Control Sensitivity ({settings.controlSensitivity.toFixed(1)}x)
              <input
                type="range"
                min={0.6}
                max={1.6}
                step={0.1}
                value={settings.controlSensitivity}
                onChange={(e) => update({ controlSensitivity: Number(e.target.value) })}
                className="w-full mt-1.5 accent-sky-400"
              />
            </label>
          </div>

          {/* Mobile Button Customization */}
          <div className="bg-slate-800/60 border border-white/10 rounded-xl p-3.5 space-y-3">
            <div className="text-xs font-bold text-white">Touch Button Customization</div>
            <div className="grid grid-cols-2 gap-4">
              <label className="block text-xs text-slate-300">
                Button Size ({Math.round(settings.controls.scale * 100)}%)
                <input
                  type="range"
                  min={0.8}
                  max={1.25}
                  step={0.05}
                  value={settings.controls.scale}
                  onChange={(e) => update({ controls: { ...settings.controls, scale: Number(e.target.value) } })}
                  className="w-full mt-1 accent-emerald-400"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Button Opacity ({Math.round(settings.controls.opacity * 100)}%)
                <input
                  type="range"
                  min={0.45}
                  max={1}
                  step={0.05}
                  value={settings.controls.opacity}
                  onChange={(e) => update({ controls: { ...settings.controls, opacity: Number(e.target.value) } })}
                  className="w-full mt-1 accent-emerald-400"
                />
              </label>
            </div>
          </div>

          {/* Vibration & Language */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <label className="flex items-center gap-2.5 text-sm font-bold text-white cursor-pointer">
              <input
                type="checkbox"
                checked={settings.vibration}
                onChange={(e) => update({ vibration: e.target.checked })}
                className="w-4 h-4 accent-amber-400"
              />
              <span>Haptic Vibration</span>
            </label>

            <label className="flex items-center gap-2 text-xs font-bold text-slate-300">
              <span>Language</span>
              <select
                value={settings.language}
                onChange={(e) => update({ language: e.target.value })}
                className="bg-slate-800 border border-white/15 rounded-lg px-2.5 py-1.5 text-sm text-white"
              >
                <option value="en">English</option>
                <option value="hi">Hindi (architecture ready)</option>
                <option value="es">Spanish (architecture ready)</option>
                <option value="pt">Portuguese (architecture ready)</option>
              </select>
            </label>
          </div>
        </div>

        <div className="flex justify-end px-5 py-3 border-t border-white/10 bg-slate-950/60">
          <button
            onClick={onClose}
            className="bonk-btn px-6 py-2 rounded-xl bg-amber-400 text-slate-950 font-display font-bold text-base cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
