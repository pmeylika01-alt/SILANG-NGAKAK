import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';
import {
  buildCrosswordRoundFromCandidates,
  sanitizeLetter,
  sanitizeNickname,
  sanitizePlesetanInput,
  sanitizeRoomCode,
} from './src/game/crosswordEngine.ts';
import type {
  CandidateWordInput,
  RoomStateSnapshot,
  ThemeCategory,
} from './src/types/game.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Single source of truth for active Gemini model names
export const AI_MODEL_CONFIG = {
  text: 'gemini-helium',
} as const;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

// Lightweight per-IP rate limiter for AI endpoints
const aiRateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkAiRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = aiRateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    aiRateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 30) return false;
  entry.count += 1;
  return true;
}

const VALID_THEMES = new Set<ThemeCategory>(['random', 'kuliner', 'benda_rumah', 'tongkrongan']);

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('AI_TIMEOUT')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// --- Authoritative In-Memory WebSocket Rooms ---
interface WsClientMeta {
  ws: WebSocket;
  roomCode: string | null;
  playerId: string | null;
  isHost: boolean;
  reactionTimestamps: number[];
}

interface ServerRoomRecord {
  roomCode: string;
  hostToken: string;
  snapshot: RoomStateSnapshot;
  clients: Set<WsClientMeta>;
  updatedAt: number;
}

const rooms = new Map<string, ServerRoomRecord>();

function broadcastRoom(room: ServerRoomRecord, payload: unknown, exclude?: WsClientMeta) {
  const encoded = JSON.stringify(payload);
  for (const client of room.clients) {
    if (client === exclude) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(encoded);
    }
  }
}

function cleanupStaleRooms() {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [code, room] of rooms.entries()) {
    if (room.clients.size === 0 && room.updatedAt < cutoff) {
      rooms.delete(code);
    }
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(getAiClient()),
      model: AI_MODEL_CONFIG.text,
    });
  });

  // 1. AI Structured Output: Generate New Indonesian Crossword Round
  app.post('/api/ai/generate-round', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkAiRateLimit(ip)) {
      res.status(429).json({ error: 'Terlalu banyak permintaan AI. Tunggu sebentar ya!' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key belum aktif di server. Menggunakan bank soal cadangan.',
        fallbackRecommended: true,
      });
      return;
    }

    const rawTheme = typeof req.body?.theme === 'string' ? req.body.theme : 'random';
    const category: ThemeCategory = VALID_THEMES.has(rawTheme as ThemeCategory)
      ? (rawTheme as ThemeCategory)
      : 'random';
    const roundNumber = Math.max(1, Math.min(10, Number(req.body?.roundNumber) || 1));

    const themePromptMap: Record<ThemeCategory, string> = {
      random: 'kehidupan sehari-hari di Indonesia yang kocak (jajanan, kamar kos, hewan absurd, atau tongkrongan)',
      kuliner: 'kuliner kaki lima & jajanan Indonesia sehari-hari',
      benda_rumah: 'benda kamar kos & perabotan rumah tangga Indonesia',
      tongkrongan: 'aktivitas tongkrongan, kantor, sekolah, cuaca, dan humor receh Indonesia',
    };

    const prompt = `Buat 1 ronde game TTS mini lucu berbahasa Indonesia bertema ${themePromptMap[category]}.
Berikan 7 kandidat kata benda/aktivitas populer berbahasa Indonesia (PANJANG 4 sampai 6 HURUF SAJA, HANYA HURUF A-Z TANPA SPASI, pilih kata-kata yang banyak berbagi huruf vokal A/I/U/E/O dan konsonan umum agar mudah disilangkan di grid 7x7).
Setiap kata wajib punya:
- answer: kata huruf besar 4-6 huruf tanpa spasi
- hint: kisi-kisi tebakan santai, ramah, jenaka (maks 18 kata, JANGAN sebutkan jawabannya)
- visualPrompt: deskripsi visual kartun lucu berbahasa Inggris tanpa teks sama sekali
- emojiFallback: tepat 3 emoji yang lucu mewakili kata itu
- funnyAngleHint: pertanyaan/sudut pandang kocak 1 kalimat untuk pemicu jawaban plesetan pemain.
Aman untuk semua umur, tanpa SARA atau kata kasar.`;

    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: AI_MODEL_CONFIG.text,
          input: prompt,
          system_instruction:
            'Kamu adalah pembuat soal party game TTS Indonesia yang jenaka, ramah, santai, dan kreatif. Balas HANYA JSON valid sesuai skema.',
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                theme: { type: 'string' },
                words: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      answer: { type: 'string' },
                      hint: { type: 'string' },
                      visualPrompt: { type: 'string' },
                      emojiFallback: {
                        type: 'array',
                        items: { type: 'string' },
                      },
                      funnyAngleHint: { type: 'string' },
                    },
                    required: ['answer', 'hint', 'visualPrompt', 'emojiFallback', 'funnyAngleHint'],
                  },
                },
              },
              required: ['theme', 'words'],
            },
          },
        }),
        9500,
      );

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
        theme?: string;
        words?: Array<{
          answer?: string;
          hint?: string;
          visualPrompt?: string;
          emojiFallback?: string[];
          funnyAngleHint?: string;
        }>;
      };

      const candidates: CandidateWordInput[] = (parsed.words ?? []).map((w) => {
        const emojis = Array.isArray(w.emojiFallback) ? w.emojiFallback.slice(0, 3) : [];
        while (emojis.length < 3) emojis.push('✨');
        return {
          answer: String(w.answer ?? '').toUpperCase().replace(/[^A-Z]/g, ''),
          hint: sanitizePlesetanInput(String(w.hint ?? '')).slice(0, 140),
          visualPrompt: String(w.visualPrompt ?? '').slice(0, 260),
          emojiFallback: [emojis[0], emojis[1], emojis[2]],
          funnyAngleHint: sanitizePlesetanInput(String(w.funnyAngleHint ?? '')).slice(0, 120),
        };
      });

      const round = buildCrosswordRoundFromCandidates({
        roundNumber,
        theme: sanitizePlesetanInput(parsed.theme || 'Ronde Kejutan AI').slice(0, 48),
        category,
        candidates,
        gridSize: 7,
        aiGenerated: true,
      });

      if (!round) {
        res.status(422).json({
          error: 'Susunan silang AI belum memenuhi syarat persilangan minimal 3 kata.',
          fallbackRecommended: true,
        });
        return;
      }

      res.json({ round });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal membuat ronde AI';
      res.status(502).json({ error: message, fallbackRecommended: true });
    }
  });

  // 2. AI Structured Output: Host Ngakak Evaluator & Roaster
  app.post('/api/ai/evaluate-plesetan', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkAiRateLimit(ip)) {
      res.status(429).json({ error: 'Terlalu banyak permintaan evaluasi AI.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key belum aktif di server.',
        fallbackRecommended: true,
      });
      return;
    }

    const theme = sanitizePlesetanInput(String(req.body?.theme ?? 'TTS Ngakak'));
    const starredAnswer = String(req.body?.starredAnswer ?? '')
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 12);
    const hint = sanitizePlesetanInput(String(req.body?.hint ?? ''));
    const funnyAngleHint = sanitizePlesetanInput(String(req.body?.funnyAngleHint ?? ''));

    const rawSubs = Array.isArray(req.body?.submissions) ? req.body.submissions.slice(0, 8) : [];
    const submissions = rawSubs
      .map((s: Record<string, unknown>) => ({
        playerId: String(s?.playerId ?? '').slice(0, 40),
        playerName: sanitizeNickname(String(s?.playerName ?? 'Pemain')),
        text: sanitizePlesetanInput(String(s?.text ?? '')),
      }))
      .filter((s: { playerId: string; text: string }) => s.playerId && s.text);

    if (submissions.length === 0) {
      res.status(400).json({ error: 'Tidak ada jawaban plesetan untuk dinilai.' });
      return;
    }

    const prompt = `Kamu adalah "Host Ngakak", host party game Indonesia yang heboh, ramah, santai, dan suka roasting sopan (tanpa SARA, tanpa menghina fisik, aman untuk semua umur).
Konteks Gambar Bintang:
- Tema Ronde: ${theme}
- Jawaban Resmi TTS: ${starredAnswer}
- Kisi-kisi: ${hint}
- Sudut pandang kocak: ${funnyAngleHint}

Daftar jawaban plesetan pemain:
${submissions.map((s: { playerId: string; playerName: string; text: string }) => `- playerId="${s.playerId}", nama="${s.playerName}": "${s.text}"`).join('\n')}

Nilai setiap jawaban:
- humorScore: integer 0 sampai 30 (seberapa lucu/receh/kreatif)
- relevanceScore: integer 0 sampai 20 (seberapa nyambung dengan gambar/kisi-kisi; jawaban ngawur tak nyambung dapat kecil 2-7)
- comment: komentar/roasting lucu 1 kalimat singkat bahasa Indonesia santai (maks 18 kata).`;

    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: AI_MODEL_CONFIG.text,
          input: prompt,
          system_instruction:
            'Kamu adalah Host Ngakak, pembawa acara party game TTS Indonesia yang super seru dan jenaka. Balas HANYA JSON valid.',
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                hostOpeningLine: { type: 'string' },
                evaluations: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      playerId: { type: 'string' },
                      humorScore: { type: 'integer' },
                      relevanceScore: { type: 'integer' },
                      comment: { type: 'string' },
                    },
                    required: ['playerId', 'humorScore', 'relevanceScore', 'comment'],
                  },
                },
                closingTransition: { type: 'string' },
              },
              required: ['hostOpeningLine', 'evaluations', 'closingTransition'],
            },
          },
        }),
        9500,
      );

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as {
        hostOpeningLine?: string;
        evaluations?: Array<{
          playerId?: string;
          humorScore?: number;
          relevanceScore?: number;
          comment?: string;
        }>;
        closingTransition?: string;
      };

      res.json({
        hostOpeningLine: sanitizePlesetanInput(parsed.hostOpeningLine || 'Saatnya bedah plesetan paling pecah!').slice(0, 140),
        evaluations: (parsed.evaluations ?? []).map((ev) => ({
          playerId: String(ev.playerId ?? ''),
          humorScore: Math.max(0, Math.min(30, Math.round(Number(ev.humorScore) || 15))),
          relevanceScore: Math.max(0, Math.min(20, Math.round(Number(ev.relevanceScore) || 10))),
          comment: sanitizePlesetanInput(String(ev.comment || 'Kocak banget, bikin senyum tipis!')).slice(0, 130),
        })),
        closingTransition: sanitizePlesetanInput(
          parsed.closingTransition || 'Siap-siap gas ke ronde berikutnya ya!',
        ).slice(0, 140),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghubungi AI Host';
      res.status(502).json({ error: message, fallbackRecommended: true });
    }
  });

  // 3. AI Structured Output: Receh Hint
  app.post('/api/ai/hint', async (req, res) => {
    const ip = req.ip || 'local';
    if (!checkAiRateLimit(ip)) {
      res.status(429).json({ error: 'Kebanyakan minta hint nih!' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'AI offline', fallbackRecommended: true });
      return;
    }

    const hint = sanitizePlesetanInput(String(req.body?.hint ?? ''));
    const pattern = String(req.body?.revealedPattern ?? '')
      .toUpperCase()
      .replace(/[^A-Z_ ]/g, '')
      .slice(0, 20);
    const funnyAngleHint = sanitizePlesetanInput(String(req.body?.funnyAngleHint ?? ''));

    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: AI_MODEL_CONFIG.text,
          input: `Berikan 1 kalimat petunjuk tambahan super receh dan ramah (maks 16 kata) untuk membantu pemain menebak kata TTS dengan pola "${pattern}", kisi-kisi "${hint}", dan angle "${funnyAngleHint}". JANGAN pernah sebutkan kata jawabannya secara langsung!`,
          system_instruction: 'Kamu adalah Host Ngakak. Beri petunjuk kocak dalam JSON.',
          generation_config: { thinking_level: 'minimal' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                hintText: { type: 'string' },
              },
              required: ['hintText'],
            },
          },
        }),
        7000,
      );

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as { hintText?: string };
      res.json({
        hintText: sanitizePlesetanInput(parsed.hintText || 'Fokus sama huruf yang kebuka, pasti langsung klik!').slice(0, 120),
      });
    } catch {
      res.status(502).json({ error: 'Hint AI gagal', fallbackRecommended: true });
    }
  });

  const httpServer = http.createServer(app);

  // Attach real-time WebSocket server for Multi-Device Rooms
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    const meta: WsClientMeta = {
      ws,
      roomCode: null,
      playerId: null,
      isHost: false,
      reactionTimestamps: [],
    };

    ws.on('message', (raw) => {
      try {
        const text = raw.toString();
        if (text.length > 64_000) return;
        const msg = JSON.parse(text) as Record<string, unknown>;
        const type = typeof msg.type === 'string' ? msg.type : '';

        if (type === 'room:create') {
          const snapshot = msg.snapshot as RoomStateSnapshot | undefined;
          if (!snapshot || typeof snapshot.roomCode !== 'string') return;
          const code = sanitizeRoomCode(snapshot.roomCode);
          if (code.length !== 4) return;
          const hostToken = crypto.randomBytes(16).toString('hex');
          const room: ServerRoomRecord = {
            roomCode: code,
            hostToken,
            snapshot: { ...snapshot, roomCode: code, updatedAt: Date.now() },
            clients: new Set([meta]),
            updatedAt: Date.now(),
          };
          rooms.set(code, room);
          meta.roomCode = code;
          meta.playerId = typeof msg.playerId === 'string' ? msg.playerId : null;
          meta.isHost = true;
          ws.send(JSON.stringify({ type: 'room:created', roomCode: code, hostToken, snapshot: room.snapshot }));
          return;
        }

        if (type === 'room:join') {
          const code = sanitizeRoomCode(String(msg.roomCode ?? ''));
          const room = rooms.get(code);
          if (!room) {
            ws.send(JSON.stringify({ type: 'room:error', message: `Room ${code} tidak ditemukan.` }));
            return;
          }
          const player = msg.player as RoomStateSnapshot['players'][number] | undefined;
          if (!player || !player.id || !player.name) return;

          meta.roomCode = code;
          meta.playerId = player.id;
          meta.isHost = false;
          room.clients.add(meta);

          const safePlayer = {
            ...player,
            name: sanitizeNickname(player.name) || 'Pemain',
            isHost: false,
            isBot: false,
          };

          const existingIdx = room.snapshot.players.findIndex((p) => p.id === safePlayer.id);
          if (existingIdx === -1 && room.snapshot.players.length < 12) {
            room.snapshot = {
              ...room.snapshot,
              players: [...room.snapshot.players, safePlayer],
              updatedAt: Date.now(),
            };
          }
          room.updatedAt = Date.now();
          ws.send(JSON.stringify({ type: 'room:joined', snapshot: room.snapshot }));
          broadcastRoom(room, { type: 'room:state', snapshot: room.snapshot }, meta);
          return;
        }

        if (type === 'room:sync_state') {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || !meta.isHost || msg.hostToken !== room.hostToken) return;
          const next = msg.snapshot as RoomStateSnapshot | undefined;
          if (!next) return;
          room.snapshot = { ...next, roomCode: room.roomCode, updatedAt: Date.now() };
          room.updatedAt = Date.now();
          broadcastRoom(room, { type: 'room:state', snapshot: room.snapshot }, meta);
          return;
        }

        if (type === 'room:player_update') {
          if (!meta.roomCode || !meta.playerId) return;
          const room = rooms.get(meta.roomCode);
          if (!room) return;
          const progress = msg.progress as RoomStateSnapshot['players'][number]['progress'] | undefined;
          if (!progress) return;
          const sanitizedProgress = {
            ...progress,
            plesetanText: sanitizePlesetanInput(String(progress.plesetanText || '')),
            hintsUsed: Math.max(0, Math.min(2, Number(progress.hintsUsed) || 0)),
          };
          room.snapshot = {
            ...room.snapshot,
            players: room.snapshot.players.map((p) =>
              p.id === meta.playerId ? { ...p, progress: sanitizedProgress } : p,
            ),
            updatedAt: Date.now(),
          };
          room.updatedAt = Date.now();
          broadcastRoom(room, { type: 'room:state', snapshot: room.snapshot });
          return;
        }

        if (type === 'room:vote') {
          if (!meta.roomCode || !meta.playerId) return;
          const room = rooms.get(meta.roomCode);
          if (!room || !room.snapshot.reviewData) return;
          const targetPlayerId = String(msg.targetPlayerId ?? '');
          if (!targetPlayerId || targetPlayerId === meta.playerId) return; // Block self-vote
          const voterId = meta.playerId;

          const updatedEvals = room.snapshot.reviewData.evaluations.map((ev) => {
            const withoutVoter = ev.votes.filter((id) => id !== voterId);
            if (ev.playerId === targetPlayerId) {
              return { ...ev, votes: [...withoutVoter, voterId] };
            }
            return { ...ev, votes: withoutVoter };
          });

          room.snapshot = {
            ...room.snapshot,
            reviewData: { ...room.snapshot.reviewData, evaluations: updatedEvals },
            updatedAt: Date.now(),
          };
          broadcastRoom(room, { type: 'room:state', snapshot: room.snapshot });
          return;
        }

        if (type === 'room:reaction') {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room) return;
          const now = Date.now();
          meta.reactionTimestamps = meta.reactionTimestamps.filter((t) => now - t < 1000);
          if (meta.reactionTimestamps.length >= 3) return; // Max 3 clicks/sec
          meta.reactionTimestamps.push(now);

          const allowed = new Set(['😂', '🤯', '🤡', '🔥', '👏', '🍅']);
          const emoji = typeof msg.emoji === 'string' && allowed.has(msg.emoji) ? msg.emoji : '😂';
          const senderName = sanitizeNickname(String(msg.senderName ?? 'Pemain')) || 'Pemain';
          broadcastRoom(room, {
            type: 'room:reaction',
            reaction: {
              id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
              emoji,
              senderName,
              xPercent: 12 + Math.floor(Math.random() * 76),
              createdAt: now,
            },
          });
          return;
        }

        // Guard unused import lint cleanly
        void sanitizeLetter;
      } catch {
        // Ignore malformed websocket frames safely
      }
    });

    ws.on('close', () => {
      if (meta.roomCode) {
        const room = rooms.get(meta.roomCode);
        if (room) {
          room.clients.delete(meta);
        }
      }
      cleanupStaleRooms();
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SILANG NGAKAK server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
