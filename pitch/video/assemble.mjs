// Assemble the final film: node video/assemble.mjs [--poster=5.6] [--crf=20]
// Concatenates clips/<id>.mp4 in timeline order, adds audio/mix.wav, 0.4 s fade in/out, writes
// out/video/Kaan-HackOdisha6.mp4 + poster.jpg (index.html is the static viewer page, kept next to them).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { HERE, PITCH, CLIPS, FPS, timeline, frames, probeDuration } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const crf = opt('crf', '20'), posterAt = opt('poster', '5.6');
const TL = timeline();
const OUT = path.join(PITCH, 'out', 'video');
fs.mkdirSync(OUT, { recursive: true });

const list = [];
for (const s of TL.scenes) {
  const f = path.join(CLIPS, s.id + '.mp4');
  if (!fs.existsSync(f)) throw new Error('missing clip ' + f);
  const p = await probeDuration(f);
  if (p.frames !== frames(s.duration)) throw new Error(`${s.id}: ${p.frames} frames, expected ${frames(s.duration)}`);
  list.push(f);
}
const listFile = path.join(CLIPS, '_concat.txt');
fs.writeFileSync(listFile, list.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n') + '\n');
const D = TL.total_duration, F = 0.4;
const out = path.join(OUT, 'Kaan-HackOdisha6.mp4');
const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-i', path.join(HERE, 'audio', 'mix.wav'),
  '-vf', `fade=t=in:st=0:d=${F},fade=t=out:st=${(D - F).toFixed(3)}:d=${F},format=yuv420p`,
  '-af', `afade=t=in:st=0:d=${F},afade=t=out:st=${(D - F).toFixed(3)}:d=${F}`,
  '-map', '0:v', '-map', '1:a', '-t', String(D), '-r', String(FPS), '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', crf,
  '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', out], { stdio: 'inherit' });
if (r.status !== 0) throw new Error('ffmpeg failed');
const poster = path.join(OUT, 'poster.jpg');
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', posterAt, '-i', out, '-frames:v', '1', '-q:v', '2', poster], { stdio: 'inherit' });
const pr = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,profile,width,height,r_frame_rate', '-of', 'json', out], { encoding: 'utf8' });
console.log(pr.stdout);
console.log('wrote', out, 'and', poster);
