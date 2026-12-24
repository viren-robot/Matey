// Voice engines for motion3d. Each engine turns { text, voice, options } into
// a WAV buffer. Pick one per cue with "engine" (or set spec.voice.engine).
//
//   openai      OpenAI TTS            needs OPENAI_API_KEY
//   elevenlabs  ElevenLabs TTS        needs ELEVENLABS_API_KEY (voice = voice_id)
//   piper       Piper (local, neural) needs `piper` on PATH and a model file
//                                     (voice = path to .onnx model)
//   espeak      espeak-ng (local)     needs `espeak-ng` on PATH
//   say         macOS say (local)     needs `say` and `afconvert` on PATH
//   file        your own audio        cue has "file": path to WAV/MP3/M4A
//
// Add an engine by adding an entry to `engines` that returns a WAV Buffer.

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFile, readFile, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const run = promisify(execFile);

async function which(bin) {
  try {
    await run('which', [bin]);
    return true;
  } catch {
    return false;
  }
}

async function toWav(inputPath) {
  const out = inputPath.replace(/\.[^.]+$/, '') + '.conv.wav';
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', inputPath, '-ar', '44100', '-ac', '1', out]);
  const buf = await readFile(out);
  await rm(out, { force: true });
  return buf;
}

export const engines = {
  async openai({ text, voice = 'alloy' }) {
    const key = process.env.OPENAI_API_KEY;
    if (!key) throw new Error('OPENAI_API_KEY is not set');
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_TTS_MODEL ?? 'tts-1',
        voice,
        input: text,
        response_format: 'wav',
      }),
    });
    if (!res.ok) throw new Error(`openai TTS ${res.status}: ${await res.text()}`);
    return Buffer.from(await res.arrayBuffer());
  },

  async elevenlabs({ text, voice, options = {} }) {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) throw new Error('ELEVENLABS_API_KEY is not set');
    if (!voice) throw new Error('elevenlabs needs a voice id');
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=pcm_44100`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/wav' },
      body: JSON.stringify({ text, model_id: options.model ?? 'eleven_multilingual_v2' }),
    });
    if (!res.ok) throw new Error(`elevenlabs ${res.status}: ${await res.text()}`);
    // pcm_44100 is raw 16-bit mono; wrap it in a WAV header via ffmpeg.
    const dir = await mkdtemp(path.join(tmpdir(), 'm3d-el-'));
    const raw = path.join(dir, 'in.pcm');
    await writeFile(raw, Buffer.from(await res.arrayBuffer()));
    const outWav = path.join(dir, 'out.wav');
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', '44100', '-ac', '1', '-i', raw, outWav]);
    const buf = await readFile(outWav);
    await rm(dir, { recursive: true, force: true });
    return buf;
  },

  async piper({ text, voice, options = {} }) {
    if (!(await which('piper'))) throw new Error('piper not found on PATH');
    voice = voice || process.env.MOTION3D_PIPER_MODEL;
    if (!voice || !existsSync(voice)) throw new Error('piper needs a .onnx model: set MOTION3D_PIPER_MODEL or spec voice.voice');
    const dir = await mkdtemp(path.join(tmpdir(), 'm3d-piper-'));
    const out = path.join(dir, 'out.wav');
    const child = execFile('piper', ['--model', voice, '--output_file', out, ...(options.speaker ? ['--speaker', String(options.speaker)] : [])]);
    child.stdin.end(text);
    await new Promise((resolve, reject) => child.on('close', (c) => (c === 0 ? resolve() : reject(new Error(`piper exit ${c}`)))));
    const buf = await readFile(out);
    await rm(dir, { recursive: true, force: true });
    return buf;
  },

  async espeak({ text, voice = 'en-us', options = {} }) {
    if (!(await which('espeak-ng'))) throw new Error('espeak-ng not found on PATH');
    const dir = await mkdtemp(path.join(tmpdir(), 'm3d-espeak-'));
    const out = path.join(dir, 'out.wav');
    await run('espeak-ng', ['-v', voice, '-s', String(options.speed ?? 160), '-w', out, text]);
    const buf = await readFile(out);
    await rm(dir, { recursive: true, force: true });
    return buf;
  },

  async say({ text, voice, options = {} }) {
    if (!(await which('say'))) throw new Error('say (macOS) not found on PATH');
    const dir = await mkdtemp(path.join(tmpdir(), 'm3d-say-'));
    const aiff = path.join(dir, 'out.aiff');
    const args = ['-o', aiff, ...(voice ? ['-v', voice] : []), ...(options.rate ? ['-r', String(options.rate)] : []), text];
    await run('say', args);
    const buf = await toWav(aiff);
    await rm(dir, { recursive: true, force: true });
    return buf;
  },

  async file({ file }) {
    const buf = await readFile(file);
    if (path.extname(file).toLowerCase() === '.wav') return buf;
    const dir = await mkdtemp(path.join(tmpdir(), 'm3d-file-'));
    const copy = path.join(dir, path.basename(file));
    await writeFile(copy, buf);
    const wav = await toWav(copy);
    await rm(dir, { recursive: true, force: true });
    return wav;
  },
};

export function listEngines() {
  return Object.keys(engines);
}

// Pick the best engine that is actually usable here: keyed cloud engines first,
// then local ones. Used when a spec says engine "auto".
export async function pickEngine() {
  if (process.env.OPENAI_API_KEY) return 'openai';
  if (process.env.ELEVENLABS_API_KEY) return 'elevenlabs';
  if (process.env.MOTION3D_PIPER_MODEL && (await which('piper'))) return 'piper';
  if (await which('espeak-ng')) return 'espeak';
  if (await which('say')) return 'say';
  throw new Error('no voice engine available: set OPENAI_API_KEY or ELEVENLABS_API_KEY, install espeak-ng, or use a "file" cue');
}
