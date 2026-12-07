// audio.js: every sound in the game is synthesised with WebAudio — no
// audio files, no network, nothing to load. The crowd is filtered noise,
// the whistle is a square wave with a warble, kicks are filtered thumps.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdStarted = false;
  }

  // Browsers only let audio start after a gesture, so the first click or
  // keypress calls this; everything before it stays silent, not broken.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  // A short burst of white noise through a low-pass filter: the thump of
  // a boot on the ball. Louder and lower when the kick is harder.
  kick(power = 0.6) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const duration = 0.09 + power * 0.06;
    const buffer = this.noiseBuffer(duration);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900 + power * 600, t);
    filter.frequency.exponentialRampToValueAtTime(160, t + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.5 + power * 0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t);
    source.stop(t + duration);
  }

  // A referee's whistle: two tones, the second longer, with a fast
  // vibrato so it sounds blown rather than beeped.
  whistle(blasts = 1) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    for (let i = 0; i < blasts; i++) {
      const start = t0 + i * 0.28;
      const length = i === blasts - 1 ? 0.5 : 0.18;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 2350;
      const wobble = this.ctx.createOscillator();
      wobble.frequency.value = 32;
      const wobbleGain = this.ctx.createGain();
      wobbleGain.gain.value = 90;
      wobble.connect(wobbleGain).connect(osc.frequency);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.setValueAtTime(0.16, start + length - 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(gain).connect(this.master);
      osc.start(start);
      osc.stop(start + length + 0.05);
      wobble.start(start);
      wobble.stop(start + length + 0.05);
    }
  }

  // The crowd going up: a swell of noise that rises, holds, then falls.
  // A goal gets the long loud version; a near miss gets a short gasp.
  cheer(big = true) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const duration = big ? 2.4 : 0.9;
    const buffer = this.noiseBuffer(duration);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800;
    filter.Q.value = 0.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(big ? 0.55 : 0.3, t + 0.25);
    gain.gain.setValueAtTime(big ? 0.55 : 0.3, t + duration * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t);
    source.stop(t + duration);
  }

  // A soft bounce tick for the ball hitting the boards.
  bounce() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.07);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  // A tiny UI blip for menu moves and the pause key.
  blip() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.setValueAtTime(880, t + 0.05);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  // The low murmur under the whole match: looped noise, quiet, started
  // once when the match kicks off and left running until the page closes.
  startCrowdBed() {
    if (!this.ctx || this.muted || this.crowdStarted) return;
    this.crowdStarted = true;
    const buffer = this.noiseBuffer(2);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.05;
    source.connect(filter).connect(this.crowdGain).connect(this.master);
    source.start();
  }

  // The crowd leans in when the ball is near a goal: a slow swell that
  // the match drives from 0 (quiet) to 1 (roaring).
  setCrowdExcitement(level) {
    if (!this.crowdGain || this.muted) return;
    const target = 0.05 + Math.max(0, Math.min(1, level)) * 0.16;
    this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  noiseBuffer(seconds) {
    const length = Math.floor(this.ctx.sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
}
