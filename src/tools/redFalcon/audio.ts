import type { MusicId } from "./levels";

const TUNES: Record<Exclude<MusicId, "none">, number[]> = {
  surface: [523, 659, 784, 659, 587, 523, 440, 392, 440, 523, 587, 523, 494, 440, 392, 349],
  cave: [220, 262, 311, 262, 196, 220, 247, 196, 175, 196, 220, 165, 196, 220, 247, 220],
  under: [330, 392, 494, 392, 349, 330, 294, 330, 370, 440, 370, 330, 294, 277, 247, 294],
  boss: [165, 165, 196, 165, 147, 165, 185, 165, 139, 165, 196, 220, 165, 147, 131, 147],
};

export class Chiptune {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private pattern: number[] = [];
  private step = 0;
  private wait = 0;

  unlock() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 1;
    master.connect(ctx.destination);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(master);
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = 220;
    osc.connect(gain);
    osc.start();
    this.ctx = ctx;
    this.osc = osc;
    this.gain = gain;
    this.master = master;
    void ctx.resume();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (!this.ctx || !this.master) return;
    this.master.gain.setValueAtTime(muted ? 0 : 1, this.ctx.currentTime);
  }

  play(kind: MusicId) {
    this.pattern = kind === "none" ? [] : TUNES[kind];
    this.step = 0;
    this.wait = 0;
    if (!this.pattern.length) this.gain?.gain.setTargetAtTime(0, this.ctx?.currentTime ?? 0, 0.02);
  }

  tick() {
    if (!this.ctx || !this.osc || !this.gain || !this.pattern.length) return;
    if (this.wait > 0) {
      this.wait--;
      return;
    }
    const freq = this.pattern[this.step % this.pattern.length];
    this.osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    this.gain.gain.setTargetAtTime(0.028, this.ctx.currentTime, 0.01);
    this.step++;
    this.wait = 8;
  }

  blip(freq: number, ms: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(this.master ?? this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + ms / 1000);
  }

  shoot() { this.blip(1400, 40); }
  jump() { this.blip(420, 50); }
  hurt() { this.blip(90, 90); }
  down() { this.blip(70, 180); }
  pickup() { this.blip(880, 70); }
  hit() { this.blip(180, 30); }
  boss() { this.blip(60, 40); }
  win() { this.blip(660, 120); }

  close() {
    void this.ctx?.close();
    this.ctx = null;
    this.osc = null;
    this.gain = null;
  }
}
