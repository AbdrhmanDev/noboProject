// KDS Phase 2: one shared Web Audio context for the kitchen screen (no sound files). Browsers keep it
// suspended until the page is touched once; unlockKitchenAudio() is called from that first tap.

let context = null;

export function kitchenAudioContext() {
  if (context) return context;
  const AudioContextClass = typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null;
  if (!AudioContextClass) return null;
  context = new AudioContextClass();
  return context;
}

export async function unlockKitchenAudio() {
  const audio = kitchenAudioContext();
  if (!audio) return false;
  try {
    await audio.resume();
  } catch {
    return false;
  }
  return audio.state === "running";
}

export const isKitchenAudioRunning = () => context?.state === "running";

function tone(audio, { frequency, type, start, duration, peak }) {
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
  gain.gain.setValueAtTime(peak, start + duration - 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

// The late alarm: three low, hard beeps -- nothing like the bright two-note new-order bell.
export function playLateAlarm() {
  const audio = kitchenAudioContext();
  if (!audio || audio.state !== "running") return false;
  const start = audio.currentTime + 0.02;
  [0, 0.4, 0.8].forEach((offset) => tone(audio, { frequency: 220, type: "square", start: start + offset, duration: 0.25, peak: 0.28 }));
  return true;
}
