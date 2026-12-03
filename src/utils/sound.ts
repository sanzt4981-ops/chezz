let audioCtx: AudioContext | null = null;
let muted = false;

export function setSoundMuted(next: boolean): void {
  muted = next;
}

export function isSoundMuted(): boolean {
  return muted;
}

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType, gainPeak: number, endFreq?: number): void {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // ignore audio errors
  }
}

export function playMoveSound(): void {
  playTone(210, 0.065, 'triangle', 0.12, 110);
}

export function playCaptureSound(): void {
  playTone(340, 0.085, 'sawtooth', 0.1, 95);
}

export function playCheckSound(): void {
  playTone(540, 0.14, 'sine', 0.12, 420);
}

export function playGameEndSound(won: boolean): void {
  if (won) {
    playTone(523.25, 0.12, 'sine', 0.11);
    setTimeout(() => playTone(659.25, 0.18, 'sine', 0.11), 110);
  } else {
    playTone(330, 0.16, 'triangle', 0.1, 220);
  }
}
