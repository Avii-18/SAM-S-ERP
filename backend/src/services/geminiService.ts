import { GoogleGenAI } from '@google/genai';
import { ENV } from '../config/env.ts';

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

let cachedAudioClient: GoogleGenAI | null = null;
let cachedAudioKey = '';

function resolveGeminiApiKey(): string {
  const apiKey = ENV.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return '';
  }
  return apiKey;
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) return null;
  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

// Audio transcription and TTS require v1beta (SDK 3.0+ defaults to v1).
export function getGeminiAudioClient(): GoogleGenAI | null {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) return null;
  if (!cachedAudioClient || cachedAudioKey !== apiKey) {
    cachedAudioKey = apiKey;
    cachedAudioClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAudioClient;
}

