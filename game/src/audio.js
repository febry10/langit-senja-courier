// Synthesised sound: a prop engine that follows the throttle, wind that rises
// with speed, and chimes for rings and deliveries. No audio files, no network.
export function createAudio() {
  const audio = {
    ctx: null,
    engineOsc: null,
    engineGain: null,
    windGain: null,
    windSource: null,
    muted: false,
  };

  function ensure() {
    if (audio.ctx) return true;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      // Engine: two detuned saws through a low-pass, pitched by the throttle.
      audio.engineOsc = audio.ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 62;
      const engineFilter = audio.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOsc.connect(engineFilter);
      engineFilter.connect(audio.engineGain);
      audio.engineGain.connect(audio.ctx.destination);
      audio.engineOsc.start();
      // Wind: looped noise through a band-pass.
      const length = audio.ctx.sampleRate * 2;
      const buffer = audio.ctx.createBuffer(1, length, audio.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      audio.windSource = audio.ctx.createBufferSource();
      audio.windSource.buffer = buffer;
      audio.windSource.loop = true;
      const windFilter = audio.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windFilter.Q.value = 0.6;
      audio.windGain = audio.ctx.createGain();
      audio.windGain.gain.value = 0;
      audio.windSource.connect(windFilter);
      windFilter.connect(audio.windGain);
      audio.windGain.connect(audio.ctx.destination);
      audio.windSource.start();
      return true;
    } catch {
      return false;
    }
  }

  function note(freq, when, duration, type = 'sine', volume = 0.16) {
    if (!audio.ctx) return;
    const osc = audio.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  return {
    /** Call from a user gesture: browsers only let audio start after one. */
    unlock() {
      if (ensure() && audio.ctx.state === 'suspended') audio.ctx.resume();
    },
    /** Engine hum and wind, called every frame with the plane's state. */
    update(plane, flying) {
      if (!audio.ctx || audio.muted) return;
      const t = audio.ctx.currentTime;
      const targetEngine = flying ? 0.05 + plane.throttle * 0.075 : 0;
      audio.engineGain.gain.setTargetAtTime(targetEngine, t, 0.1);
      audio.engineOsc.frequency.setTargetAtTime(52 + plane.throttle * 68 + plane.speed * 0.35, t, 0.1);
      const targetWind = flying ? Math.min(0.12, plane.speed * 0.0011) : 0;
      audio.windGain.gain.setTargetAtTime(targetWind, t, 0.15);
    },
    ring() {
      if (!ensure()) return;
      const t = audio.ctx.currentTime;
      note(880, t, 0.35);
      note(1318, t + 0.09, 0.4);
    },
    delivery() {
      if (!ensure()) return;
      const t = audio.ctx.currentTime;
      note(523, t, 0.3);
      note(659, t + 0.1, 0.3);
      note(784, t + 0.2, 0.45);
      note(1046, t + 0.32, 0.5);
    },
    nearMiss() {
      if (!ensure()) return;
      note(1174, audio.ctx.currentTime, 0.18, 'triangle', 0.1);
    },
    crash() {
      if (!ensure()) return;
      const t = audio.ctx.currentTime;
      note(110, t, 0.5, 'sawtooth', 0.2);
      note(55, t + 0.08, 0.7, 'sine', 0.22);
    },
    land() {
      if (!ensure()) return;
      const t = audio.ctx.currentTime;
      note(392, t, 0.35);
      note(523, t + 0.12, 0.35);
      note(659, t + 0.24, 0.6);
    },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.ctx) {
        audio.engineGain.gain.value = 0;
        audio.windGain.gain.value = 0;
      }
      return audio.muted;
    },
  };
}
