/**
 * Procedural Web Audio synthesizer for BONK BLAST!
 * Zero external audio files — every sound is synthesized in real time.
 */
class AudioManagerClass {
  private ctx: AudioContext | null = null;
  private sfxVolume = 0.78;
  private musicVolume = 0.45;
  private vibrationEnabled = true;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = this.ctx.sampleRate * 0.8;
      const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  unlock() {
    this.ensureCtx();
  }

  setVolumes(music: number, sfx: number, vibration: boolean) {
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.vibrationEnabled = vibration;
  }

  vibrate(pattern: number | number[]) {
    if (!this.vibrationEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on desktop/restricted contexts
      }
    }
  }

  startMusic() {
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    const bassNotes = [130.81, 130.81, 164.81, 146.83, 196.0, 196.0, 174.61, 146.83];
    const leadNotes = [523.25, 0, 659.25, 587.33, 783.99, 0, 659.25, 523.25, 587.33, 659.25, 783.99, 0, 698.46, 659.25, 587.33, 0];

    this.musicTimer = window.setInterval(() => {
      if (this.musicVolume <= 0.01) return;
      const ctx = this.ensureCtx();
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const bFreq = bassNotes[this.musicStep % bassNotes.length];
      const lFreq = leadNotes[this.musicStep % leadNotes.length];

      // Bouncy bass
      const bass = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bass.type = 'triangle';
      bass.frequency.setValueAtTime(bFreq, t);
      bassGain.gain.setValueAtTime(0.08 * this.musicVolume, t);
      bassGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      bass.connect(bassGain).connect(ctx.destination);
      bass.start(t);
      bass.stop(t + 0.24);

      // Playful marimba lead
      if (lFreq > 0) {
        const lead = ctx.createOscillator();
        const leadGain = ctx.createGain();
        lead.type = 'sine';
        lead.frequency.setValueAtTime(lFreq, t);
        leadGain.gain.setValueAtTime(0.045 * this.musicVolume, t);
        leadGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        lead.connect(leadGain).connect(ctx.destination);
        lead.start(t);
        lead.stop(t + 0.18);
      }

      this.musicStep++;
    }, 240);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playUiClick() {
    this.tone(620, 920, 0.06, 'sine', 0.16);
  }

  playJump() {
    this.tone(220, 540, 0.14, 'triangle', 0.22);
  }

  playPunch() {
    this.noise(0.07, 900, 0.22);
    this.tone(180, 75, 0.09, 'sawtooth', 0.22);
    this.vibrate(20);
  }

  playKick() {
    this.noise(0.11, 600, 0.28);
    this.tone(230, 60, 0.14, 'square', 0.2);
    this.vibrate(35);
  }

  playBonk(pitch = 1.0) {
    this.tone(420 * pitch, 140 * pitch, 0.13, 'triangle', 0.34);
    this.noise(0.06, 1200, 0.18);
    this.vibrate(30);
  }

  playChickenSqueak() {
    this.tone(860, 1450, 0.11, 'sawtooth', 0.14);
    setTimeout(() => this.tone(1250, 640, 0.13, 'sawtooth', 0.12), 70);
  }

  playSpring() {
    const ctx = this.ensureCtx();
    if (!ctx || this.sfxVolume <= 0.01) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.15);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.28);
    g.gain.setValueAtTime(0.28 * this.sfxVolume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  playSlip() {
    this.tone(900, 260, 0.24, 'sine', 0.22);
  }

  playPickup() {
    this.tone(360, 740, 0.09, 'sine', 0.2);
  }

  playThrow() {
    this.tone(480, 180, 0.12, 'triangle', 0.18);
    this.noise(0.08, 1600, 0.1);
  }

  playFuseTick() {
    this.tone(1100, 880, 0.04, 'square', 0.08);
  }

  playExplosion(giant = false) {
    const dur = giant ? 0.65 : 0.42;
    this.noise(dur, giant ? 380 : 520, giant ? 0.48 : 0.38);
    this.tone(giant ? 95 : 130, 28, dur, 'sawtooth', giant ? 0.38 : 0.28);
    this.vibrate(giant ? [60, 30, 90] : 55);
  }

  playFreeze() {
    this.tone(1400, 2100, 0.18, 'sine', 0.2);
    setTimeout(() => this.tone(1800, 2600, 0.22, 'triangle', 0.18), 60);
  }

  playSwap() {
    this.tone(320, 980, 0.14, 'sine', 0.22);
    setTimeout(() => this.tone(980, 460, 0.16, 'sine', 0.2), 110);
  }

  playCoin() {
    this.tone(880, 1320, 0.08, 'sine', 0.22);
    setTimeout(() => this.tone(1320, 1760, 0.11, 'sine', 0.18), 55);
  }

  playKo() {
    this.tone(440, 130, 0.26, 'sawtooth', 0.25);
    this.vibrate(65);
  }

  playGoal() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, n * 1.01, 0.18, 'triangle', 0.26), i * 80);
    });
    this.vibrate([50, 40, 70]);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 659.25, 1046.5];
    const times = [0, 110, 220, 340, 460];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, n, i === 4 ? 0.45 : 0.14, 'triangle', 0.28), times[i]);
    });
  }

  playCountdown(go = false) {
    if (go) {
      this.tone(660, 1040, 0.26, 'triangle', 0.3);
    } else {
      this.tone(440, 440, 0.14, 'sine', 0.24);
    }
  }

  private tone(startFreq: number, endFreq: number, duration: number, type: OscillatorType, volume: number) {
    if (this.sfxVolume <= 0.01) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    gain.gain.setValueAtTime(volume * this.sfxVolume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private noise(duration: number, cutoffHz: number, volume: number) {
    if (this.sfxVolume <= 0.01) return;
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, t);
    filter.frequency.exponentialRampToValueAtTime(80, t + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume * this.sfxVolume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + duration + 0.02);
  }
}

export const AudioManager = new AudioManagerClass();
