// Microphone capture with all browser voice processing off, raw PCM via an AudioWorklet,
// plus helpers for WAV export and import.

export interface MicSettings {
  echoCancellation?: boolean;
  noiseSuppression?: boolean;
  autoGainControl?: boolean;
  sampleRate?: number;
  deviceLabel?: string;
}

const WORKLET = `
class Tap extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) this.port.postMessage(ch.slice(0));
    return true;
  }
}
registerProcessor('kaan-tap', Tap);
`;

export class Recorder {
  ctx: AudioContext | null = null;
  stream: MediaStream | null = null;
  node: AudioWorkletNode | null = null;
  chunks: Float32Array[] = [];
  length = 0;
  recording = false;
  // ring buffer of the most recent samples, for the live view
  ring = new Float32Array(1 << 19); // about 11 s at 48 kHz
  ringPos = 0;
  received = 0;
  settings: MicSettings = {};

  private opening: Promise<MicSettings> | null = null;
  private generation = 0; // bumped by close(); an open that finishes after a close cleans itself up
  lastSampleAt = 0;
  trackProblem: string | null = null;

  get sampleRate(): number {
    return this.ctx?.sampleRate ?? 48000;
  }

  get isOpen(): boolean {
    return !!this.ctx;
  }

  /** Opens the mic once; concurrent calls share the same attempt. preferredSr keeps one rate across sessions. */
  open(preferredSr = 48000): Promise<MicSettings> {
    if (this.ctx) return Promise.resolve(this.settings);
    if (!this.opening) this.opening = this.doOpen(preferredSr).finally(() => { this.opening = null; });
    return this.opening;
  }

  private async doOpen(preferredSr: number): Promise<MicSettings> {
    const gen = this.generation;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot use the microphone here. Open the app over HTTPS (or localhost).');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
    let ctx: AudioContext | null = null;
    try {
      const track = stream.getAudioTracks()[0];
      const s = track.getSettings();
      try {
        ctx = new AudioContext({ sampleRate: preferredSr });
      } catch {
        ctx = new AudioContext();
      }
      if (ctx.state !== 'running') {
        const resumed = await Promise.race([ctx.resume().then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), 2000))]);
        if (!resumed || (ctx.state as AudioContextState) !== 'running') throw new Error('The browser did not start the microphone. Tap the button again.');
      }
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      try {
        await ctx.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      const src = ctx.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(ctx, 'kaan-tap');
      node.port.onmessage = (e: MessageEvent<Float32Array>) => this.push(e.data);
      src.connect(node);
      // keep the graph pulling without making sound
      const mute = ctx.createGain();
      mute.gain.value = 0;
      node.connect(mute).connect(ctx.destination);
      this.trackProblem = null;
      track.onended = () => { this.trackProblem = 'The microphone was taken by another app or call.'; };
      track.onmute = () => { this.trackProblem = 'The microphone stopped sending sound.'; };
      track.onunmute = () => { this.trackProblem = null; };
      if (gen !== this.generation) throw new Error('cancelled');
      this.received = 0;
      this.ring.fill(0);
      this.ringPos = 0;
      this.lastSampleAt = performance.now();
      this.stream = stream;
      this.ctx = ctx;
      this.node = node;
      this.settings = {
        echoCancellation: s.echoCancellation,
        noiseSuppression: s.noiseSuppression,
        autoGainControl: s.autoGainControl,
        sampleRate: ctx.sampleRate,
        deviceLabel: track.label,
      };
      return this.settings;
    } catch (e) {
      stream.getTracks().forEach((t) => t.stop());
      await ctx?.close().catch(() => undefined);
      throw e;
    }
  }

  /** Resolves once the mic has delivered `seconds` of audio since opening (skips warm-up). */
  async warmUp(seconds = 0.5, timeoutMs = 3000): Promise<void> {
    const t0 = performance.now();
    while (this.received < seconds * this.sampleRate) {
      if (performance.now() - t0 > timeoutMs) throw new Error('The microphone is not sending sound. Close other apps using it and try again.');
      await new Promise((r) => setTimeout(r, 50));
    }
  }

  /** True if no audio has arrived for `ms` (suspended context, call, muted track). */
  stalled(ms = 2000): boolean {
    return performance.now() - this.lastSampleAt > ms;
  }

  private push(d: Float32Array) {
    for (let i = 0; i < d.length; i++) {
      this.ring[this.ringPos] = d[i];
      this.ringPos = (this.ringPos + 1) & (this.ring.length - 1);
    }
    this.received += d.length;
    this.lastSampleAt = performance.now();
    if (this.recording) {
      this.chunks.push(d);
      this.length += d.length;
    }
  }

  /** How many recent samples the ring really holds. */
  ringFilled(): number {
    return Math.min(this.received, this.ring.length);
  }

  /** Copy of the most recent n samples (for live analysis). */
  latest(n: number): Float32Array {
    n = Math.min(n, this.ring.length);
    const out = new Float32Array(n);
    const start = (this.ringPos - n + this.ring.length) & (this.ring.length - 1);
    for (let i = 0; i < n; i++) out[i] = this.ring[(start + i) & (this.ring.length - 1)];
    return out;
  }

  start() {
    this.chunks = [];
    this.length = 0;
    this.recording = true;
  }

  stop(): Float32Array {
    this.recording = false;
    const out = new Float32Array(this.length);
    let o = 0;
    for (const c of this.chunks) { out.set(c, o); o += c.length; }
    this.chunks = [];
    this.length = 0;
    return out;
  }

  async close() {
    this.generation++;
    this.recording = false;
    const { ctx, stream } = this;
    this.ctx = null;
    this.stream = null;
    this.node = null;
    this.received = 0;
    stream?.getTracks().forEach((t) => t.stop());
    await ctx?.close().catch(() => undefined);
  }
}

export function rmsDb(x: Float32Array | Float64Array): number {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return 10 * Math.log10(s / Math.max(1, x.length) + 1e-12);
}

/** 16-bit mono WAV, for the spike takes and for sharing recordings. */
export function encodeWav(x: Float32Array, sr: number): Blob {
  const buf = new ArrayBuffer(44 + x.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 0x7fff, true);
  return new Blob([buf], { type: 'audio/wav' });
}

/** Decode any audio file the browser can read, resampled to targetSr, mixed to mono. */
export async function decodeFile(file: Blob, targetSr: number): Promise<Float32Array> {
  const data = await file.arrayBuffer();
  const ctx = new OfflineAudioContext(1, 1, targetSr);
  const audio = await ctx.decodeAudioData(data);
  if (audio.numberOfChannels === 1) return audio.getChannelData(0).slice();
  const out = new Float32Array(audio.length);
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const d = audio.getChannelData(c);
    for (let i = 0; i < d.length; i++) out[i] += d[i] / audio.numberOfChannels;
  }
  return out;
}

/** Sample rate from a WAV file's fmt chunk, or null if it is not a readable WAV. */
export async function wavSampleRate(file: Blob): Promise<number | null> {
  const head = new DataView(await file.slice(0, Math.min(file.size, 1 << 16)).arrayBuffer());
  const tag = (o: number) => String.fromCharCode(head.getUint8(o), head.getUint8(o + 1), head.getUint8(o + 2), head.getUint8(o + 3));
  if (head.byteLength < 12 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null;
  let o = 12;
  while (o + 8 <= head.byteLength) {
    const size = head.getUint32(o + 4, true);
    if (tag(o) === 'fmt ') return o + 16 <= head.byteLength ? head.getUint32(o + 12, true) : null;
    o += 8 + size + (size & 1);
  }
  return null;
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
