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

  get sampleRate(): number {
    return this.ctx?.sampleRate ?? 48000;
  }

  async open(): Promise<MicSettings> {
    if (this.ctx) return this.settings;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot use the microphone here. Use HTTPS or localhost.');
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
    const track = this.stream.getAudioTracks()[0];
    const s = track.getSettings();
    this.ctx = new AudioContext();
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
    await this.ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.node = new AudioWorkletNode(this.ctx, 'kaan-tap');
    this.node.port.onmessage = (e: MessageEvent<Float32Array>) => this.push(e.data);
    src.connect(this.node);
    // keep the graph pulling without making sound
    const mute = this.ctx.createGain();
    mute.gain.value = 0;
    this.node.connect(mute).connect(this.ctx.destination);
    this.settings = {
      echoCancellation: s.echoCancellation,
      noiseSuppression: s.noiseSuppression,
      autoGainControl: s.autoGainControl,
      sampleRate: this.ctx.sampleRate,
      deviceLabel: track.label,
    };
    return this.settings;
  }

  private push(d: Float32Array) {
    for (let i = 0; i < d.length; i++) {
      this.ring[this.ringPos] = d[i];
      this.ringPos = (this.ringPos + 1) & (this.ring.length - 1);
    }
    this.received += d.length;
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
    return out;
  }

  async close() {
    this.recording = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    await this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.stream = null;
    this.node = null;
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

/** Sample rate stored in a WAV header, or null if it is not a WAV file. */
export async function wavSampleRate(file: Blob): Promise<number | null> {
  const h = new DataView(await file.slice(0, 28).arrayBuffer());
  if (h.byteLength < 28 || h.getUint32(0, false) !== 0x52494646) return null;
  return h.getUint32(24, true);
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
