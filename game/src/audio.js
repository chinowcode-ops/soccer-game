// All sound is synthesized with WebAudio — no audio files, no network.
// A whistle (two-tone), a kick thump, and a crowd that swells on a goal.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let cheerNodes = null;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + dur + 0.02);
  }

  function thump() {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(55, ac.currentTime + 0.12);
    g.gain.setValueAtTime(0.5, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.14);
    osc.connect(g).connect(ac.destination);
    osc.start(ac.currentTime);
    osc.stop(ac.currentTime + 0.16);
  }

  function cheer(seconds) {
    const ac = ensure();
    if (!ac || muted) return;
    if (cheerNodes) return; // one cheer at a time
    const len = Math.floor(ac.sampleRate * seconds);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.35, ac.currentTime + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
    cheerNodes = src;
    src.onended = () => { cheerNodes = null; };
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    play(name) {
      if (name === 'kick') thump();
      else if (name === 'whistle') { tone(2350, 0.28, 'square', 0.12); tone(2350, 0.45, 'square', 0.12, 0.32); }
      else if (name === 'goal') { tone(523, 0.16, 'triangle', 0.25); tone(659, 0.16, 'triangle', 0.25, 0.16); tone(784, 0.4, 'triangle', 0.3, 0.32); cheer(2.4); }
      else if (name === 'click') tone(880, 0.06, 'sine', 0.15);
    },
  };
}
