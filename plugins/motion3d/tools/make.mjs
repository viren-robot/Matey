#!/usr/bin/env node
// motion3d: render a spec.json (scene + camera + voiceover) to an MP4.
//   node tools/make.mjs <spec.json> [--no-audio]
// Paths in the spec are relative to the spec file's directory.

import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { engines, listEngines, pickEngine } from './voices.mjs';

const PLUGIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const NO_AUDIO = args.includes('--no-audio');
const specArg = args.find((a) => !a.startsWith('--'));
if (!specArg) die('usage: node tools/make.mjs <spec.json> [--no-audio]');

const specPath = path.resolve(specArg);
const PROJECT = path.dirname(specPath);
const spec = JSON.parse(await readFile(specPath, 'utf8'));
const CACHE = path.join(PROJECT, '.cache', 'vo');

function die(msg) {
  console.error(`motion3d: ${msg}`);
  process.exit(1);
}

// Export presets (Premiere-style sequence settings). Explicit width/height win.
const PRESETS = {
  'youtube-1080p': { width: 1920, height: 1080, fps: 30 },
  'youtube-4k': { width: 3840, height: 2160, fps: 30 },
  'shorts-9x16': { width: 1080, height: 1920, fps: 30 },
  'square': { width: 1080, height: 1080, fps: 30 },
  'draft-720p': { width: 1280, height: 720, fps: 24 },
};
const preset = PRESETS[spec.preset] ?? {};
const W = spec.width ?? preset.width ?? 1920;
const H = spec.height ?? preset.height ?? 1080;
const FPS = spec.fps ?? preset.fps ?? 30;
const OUT = path.resolve(PROJECT, spec.output ?? 'out/video.mp4');

// A timeline is either spec.shots (sequence of scenes) or a single spec.scene + spec.duration.
const shots = (spec.shots ?? (spec.scene ? [{ scene: spec.scene, duration: spec.duration, params: spec.params }] : []))
  .map((s, i) => {
    if (!s.scene) die(`shot ${i} needs "scene"`);
    if (!(s.duration > 0)) die(`shot ${i} needs a positive "duration"`);
    // Shots may live outside the spec folder (e.g. ../demo/scene.mjs), so address them by
    // encoded absolute path; the server only serves files inside the plugin or the project.
    const abs = path.resolve(PROJECT, s.scene);
    return { ...s, scene: '/__fs/' + encodeURIComponent(abs) };
  });
if (!shots.length) die('spec needs "shots" or "scene" + "duration"');
const DURATION = shots.reduce((sum, s) => sum + s.duration, 0);
const titles = (spec.titles ?? []).map((t) => {
  if (!(t.duration > 0)) die(`title "${t.text}" needs a positive duration`);
  return { template: 'lower-third', ...t };
});
const transition = spec.transition ?? { type: 'dip', duration: 0.5, color: '#000000' };

// ---- static + job server -------------------------------------------------
const MIME = {
  '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript',
  '.json': 'application/json', '.wav': 'audio/wav', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
};

function inside(root, file) {
  return file === root || file.startsWith(root + path.sep);
}

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost').pathname;
  if (url === '/__job.json') {
    res.setHeader('content-type', 'application/json');
    return res.end(JSON.stringify({ W, H, shots, titles, transition, spec }));
  }
  let file;
  if (url === '/' || url === '/runner.html') file = path.join(PLUGIN, 'runtime/runner.html');
  else if (url.startsWith('/__plugin/')) file = path.resolve(PLUGIN, url.slice('/__plugin/'.length));
  else if (url.startsWith('/__project/')) file = path.resolve(PROJECT, url.slice('/__project/'.length));
  else if (url.startsWith('/__fs/')) file = decodeURIComponent(url.slice('/__fs/'.length));
  if (!file || !(inside(PLUGIN, file) || inside(PROJECT, file)) || !existsSync(file)) {
    res.statusCode = 404;
    return res.end('not found');
  }
  res.setHeader('content-type', MIME[path.extname(file)] ?? 'application/octet-stream');
  createReadStream(file).pipe(res);
}

// ---- voiceover -------------------------------------------------------------
// Each cue is { start, text, engine?, voice?, options? } or { start, file }.
// Engines live in tools/voices.mjs. Synthesized clips are cached by engine+voice+text.
let autoEngine;
async function pickEngineCached() {
  if (!autoEngine) {
    try {
      autoEngine = await pickEngine();
    } catch (err) {
      die(err.message);
    }
    console.error(`voice: using "${autoEngine}"`);
  }
  return autoEngine;
}

async function resolveVoiceover() {
  const cues = spec.voiceover ?? [];
  const clips = [];
  for (const cue of cues) {
    const start = cue.start ?? 0;
    if (cue.file && !cue.text) {
      clips.push({ file: path.resolve(PROJECT, cue.file), start });
      continue;
    }
    if (!cue.text) die('voiceover cue needs "text" or "file"');
    let engine = cue.engine ?? spec.voice?.engine ?? 'auto';
    if (engine === 'auto') engine = await pickEngineCached();
    const voice = cue.voice ?? spec.voice?.voice;
    const options = { ...(spec.voice?.options ?? {}), ...(cue.options ?? {}) };
    if (!engines[engine]) die(`unknown voice engine "${engine}". Available: ${listEngines().join(', ')}`);
    await mkdir(CACHE, { recursive: true });
    const key = createHash('sha256').update(`${engine}|${voice}|${JSON.stringify(options)}|${cue.text}`).digest('hex').slice(0, 20);
    const file = path.join(CACHE, `${key}.wav`);
    if (!existsSync(file)) {
      try {
        await writeFile(file, await engines[engine]({ text: cue.text, voice, options }));
      } catch (err) {
        die(`voice engine "${engine}" failed: ${err.message}`);
      }
    }
    clips.push({ file, start });
  }
  return clips;
}

// ---- main ------------------------------------------------------------------
const server = createServer(serve);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const clips = NO_AUDIO ? [] : await resolveVoiceover();

const audioArgs = [];
const audioFilter = [];
clips.forEach((c, i) => {
  audioArgs.push('-i', c.file);
  const ms = Math.round(c.start * 1000);
  audioFilter.push(`[${i + 1}:a]adelay=${ms}|${ms},apad[a${i}]`);
});
if (clips.length) {
  const labels = clips.map((_, i) => `[a${i}]`).join('');
  // Mix, then clean up and level: remove rumble, and normalise loudness to a
  // broadcast-friendly -16 LUFS so speech sits at a consistent volume.
  audioFilter.push(
    `${labels}amix=inputs=${clips.length}:normalize=0:duration=longest,` +
    `highpass=f=80,loudnorm=I=-16:TP=-1.5:LRA=11[aout]`,
  );
}

await mkdir(path.dirname(OUT), { recursive: true });
const ffArgs = [
  '-y', '-loglevel', 'error',
  '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  ...audioArgs,
];
if (clips.length) ffArgs.push('-filter_complex', audioFilter.join(';'), '-map', '0:v', '-map', '[aout]', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2');
else ffArgs.push('-map', '0:v');
// H.264 + AAC in MP4, moov atom at the front so it streams and previews everywhere.
ffArgs.push(
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', String(spec.crf ?? 18), '-preset', 'medium',
  '-movflags', '+faststart', '-t', String(DURATION), OUT,
);

const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
const ffDone = once(ff, 'close');

const browser = await chromium.launch({
  executablePath: process.env.MOTION3D_CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => console.error('[scene error]', e.message));
await page.goto(`http://127.0.0.1:${port}/runner.html`);
await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 120000 });
const sceneError = await page.evaluate(() => window.__error);
if (sceneError) die(`scene failed to load:\n${sceneError}`);

const total = Math.round(DURATION * FPS);
for (let i = 0; i < total; i++) {
  const t = i / FPS;
  await page.evaluate((t) => window.__frame(t), t);
  const png = await page.screenshot({ type: 'png' });
  if (!ff.stdin.write(png)) await once(ff.stdin, 'drain');
  if (i % FPS === 0) process.stderr.write(`\rrendering ${i}/${total} frames`);
}
process.stderr.write(`\rrendering ${total}/${total} frames\n`);
ff.stdin.end();
const [code] = await ffDone;

await browser.close();
server.close();
if (code !== 0) die(`ffmpeg exited with code ${code}`);
console.log(`wrote ${OUT}`);
