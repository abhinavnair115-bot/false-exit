// Procedural Web Audio sound synthesizer — zero external audio files needed.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem('false-exit-muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem('false-exit-muted', this.muted ? '1' : '0');
    } catch {}
    return this.muted;
  }

  tone(freq, endFreq, dur, type = 'triangle', vol = 0.14, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise(dur = 0.12, vol = 0.12, cutoff = 1200, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  jump() {
    this.tone(240, 520, 0.11, 'triangle', 0.12);
  }

  flip() {
    this.tone(300, 740, 0.16, 'sine', 0.14);
    this.tone(600, 220, 0.14, 'triangle', 0.09, 0.06);
  }

  land() {
    this.noise(0.06, 0.06, 650);
  }

  death() {
    this.tone(210, 62, 0.24, 'sawtooth', 0.16);
    this.noise(0.22, 0.18, 900);
  }

  click() {
    this.tone(540, 320, 0.06, 'square', 0.07);
  }

  crack() {
    this.noise(0.14, 0.14, 1800);
    this.tone(180, 90, 0.12, 'sawtooth', 0.08);
  }

  thud() {
    this.tone(110, 42, 0.2, 'sine', 0.22);
    this.noise(0.16, 0.16, 420);
  }

  retract() {
    this.tone(720, 260, 0.1, 'triangle', 0.12);
  }

  coinSwap() {
    this.tone(660, 660, 0.08, 'sine', 0.14, 0);
    this.tone(990, 520, 0.18, 'triangle', 0.13, 0.07);
  }

  wake() {
    this.tone(180, 620, 0.12, 'sawtooth', 0.1);
    this.tone(520, 260, 0.14, 'square', 0.07, 0.09);
  }

  tick(pitch = 1) {
    this.tone(420 * pitch, 340 * pitch, 0.04, 'square', 0.06);
  }

  doorStep() {
    this.tone(360, 460, 0.05, 'triangle', 0.07);
  }

  win() {
    this.tone(523.25, 523.25, 0.11, 'triangle', 0.14, 0);
    this.tone(659.25, 659.25, 0.11, 'triangle', 0.14, 0.09);
    this.tone(783.99, 783.99, 0.14, 'triangle', 0.14, 0.18);
    this.tone(1046.5, 1046.5, 0.34, 'triangle', 0.16, 0.28);
  }

  fakeWinBetray() {
    // Warped vinyl-scratch drop!
    this.tone(780, 140, 0.42, 'sawtooth', 0.14);
    this.tone(520, 95, 0.45, 'square', 0.08, 0.04);
  }

  letterDrop() {
    this.tone(240, 88, 0.14, 'sawtooth', 0.08);
  }

  grandWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.01, i === notes.length - 1 ? 0.55 : 0.13, 'triangle', 0.15, i * 0.09);
    });
  }

  snap() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // Crisp finger-snap click transient (bandpass noise burst)
    const clickLen = Math.floor(this.ctx.sampleRate * 0.045);
    const clickBuf = this.ctx.createBuffer(1, clickLen, this.ctx.sampleRate);
    const clickData = clickBuf.getChannelData(0);
    for (let i = 0; i < clickLen; i++) {
      clickData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / clickLen, 2.4);
    }
    const clickSrc = this.ctx.createBufferSource();
    clickSrc.buffer = clickBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.Q.setValueAtTime(2.6, now);
    const clickGain = this.ctx.createGain();
    clickGain.gain.setValueAtTime(0.42, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    clickSrc.connect(bp);
    bp.connect(clickGain);
    clickGain.connect(this.ctx.destination);
    clickSrc.start(now);

    // Snappy body pop
    this.tone(1150, 320, 0.055, 'triangle', 0.24, 0);
    // Airy dust dissolve tail
    this.noise(0.55, 0.11, 1400, 0.06);
  }

  gem() {
    this.tone(880, 920, 0.09, 'sine', 0.13, 0);
    this.tone(1174.66, 1200, 0.1, 'sine', 0.13, 0.07);
    this.tone(1567.98, 1620, 0.22, 'triangle', 0.14, 0.14);
  }

  mirror() {
    this.tone(740, 370, 0.14, 'sine', 0.13, 0);
    this.tone(520, 1040, 0.16, 'triangle', 0.1, 0.05);
  }

  crumble() {
    this.noise(0.11, 0.11, 1100);
    this.tone(150, 72, 0.09, 'sawtooth', 0.06);
  }
}
