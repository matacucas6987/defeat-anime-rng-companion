import {
  loadBgmEnabled,
  loadBgmVolume,
  loadSfxEnabled,
  saveBgmEnabled,
  saveBgmVolume,
  saveSfxEnabled,
} from '../storage/offlineStore';

interface BgmChordBar {
  bass: number; // Hz
  pad: number[]; // Hz
  arpA: number[]; // 8 eighth-note melody frequencies (0 = rest)
  arpB: number[]; // variation pass
}

// Key of D minor / F major — dreamy Anime Lo-Fi / Cosmic Synthwave progression:
// Bar 0: BbMaj7 | Bar 1: C6/9 | Bar 2: Am7 | Bar 3: Dm9
const BGM_PROGRESSION: BgmChordBar[] = [
  {
    bass: 116.54, // Bb2
    pad: [233.08, 293.66, 349.23, 440.0], // Bb3, D4, F4, A4
    arpA: [587.33, 0, 523.25, 440.0, 0, 587.33, 698.46, 0], // D5, C5, A4, D5, F5
    arpB: [698.46, 0, 659.25, 587.33, 523.25, 0, 440.0, 523.25],
  },
  {
    bass: 130.81, // C3
    pad: [261.63, 329.63, 392.0, 440.0], // C4, E4, G4, A4
    arpA: [659.25, 0, 587.33, 523.25, 0, 440.0, 523.25, 0], // E5, D5, C5, A4, C5
    arpB: [783.99, 0, 659.25, 587.33, 0, 523.25, 659.25, 587.33],
  },
  {
    bass: 110.0, // A2
    pad: [220.0, 261.63, 329.63, 392.0], // A3, C4, E4, G4
    arpA: [523.25, 0, 493.88, 440.0, 0, 523.25, 659.25, 0], // C5, B4, A4, C5, E5
    arpB: [659.25, 0, 587.33, 523.25, 440.0, 0, 523.25, 0],
  },
  {
    bass: 146.83, // D3 (warm resolution)
    pad: [220.0, 293.66, 329.63, 349.23], // A3, D4, E4, F4 (Dm9)
    arpA: [587.33, 0, 440.0, 523.25, 587.33, 0, 659.25, 523.25], // D5, A4, C5, D5, E5, C5
    arpB: [880.0, 0, 698.46, 659.25, 587.33, 0, 440.0, 0], // A5, F5, E5, D5, A4
  },
];

const BGM_BPM = 88;
const EIGHTH_SEC = 60 / BGM_BPM / 2; // ~0.3409s per eighth note

class AnimeSoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled: boolean = loadSfxEnabled();
  private lastHoverAt = 0;

  // Procedural Offline BGM state
  private bgmEnabled: boolean = loadBgmEnabled();
  private bgmVolume: number = loadBgmVolume();
  private bgmRunning = false;
  private bgmMasterGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmTimer: number | null = null;
  private bgmNextStepTime = 0;
  private bgmStepIndex = 0; // 0..63 (two 4-bar passes = 64 eighth notes)
  private bgmListeners = new Set<() => void>();
  private unlockBound = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.bindFirstGestureUnlock();
    }
  }

  private notifyBgmListeners(): void {
    for (const cb of this.bgmListeners) {
      try {
        cb();
      } catch {
        // ignore listener errors
      }
    }
  }

  subscribeBgm(listener: () => void): () => void {
    this.bgmListeners.add(listener);
    return () => {
      this.bgmListeners.delete(listener);
    };
  }

  /** Automatically start BGM with smooth fade-in on first user interaction if enabled */
  private bindFirstGestureUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;

    const onGesture = () => {
      if (this.bgmEnabled && !this.bgmRunning) {
        this.startBgmInternal(true);
      } else if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }
    };

    const opts: AddEventListenerOptions = { passive: true, capture: true };
    window.addEventListener('pointerdown', onGesture, opts);
    window.addEventListener('keydown', onGesture, opts);
  }

  private getOrCreateContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  // ==================== SFX CONTROLS ====================

  isEnabled(): boolean {
    return this.sfxEnabled;
  }

  setEnabled(next: boolean): void {
    this.sfxEnabled = next;
    saveSfxEnabled(next);
    if (next) this.playToggle(true);
  }

  toggle(): boolean {
    const next = !this.sfxEnabled;
    this.sfxEnabled = next;
    saveSfxEnabled(next);
    if (next) this.playToggle(true);
    return next;
  }

  private ensureSfxContext(): AudioContext | null {
    if (!this.sfxEnabled) return null;
    return this.getOrCreateContext();
  }

  // ==================== BGM CONTROLS ====================

  isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  isBgmActuallyPlaying(): boolean {
    return this.bgmEnabled && this.bgmRunning && this.ctx?.state === 'running';
  }

  getBgmVolume(): number {
    return this.bgmVolume;
  }

  setBgmEnabled(next: boolean): void {
    this.bgmEnabled = next;
    saveBgmEnabled(next);
    if (next) {
      this.startBgmInternal(true);
    } else {
      this.stopBgmInternal();
    }
    this.notifyBgmListeners();
  }

  toggleBgm(): boolean {
    const next = !this.bgmEnabled;
    this.setBgmEnabled(next);
    return next;
  }

  setBgmVolume(vol: number): void {
    const clamped = Math.min(1, Math.max(0, vol));
    this.bgmVolume = clamped;
    saveBgmVolume(clamped);
    if (this.bgmMasterGain && this.ctx && this.bgmRunning) {
      const target = this.volumeToGain(clamped);
      this.bgmMasterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
    }
    this.notifyBgmListeners();
  }

  private volumeToGain(v: number): number {
    // Perceptual curve capped smoothly so even 100% sounds warm & never clips
    return Math.pow(v, 1.45) * 0.42;
  }

  private startBgmInternal(fadeIn: boolean): void {
    const ctx = this.getOrCreateContext();
    if (!ctx) return;

    if (!this.bgmMasterGain || !this.bgmFilter) {
      this.bgmFilter = ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.setValueAtTime(2400, ctx.currentTime);
      this.bgmFilter.Q.setValueAtTime(0.7, ctx.currentTime);

      this.bgmMasterGain = ctx.createGain();
      this.bgmMasterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

      this.bgmFilter.connect(this.bgmMasterGain);
      this.bgmMasterGain.connect(ctx.destination);
    }

    const targetGain = Math.max(0.0001, this.volumeToGain(this.bgmVolume));
    const now = ctx.currentTime;
    this.bgmMasterGain.gain.cancelScheduledValues(now);
    if (fadeIn) {
      this.bgmMasterGain.gain.setValueAtTime(Math.max(0.0001, this.bgmMasterGain.gain.value), now);
      this.bgmMasterGain.gain.linearRampToValueAtTime(targetGain, now + 1.25);
    } else {
      this.bgmMasterGain.gain.setTargetAtTime(targetGain, now, 0.08);
    }

    if (this.bgmRunning) {
      this.notifyBgmListeners();
      return;
    }

    this.bgmRunning = true;
    this.bgmNextStepTime = ctx.currentTime + 0.06;

    const scheduler = () => {
      if (!this.bgmRunning || !this.ctx || !this.bgmFilter) return;
      if (this.ctx.state === 'suspended') return;
      const horizon = this.ctx.currentTime + 0.28;
      while (this.bgmNextStepTime < horizon) {
        this.scheduleBgmStep(this.ctx, this.bgmFilter, this.bgmStepIndex, this.bgmNextStepTime);
        this.bgmNextStepTime += EIGHTH_SEC;
        this.bgmStepIndex = (this.bgmStepIndex + 1) % 64;
      }
    };

    scheduler();
    this.bgmTimer = window.setInterval(scheduler, 110);
    // Notify shortly after resume resolves so UI equalizer turns live
    void ctx.resume().then(() => this.notifyBgmListeners()).catch(() => undefined);
    this.notifyBgmListeners();
  }

  private stopBgmInternal(): void {
    this.bgmRunning = false;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.bgmMasterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.bgmMasterGain.gain.cancelScheduledValues(now);
      this.bgmMasterGain.gain.setValueAtTime(Math.max(0.0001, this.bgmMasterGain.gain.value), now);
      this.bgmMasterGain.gain.linearRampToValueAtTime(0.0001, now + 0.35);
    }
    this.notifyBgmListeners();
  }

  private scheduleBgmStep(
    ctx: AudioContext,
    dest: AudioNode,
    step: number,
    time: number,
  ): void {
    const barInPass = Math.floor((step % 32) / 8); // 0..3
    const stepInBar = step % 8; // 0..7 eighth notes
    const secondPass = step >= 32;
    const chord = BGM_PROGRESSION[barInPass];
    const barDur = EIGHTH_SEC * 8;

    // 1. Lush Cosmic Pad on beat 1 of each bar (full bar sustain with soft crossfade)
    if (stepInBar === 0) {
      chord.pad.forEach((freq, idx) => {
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        const padGain = ctx.createGain();
        const padFilter = ctx.createBiquadFilter();

        oscA.type = 'triangle';
        oscB.type = 'sine';
        oscA.frequency.setValueAtTime(freq, time);
        oscB.frequency.setValueAtTime(freq * (idx % 2 === 0 ? 1.0035 : 0.9965), time);

        padFilter.type = 'lowpass';
        padFilter.frequency.setValueAtTime(980, time);
        padFilter.frequency.linearRampToValueAtTime(1450, time + barDur * 0.55);
        padFilter.frequency.linearRampToValueAtTime(860, time + barDur);

        const peak = 0.048;
        padGain.gain.setValueAtTime(0.0001, time);
        padGain.gain.linearRampToValueAtTime(peak, time + 0.45);
        padGain.gain.setValueAtTime(peak * 0.85, time + barDur - 0.4);
        padGain.gain.linearRampToValueAtTime(0.0001, time + barDur + 0.15);

        oscA.connect(padFilter);
        oscB.connect(padFilter);
        padFilter.connect(padGain);
        padGain.connect(dest);

        oscA.start(time);
        oscB.start(time);
        oscA.stop(time + barDur + 0.2);
        oscB.stop(time + barDur + 0.2);
      });
    }

    // 2. Warm Lo-Fi Sub Bass on steps 0 and 5 (syncopated synthwave groove)
    if (stepInBar === 0 || stepInBar === 5) {
      const bassDur = stepInBar === 0 ? EIGHTH_SEC * 4.4 : EIGHTH_SEC * 2.8;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(chord.bass, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.16, time + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + bassDur);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + bassDur + 0.05);
    }

    // 3. Crystalline Anime Bell / Electric Piano Melody + quiet ghost echo
    const melodyArr = secondPass ? chord.arpB : chord.arpA;
    const noteFreq = melodyArr[stepInBar];
    if (noteFreq > 0) {
      this.scheduleBellNote(ctx, dest, noteFreq, time, 0.078, 0.65);
      // Soft atmospheric echo delay (3/16th beat later)
      this.scheduleBellNote(ctx, dest, noteFreq, time + EIGHTH_SEC * 1.5, 0.026, 0.48);
    }

    // 4. Ultra-subtle Lo-Fi heartbeat kick (step 0 & 4) + airy shimmer tick (step 2 & 6)
    if (stepInBar === 0 || stepInBar === 4) {
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(stepInBar === 0 ? 96 : 84, time);
      kick.frequency.exponentialRampToValueAtTime(38, time + 0.14);

      kGain.gain.setValueAtTime(0.0001, time);
      kGain.gain.linearRampToValueAtTime(stepInBar === 0 ? 0.12 : 0.08, time + 0.01);
      kGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

      kick.connect(kGain);
      kGain.connect(dest);
      kick.start(time);
      kick.stop(time + 0.2);
    } else if (stepInBar === 2 || stepInBar === 6) {
      const tick = ctx.createOscillator();
      const tGain = ctx.createGain();
      tick.type = 'triangle';
      tick.frequency.setValueAtTime(3100, time);
      tick.frequency.exponentialRampToValueAtTime(1400, time + 0.028);

      tGain.gain.setValueAtTime(0.0001, time);
      tGain.gain.linearRampToValueAtTime(0.014, time + 0.004);
      tGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.032);

      tick.connect(tGain);
      tGain.connect(dest);
      tick.start(time);
      tick.stop(time + 0.038);
    }
  }

  private scheduleBellNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    peak: number,
    duration: number,
  ): void {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, time);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.18, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(dest);

    osc.start(time);
    overtone.start(time);
    osc.stop(time + duration + 0.04);
    overtone.stop(time + duration + 0.04);
  }

  // ==================== SFX SYNTHESIS ====================

  /** Subtle glassy crystalline hover sound */
  playHover(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastHoverAt < 55) return;
    this.lastHoverAt = nowMs;

    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, t);
    osc.frequency.exponentialRampToValueAtTime(1260, t + 0.036);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.028, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  /** Energetic anime UI button click */
  playClick(): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const t = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(540, t);
    osc1.frequency.exponentialRampToValueAtTime(210, t + 0.055);
    g1.gain.setValueAtTime(0.001, t);
    g1.gain.linearRampToValueAtTime(0.075, t + 0.006);
    g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    osc1.connect(g1);
    g1.connect(ctx.destination);
    osc1.start(t);
    osc1.stop(t + 0.065);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1180, t);
    osc2.frequency.exponentialRampToValueAtTime(1560, t + 0.04);
    g2.gain.setValueAtTime(0.001, t);
    g2.gain.linearRampToValueAtTime(0.035, t + 0.005);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc2.connect(g2);
    g2.connect(ctx.destination);
    osc2.start(t);
    osc2.stop(t + 0.055);
  }

  /** Luminous RNG / BiS / Copy sparkle arpeggio */
  playChime(): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const notes = [1046.5, 1318.5, 1568.0, 2093.0];
    notes.forEach((freq, idx) => {
      const start = t + idx * 0.048;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.052, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  /** Dramatic rarity burst for 3D crystal / RNG simulation / BiS apply */
  playRngBurst(tier: 'normal' | 'high' | 'cosmic' = 'cosmic'): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const chord =
      tier === 'cosmic'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0]
        : tier === 'high'
          ? [440, 554.37, 659.25, 880, 1108.73]
          : [392, 493.88, 587.33, 783.99];

    chord.forEach((freq, idx) => {
      const start = t + idx * 0.036;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq * 0.98, start);
      osc.frequency.exponentialRampToValueAtTime(freq, start + 0.04);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.035 : 0.048, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  /** Soft cap/limit alert warning sound */
  playWarning(): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const tones = [440, 349.23];
    tones.forEach((freq, idx) => {
      const start = t + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.055, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.12);
    });
  }

  /** Crisp toggle switch sound */
  playToggle(on: boolean): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(on ? 580 : 760, t);
    osc.frequency.exponentialRampToValueAtTime(on ? 880 : 480, t + 0.07);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.05, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.085);
  }

  /** Dramatic 3D skill animation impact sound (100% Web Audio synthesized) */
  playAbilityImpact(style: 'punch' | 'slash' | 'beam' | 'domain' | 'shot' = 'slash'): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const t = ctx.currentTime;

    // 1. Sub-bass seismic impact hit
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = style === 'punch' || style === 'domain' ? 'sine' : 'triangle';
    sub.frequency.setValueAtTime(style === 'punch' ? 160 : 120, t + 0.08);
    sub.frequency.exponentialRampToValueAtTime(32, t + 0.44);

    subGain.gain.setValueAtTime(0.0001, t + 0.08);
    subGain.gain.linearRampToValueAtTime(style === 'punch' ? 0.22 : 0.14, t + 0.1);
    subGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);

    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(t + 0.08);
    sub.stop(t + 0.5);

    // 2. Signature harmonic burst by ability style
    const notes =
      style === 'punch'
        ? [196, 293.66, 392, 587.33]
        : style === 'slash'
          ? [659.25, 987.77, 1318.5, 1975.5]
          : style === 'beam'
            ? [329.63, 493.88, 659.25, 987.77, 1318.5]
            : style === 'shot'
              ? [880, 1174.66, 659.25, 1396.91]
              : [261.63, 392, 523.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const start = t + idx * (style === 'shot' ? 0.055 : 0.032);
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = style === 'slash' || style === 'beam' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq * (style === 'slash' ? 1.35 : 0.92), start);
      osc.frequency.exponentialRampToValueAtTime(freq, start + 0.11);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(style === 'slash' ? 4200 : 2600, start);
      filter.frequency.exponentialRampToValueAtTime(750, start + 0.36);

      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.058, start + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.38);

      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.42);
    });
  }

  /** Heavy metallic Dragonslayer downward cleave & seismic slam (100% Web Audio offline) */
  playBerserkerCleave(): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const t = ctx.currentTime;

    // 1. Heavy air whoosh on swing wind-up (filtered white noise)
    const bufferSize = Math.floor(ctx.sampleRate * 0.55);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.65));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(620, t);
    noiseFilter.frequency.exponentialRampToValueAtTime(190, t + 0.34);
    noiseFilter.Q.setValueAtTime(1.8, t);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, t);
    noiseGain.gain.linearRampToValueAtTime(0.18, t + 0.14);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(t);

    // 2. Massive iron slab CLANG impact at t + 0.28s (inharmonic metallic partials)
    const impactAt = t + 0.26;
    const metalFreqs = [138, 287, 463, 742, 1185, 1890];
    metalFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(freq, impactAt);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.86, impactAt + 0.52);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq * 1.15, impactAt);
      bp.Q.setValueAtTime(3.2, impactAt);

      const peak = 0.068 / (1 + i * 0.35);
      g.gain.setValueAtTime(0.0001, impactAt);
      g.gain.linearRampToValueAtTime(peak, impactAt + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, impactAt + 0.56);

      osc.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      osc.start(impactAt);
      osc.stop(impactAt + 0.6);
    });

    // 3. Seismic ground slam sub-bass drop
    const slam = ctx.createOscillator();
    const slamGain = ctx.createGain();
    slam.type = 'sine';
    slam.frequency.setValueAtTime(145, impactAt);
    slam.frequency.exponentialRampToValueAtTime(28, impactAt + 0.55);
    slamGain.gain.setValueAtTime(0.0001, impactAt);
    slamGain.gain.linearRampToValueAtTime(0.28, impactAt + 0.015);
    slamGain.gain.exponentialRampToValueAtTime(0.0001, impactAt + 0.62);
    slam.connect(slamGain);
    slamGain.connect(ctx.destination);
    slam.start(impactAt);
    slam.stop(impactAt + 0.65);
  }
}

export const soundEngine = new AnimeSoundEngine();
