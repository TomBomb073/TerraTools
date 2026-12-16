import type { MusicId } from "./levels";

interface Line {
  notes: number[];
  hold: number;
}

const TUNES: Record<Exclude<MusicId, "none">, { lead: Line; bass: Line }> = {
  surface: {
    lead: { notes: [523, 659, 784, 880, 784, 659, 698, 784, 659, 587, 523, 587], hold: 10 },
    bass: { notes: [131, 165, 196, 165, 147, 131, 117, 131], hold: 15 },
  },
  cave: {
    lead: { notes: [392, 349, 330, 294, 330, 349, 294, 262, 294, 330, 262, 247], hold: 11 },
    bass: { notes: [98, 110, 131, 110, 87, 98, 110, 82], hold: 16 },
  },
  under: {
    lead: { notes: [440, 415, 392, 349, 392, 440, 494, 440, 392, 349, 330, 349], hold: 9 },
    bass: { notes: [110, 87, 98, 110, 73, 87, 98, 110], hold: 14 },
  },
  boss: {
    lead: { notes: [349, 415, 466, 415, 349, 311, 349, 415, 311, 277, 311, 349], hold: 8 },
    bass: { notes: [87, 87, 73, 87, 98, 73, 65, 73], hold: 12 },
  },
};

interface Voice {
  osc: OscillatorNode;
  gain: GainNode;
  peak: number;
  notes: number[];
  hold: number;
  step: number;
  left: number;
}

export class Chiptune {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private lead: Voice | null = null;
  private bass: Voice | null = null;
  private muted = false;

  unlock() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 1;
    master.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    this.lead = this.voice(0.02);
    this.bass = this.voice(0.016);
    void ctx.resume();
  }

  private voice(level: number): Voice {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.master!);
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = 110;
    osc.connect(gain);
    osc.start();
    return { osc, gain, peak: level, notes: [], hold: 8, step: 0, left: 0 };
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (!this.ctx || !this.master) return;
    this.master.gain.setValueAtTime(muted ? 0 : 1, this.ctx.currentTime);
  }

  play(kind: MusicId) {
    const tune = kind === "none" ? null : TUNES[kind];
    this.assign(this.lead, tune?.lead);
    this.assign(this.bass, tune?.bass);
  }

  private assign(voice: Voice | null, line: Line | undefined) {
    if (!voice) return;
    voice.notes = line?.notes ?? [];
    voice.hold = line?.hold ?? 8;
    voice.step = 0;
    voice.left = 0;
    if (!voice.notes.length) voice.gain.gain.setTargetAtTime(0, this.ctx?.currentTime ?? 0, 0.02);
  }

  tick() {
    this.advance(this.lead);
    this.advance(this.bass);
  }

  private advance(voice: Voice | null) {
    if (!this.ctx || !voice || !voice.notes.length) return;
    if (voice.left > 0) {
      voice.left--;
      return;
    }
    const freq = voice.notes[voice.step % voice.notes.length];
    voice.step++;
    voice.left = voice.hold;
    const now = this.ctx.currentTime;
    const release = Math.max(0.04, (voice.hold - 2) / 60);
    voice.osc.frequency.cancelScheduledValues(now);
    voice.osc.frequency.setValueAtTime(freq, now);
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(0.0001, now);
    voice.gain.gain.linearRampToValueAtTime(voice.peak, now + 0.012);
    voice.gain.gain.linearRampToValueAtTime(0.0001, now + release);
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
    this.master = null;
    this.lead = null;
    this.bass = null;
  }
}
