// 用一段 16 kHz 单声道 WAV 实测中文听写模型（模拟 Freecode 听写 worker 的调用方式）。
// 用法：node test-transcribe.mjs <模型路径.gguf> <音频.wav> [语言=zh] [提示词]
// 例：  node test-transcribe.mjs "%APPDATA%\freecode-desktop\dictation\ff8f085a8fa2e5ccae0e849ef19ebc6dc18e608b-SenseVoiceSmall-Q4_K_M.gguf" sample.wav zh
// 说明：调用的是 Freecode 应用自带的 transcribe-cpp 模块（需要先安装 Freecode 桌面版）。
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const appDir = process.env.FREECODE_APP_DIR || path.join(process.env.LOCALAPPDATA || '', 'Programs', 'freecode', 'resources', 'app');
const modelPath = process.argv[2];
const wav = process.argv[3];
const language = process.argv[4] || 'zh';
const prompt = process.argv[5] || '';
if (!modelPath || !wav) {
  console.error('用法: node test-transcribe.mjs <模型路径.gguf> <音频.wav> [语言=zh] [提示词]');
  process.exit(1);
}

const { TranscribeModel } = await import(pathToFileURL(path.join(appDir, 'node_modules', 'transcribe-cpp', 'dist', 'index.js')).href);

function readPcm16k(file) {
  const buf = readFileSync(file);
  let offset = 12;
  let dataOffset = -1, dataLen = 0;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === 'data') { dataOffset = offset + 8; dataLen = size; break; }
    offset += 8 + size + (size % 2);
  }
  if (dataOffset < 0) throw new Error('WAV 中没有 data 块');
  const samples = new Float32Array(dataLen / 2);
  for (let i = 0; i < samples.length; i++) samples[i] = buf.readInt16LE(dataOffset + i * 2) / 32768;
  return samples;
}

const pcm = readPcm16k(wav);
console.log('audio seconds:', (pcm.length / 16000).toFixed(2));

const t0 = Date.now();
const model = await TranscribeModel.load(modelPath);
console.log('loaded in', Date.now() - t0, 'ms; arch=', model.arch, 'variant=', model.variant, 'backend=', model.backend);
console.log('languages includes zh:', model.capabilities.languages.includes('zh'), '| supports languageDetect:', model.capabilities.supportsLanguageDetect);
try {
  const opts = { language, task: 'transcribe' };
  if (prompt) opts.prompt = prompt;
  const t1 = Date.now();
  const result = await model.transcribe(pcm, opts);
  console.log('transcribe ms:', Date.now() - t1, '| language:', result.language);
  console.log('TEXT:', JSON.stringify(result.text));
} finally {
  model.dispose();
}
