type Osc = OscillatorType;

class SoundFx {
  private ctx: AudioContext | null = null;
  enabled = true;
  masterVol = 0.35;

  private getCtx(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const Ctx =
        (window.AudioContext as typeof AudioContext) ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private tone(
    freq: number,
    dur: number,
    type: Osc = "sine",
    vol = 0.2,
    slide = 0,
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide !== 0) {
      osc.frequency.linearRampToValueAtTime(
        Math.max(20, freq + slide),
        t0 + dur,
      );
    }
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol * this.masterVol, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  }

  mine(): void {
    this.tone(180, 0.12, "square", 0.5, -90);
  }
  place(): void {
    this.tone(360, 0.10, "triangle", 0.55, 100);
  }
  correct(): void {
    this.tone(523, 0.10, "triangle", 0.6);
    setTimeout(() => this.tone(784, 0.20, "triangle", 0.6), 95);
  }
  wrong(): void {
    this.tone(220, 0.20, "sawtooth", 0.35, -80);
  }
  jump(): void {
    this.tone(440, 0.08, "sine", 0.35, 140);
  }
  step(): void {
    this.tone(90, 0.04, "sine", 0.4);
  }
  questComplete(): void {
    this.tone(523, 0.14, "triangle", 0.5);
    setTimeout(() => this.tone(659, 0.14, "triangle", 0.5), 110);
    setTimeout(() => this.tone(784, 0.28, "triangle", 0.55), 220);
  }
}

export const sfx = new SoundFx();
