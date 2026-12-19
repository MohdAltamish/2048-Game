// Gentle synthesized Web Audio API feedback for tactile puzzle feel

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationMs: number,
  volume: number,
  type: OscillatorType = 'sine',
  endFreq?: number
) {
  try {
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationMs / 1000);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationMs / 1000 + 0.02);
  } catch {
    // Ignore audio errors silently on restricted browsers
  }
}

export function playSlideSound() {
  playTone(170, 55, 0.045, 'triangle', 110);
}

export function playMergeSound(maxMergedValue: number) {
  const step = Math.min(10, Math.max(0, Math.log2(maxMergedValue) - 1));
  const baseFreq = 260 * Math.pow(1.09, step);
  playTone(baseFreq, 110, 0.06, 'sine', baseFreq * 1.15);
}

export function playPowerUpSound() {
  playTone(440, 80, 0.05, 'triangle', 587);
  setTimeout(() => playTone(587, 110, 0.045, 'sine', 659), 60);
}

export function playWinSound() {
  const notes = [392, 493.88, 587.33, 783.99];
  notes.forEach((n, idx) => {
    setTimeout(() => playTone(n, 220, 0.06, 'sine'), idx * 80);
  });
}

export function playGameOverSound() {
  playTone(293.66, 180, 0.05, 'triangle', 220);
  setTimeout(() => playTone(220, 260, 0.045, 'triangle', 164.81), 150);
}
