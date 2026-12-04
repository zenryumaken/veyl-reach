// Veyl Reach — surveyAudio: every sound is synthesised with WebAudio.
// No audio files, no network. A quiet two-oscillator ambient pad loops
// under the mission; thrust hums while the engines burn; scans tick,
// discoveries chime, alarms warn. M mutes everything.

export function createSurveyAudio() {
  let ctx = null;
  let master = null;
  let padGain = null;
  let thrustOsc = null;
  let thrustGain = null;
  let muted = false;
  let started = false;

  function ensureContext() {
    if (ctx) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
      startAmbientPad();
      startThrustHum();
      return true;
    } catch (err) {
      return false;
    }
  }

  function startAmbientPad() {
    padGain = ctx.createGain();
    padGain.gain.value = 0.045;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    padGain.connect(filter);
    filter.connect(master);
    const freqs = [55, 82.4, 110.3];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.detune.value = (f % 3) * 4 - 4;
      osc.connect(padGain);
      osc.start();
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(padGain.gain);
    lfo.start();
  }

  function startThrustHum() {
    thrustOsc = ctx.createOscillator();
    thrustOsc.type = 'sawtooth';
    thrustOsc.frequency.value = 62;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    thrustGain = ctx.createGain();
    thrustGain.gain.value = 0;
    thrustOsc.connect(filter);
    filter.connect(thrustGain);
    thrustGain.connect(master);
    thrustOsc.start();
  }

  function blip(freq, seconds, type, volume, when = 0) {
    if (!ctx || muted) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + seconds + 0.05);
    } catch (err) {
      // A failed blip never breaks the game.
    }
  }

  return {
    unlock() {
      if (ensureContext() && ctx.state === 'suspended') ctx.resume().catch(() => {});
      started = true;
    },
    get isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
    setThrust(active) {
      if (!ctx || !thrustGain) return;
      const target = active && !muted ? 0.05 : 0;
      thrustGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      if (thrustOsc) thrustOsc.frequency.setTargetAtTime(active ? 78 : 62, ctx.currentTime, 0.1);
    },
    playScanTick(progress) {
      blip(880 + progress * 520, 0.07, 'sine', 0.12);
    },
    playDiscovery() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => blip(f, 0.5, 'triangle', 0.16, i * 0.09));
    },
    playArtifact() {
      const notes = [392, 523.25, 622.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, i) => blip(f, 0.6, 'sine', 0.13, i * 0.11));
    },
    playAlarm() {
      blip(220, 0.22, 'square', 0.1);
      blip(220, 0.22, 'square', 0.1, 0.26);
    },
    playHit() {
      blip(140, 0.25, 'sawtooth', 0.18);
      blip(90, 0.3, 'square', 0.12, 0.05);
    },
    playClick() {
      blip(660, 0.06, 'sine', 0.1);
    },
    playWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((f, i) => blip(f, 0.7, 'triangle', 0.15, i * 0.13));
    },
    playLose() {
      const notes = [392, 330, 262, 196];
      notes.forEach((f, i) => blip(f, 0.6, 'sawtooth', 0.1, i * 0.18));
    },
    get isStarted() {
      return started;
    },
  };
}
