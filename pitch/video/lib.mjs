// Shared helpers for the Kaan video pipeline (Node, ESM). Run scripts from the pitch folder.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PITCH = path.resolve(HERE, '..');
export const CLIPS = path.join(HERE, 'clips');
export const FPS = 30;
export const timeline = () => JSON.parse(fs.readFileSync(path.join(HERE, 'timeline.json'), 'utf8'));
export const fileUrl = (p) => pathToFileURL(p).href;
export const frames = (dur) => Math.round(dur * FPS);

export function startEncoder(outFile, { crf = 14, preset = 'medium' } = {}) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', outFile];
  const p = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => { p.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))); p.on('error', rej); });
  p.stdin.on('error', () => {});
  return {
    async write(buf) { if (!p.stdin.write(buf)) await new Promise((r) => p.stdin.once('drain', r)); },
    async end() { p.stdin.end(); await done; },
  };
}

export async function probeDuration(file) {
  return new Promise((res, rej) => {
    const p = spawn('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames,duration', '-of', 'json', file]);
    let o = ''; p.stdout.on('data', (d) => (o += d)); p.on('close', () => { try { const s = JSON.parse(o).streams[0]; res({ frames: +s.nb_read_frames, dur: +s.duration }); } catch (e) { rej(e); } });
  });
}

export async function pool(items, n, fn) {
  const q = [...items]; const out = [];
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const it = q.shift(); out.push(await fn(it)); } }));
  return out;
}
