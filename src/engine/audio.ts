import { AudioSettings, WeatherType } from '../types/game';

class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private settings: AudioSettings = {
    masterVolume: 0.75,
    sfxVolume: 0.85,
    ambientVolume: 0.65,
    engineVolume: 0.7,
  };
  private lastFootstep = 0;
  private unlocked = false;

  unlock() {
    if (this.unlocked) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.settings.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      // Continuous engine hum node
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 260;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();

      // Continuous rain noise bed
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
      const rainSource = this.ctx.createBufferSource();
      rainSource.buffer = noiseBuffer;
      rainSource.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1100;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      rainSource.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      rainSource.start();

      // Continuous emergency siren node
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 650;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.masterGain);
      this.sirenOsc.start();

      this.unlocked = true;
    } catch {
      // AudioContext blocked until gesture
    }
  }

  updateSettings(s: AudioSettings) {
    this.settings = s;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(s.masterVolume, this.ctx.currentTime, 0.05);
    }
  }

  updateLoop(params: {
    inVehicle: boolean;
    speedMps: number;
    isBicycle: boolean;
    weather: WeatherType;
    insideBuilding: boolean;
    sirenActive: boolean;
    timeSec: number;
  }) {
    if (!this.ctx || !this.unlocked) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;

    // Engine pitch & gain
    if (this.engineOsc && this.engineGain) {
      if (params.inVehicle && !params.isBicycle) {
        const rpm = 48 + Math.abs(params.speedMps) * 4.2;
        this.engineOsc.frequency.setTargetAtTime(rpm, now, 0.08);
        const vol = 0.055 * this.settings.engineVolume;
        this.engineGain.gain.setTargetAtTime(vol, now, 0.08);
      } else {
        this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }

    // Rain & Indoor muffling
    if (this.rainGain) {
      let rainLevel = 0;
      if (params.weather === 'rain') rainLevel = 0.045;
      else if (params.weather === 'heavy_rain') rainLevel = 0.085;
      else if (params.weather === 'thunderstorm') rainLevel = 0.1;
      if (params.insideBuilding) rainLevel *= 0.25;
      this.rainGain.gain.setTargetAtTime(rainLevel * this.settings.ambientVolume, now, 0.25);
    }

    // Siren oscillation
    if (this.sirenOsc && this.sirenGain) {
      if (params.sirenActive) {
        const freq = 620 + Math.sin(params.timeSec * 5.2) * 230;
        this.sirenOsc.frequency.setTargetAtTime(freq, now, 0.04);
        this.sirenGain.gain.setTargetAtTime(0.065 * this.settings.sfxVolume, now, 0.05);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }
  }

  playFootstep(surface: 'road' | 'grass' | 'wood' | 'water', sprinting: boolean) {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const nowMs = performance.now();
    const interval = sprinting ? 270 : 420;
    if (nowMs - this.lastFootstep < interval) return;
    this.lastFootstep = nowMs;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = surface === 'water' ? 'sine' : 'triangle';
    const baseFreq =
      surface === 'wood' ? 140 : surface === 'grass' ? 95 : surface === 'water' ? 240 : 120;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 25, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(45, this.ctx.currentTime + 0.07);
    gain.gain.setValueAtTime(0.06 * this.settings.sfxVolume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.09);
  }

  playHorn() {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o1.type = 'sawtooth';
    o2.type = 'sawtooth';
    o1.frequency.value = 349;
    o2.frequency.value = 440;
    g.gain.setValueAtTime(0.09 * this.settings.sfxVolume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    o1.connect(g);
    o2.connect(g);
    g.connect(this.masterGain);
    o1.start(now);
    o2.start(now);
    o1.stop(now + 0.36);
    o2.stop(now + 0.36);
  }

  playThunder() {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(75, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 1.4);
    g.gain.setValueAtTime(0.18 * this.settings.ambientVolume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.55);
  }

  playDoor() {
    this.playTone(210, 140, 0.14, 'triangle', 0.08);
  }

  playPurchase() {
    this.playTone(523, 784, 0.16, 'sine', 0.09);
  }

  playMissionComplete() {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.01, 0.22, 'triangle', 0.09), idx * 95);
    });
  }

  playUiClick() {
    this.playTone(620, 480, 0.05, 'sine', 0.04);
  }

  playPunch() {
    this.playTone(170, 58, 0.12, 'triangle', 0.14);
  }

  playDogBark(pitchScale = 1.0) {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const f1 = 280 * pitchScale;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f1 * 0.85, now);
    osc.frequency.exponentialRampToValueAtTime(f1 * 1.45, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(f1 * 0.55, now + 0.16);
    g.gain.setValueAtTime(0.08 * this.settings.sfxVolume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playDogWhine() {
    this.playTone(620, 440, 0.24, 'sine', 0.045);
  }

  playDogGrowl() {
    this.playTone(95, 72, 0.26, 'sawtooth', 0.05);
  }

  playDogPant() {
    this.playTone(320, 210, 0.06, 'triangle', 0.025);
  }

  playPawStep() {
    this.playTone(155, 75, 0.04, 'triangle', 0.025);
  }

  private playTone(
    fStart: number,
    fEnd: number,
    duration: number,
    type: OscillatorType,
    vol: number
  ) {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), now + duration);
    g.gain.setValueAtTime(vol * this.settings.sfxVolume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
}

export const audioEngine = new ProceduralAudioEngine();
