import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  setDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { firebaseConfig, isFirebaseConfigured } from '../config/firebaseConfig';
import type {
  FloatingReaction,
  Player,
  PlayerProgress,
  RoomStateSnapshot,
  SyncBackendStatus,
} from '../types/game';

interface SyncCallbacks {
  onState: (snapshot: RoomStateSnapshot) => void;
  onReaction: (reaction: FloatingReaction) => void;
  onStatusChange: (status: SyncBackendStatus) => void;
  onError?: (message: string) => void;
}

export class RoomSyncClient {
  private ws: WebSocket | null = null;
  private bc: BroadcastChannel | null = null;
  private firestoreDb: Firestore | null = null;
  private firestoreUnsub: Unsubscribe | null = null;
  private hostToken: string | null = null;
  private roomCode: string | null = null;
  private status: SyncBackendStatus = 'local';
  private callbacks: SyncCallbacks;
  private localRoomKey = (code: string) => `silang_ngakak_room_${code}`;

  constructor(callbacks: SyncCallbacks) {
    this.callbacks = callbacks;
    if (isFirebaseConfigured()) {
      try {
        const existing = getApps();
        const app: FirebaseApp = existing.length > 0 ? existing[0] : initializeApp(firebaseConfig);
        this.firestoreDb = getFirestore(app);
        this.setStatus('firebase');
      } catch {
        this.firestoreDb = null;
        this.setStatus('local');
      }
    }
  }

  private setStatus(next: SyncBackendStatus) {
    this.status = next;
    this.callbacks.onStatusChange(next);
  }

  public getStatus(): SyncBackendStatus {
    return this.status;
  }

  private connectWebSocket(): Promise<WebSocket | null> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined') {
        resolve(null);
        return;
      }
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        resolve(this.ws);
        return;
      }

      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
        const timeout = window.setTimeout(() => {
          try {
            ws.close();
          } catch {
            // ignore
          }
          resolve(null);
        }, 2500);

        ws.onopen = () => {
          window.clearTimeout(timeout);
          this.ws = ws;
          this.setStatus('websocket');
          resolve(ws);
        };

        ws.onerror = () => {
          window.clearTimeout(timeout);
          resolve(null);
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
            if (msg.type === 'room:created') {
              this.hostToken = typeof msg.hostToken === 'string' ? msg.hostToken : null;
              if (msg.snapshot) this.callbacks.onState(msg.snapshot as RoomStateSnapshot);
            } else if (msg.type === 'room:joined' || msg.type === 'room:state') {
              if (msg.snapshot) this.callbacks.onState(msg.snapshot as RoomStateSnapshot);
            } else if (msg.type === 'room:reaction' && msg.reaction) {
              this.callbacks.onReaction(msg.reaction as FloatingReaction);
            } else if (msg.type === 'room:error' && typeof msg.message === 'string') {
              this.callbacks.onError?.(msg.message);
            }
          } catch {
            // Ignore malformed messages
          }
        };

        ws.onclose = () => {
          if (this.status === 'websocket') {
            this.setStatus('local');
          }
        };
      } catch {
        resolve(null);
      }
    });
  }

  private attachBroadcastChannel(code: string) {
    if (this.bc) {
      this.bc.close();
      this.bc = null;
    }
    if (typeof BroadcastChannel === 'undefined') return;
    this.bc = new BroadcastChannel(`silang-ngakak-${code}`);
    this.bc.onmessage = (event) => {
      const msg = event.data as Record<string, unknown> | null;
      if (!msg) return;
      if (msg.type === 'state' && msg.snapshot) {
        this.callbacks.onState(msg.snapshot as RoomStateSnapshot);
      } else if (msg.type === 'reaction' && msg.reaction) {
        this.callbacks.onReaction(msg.reaction as FloatingReaction);
      }
    };
  }

  public async createRoom(snapshot: RoomStateSnapshot, hostPlayerId: string): Promise<void> {
    this.roomCode = snapshot.roomCode;
    this.attachBroadcastChannel(snapshot.roomCode);

    // 1. Firebase Firestore mode if configured
    if (this.firestoreDb) {
      try {
        const roomRef = doc(this.firestoreDb, 'silang_rooms', snapshot.roomCode);
        await setDoc(roomRef, snapshot);
        this.firestoreUnsub?.();
        this.firestoreUnsub = onSnapshot(roomRef, (snap) => {
          if (snap.exists()) {
            this.callbacks.onState(snap.data() as RoomStateSnapshot);
          }
        });
        this.setStatus('firebase');
        return;
      } catch {
        // Fallback to WebSocket / Local if Firestore rules block or offline
      }
    }

    // 2. WebSocket server sync (real multi-device)
    const ws = await this.connectWebSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'room:create', snapshot, playerId: hostPlayerId }));
    } else {
      this.setStatus('local');
    }

    // 3. Persist local tab-sync copy
    try {
      localStorage.setItem(this.localRoomKey(snapshot.roomCode), JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
  }

  public async joinRoom(roomCode: string, player: Player): Promise<{ ok: boolean; snapshot?: RoomStateSnapshot; error?: string }> {
    const code = roomCode.toUpperCase();
    this.roomCode = code;
    this.attachBroadcastChannel(code);

    // 1. Firebase Firestore
    if (this.firestoreDb) {
      try {
        const roomRef = doc(this.firestoreDb, 'silang_rooms', code);
        const snap = await getDoc(roomRef);
        if (snap.exists()) {
          const data = snap.data() as RoomStateSnapshot;
          const exists = data.players.some((p) => p.id === player.id);
          const next: RoomStateSnapshot = exists
            ? data
            : { ...data, players: [...data.players, player], updatedAt: Date.now() };
          await setDoc(roomRef, next);
          this.firestoreUnsub?.();
          this.firestoreUnsub = onSnapshot(roomRef, (docSnap) => {
            if (docSnap.exists()) {
              this.callbacks.onState(docSnap.data() as RoomStateSnapshot);
            }
          });
          this.setStatus('firebase');
          return { ok: true, snapshot: next };
        }
      } catch {
        // Fall through
      }
    }

    // 2. WebSocket multi-device room
    const ws = await this.connectWebSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      const wsResult = await new Promise<{ ok: boolean; snapshot?: RoomStateSnapshot; error?: string }>((resolve) => {
        const timer = window.setTimeout(() => resolve({ ok: false, error: 'Room tidak merespons.' }), 2000);
        const handleMsg = (event: MessageEvent) => {
          try {
            const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
            if (msg.type === 'room:joined') {
              window.clearTimeout(timer);
              ws.removeEventListener('message', handleMsg);
              resolve({ ok: true, snapshot: msg.snapshot as RoomStateSnapshot });
            } else if (msg.type === 'room:error') {
              window.clearTimeout(timer);
              ws.removeEventListener('message', handleMsg);
              resolve({ ok: false, error: String(msg.message || 'Room tidak ditemukan.') });
            }
          } catch {
            // ignore
          }
        };
        ws.addEventListener('message', handleMsg);
        ws.send(JSON.stringify({ type: 'room:join', roomCode: code, player }));
      });
      if (wsResult.ok) return wsResult;
    }

    // 3. Same-browser BroadcastChannel + localStorage fallback
    try {
      const stored = localStorage.getItem(this.localRoomKey(code));
      if (stored) {
        const data = JSON.parse(stored) as RoomStateSnapshot;
        const exists = data.players.some((p) => p.id === player.id);
        const next: RoomStateSnapshot = exists
          ? data
          : { ...data, players: [...data.players, player], updatedAt: Date.now() };
        localStorage.setItem(this.localRoomKey(code), JSON.stringify(next));
        this.bc?.postMessage({ type: 'state', snapshot: next });
        this.setStatus('local');
        return { ok: true, snapshot: next };
      }
    } catch {
      // ignore
    }

    return {
      ok: false,
      error: `Kode room "${code}" tidak ditemukan. Pastikan Host sudah membuat room atau coba Main Cepat!`,
    };
  }

  public syncHostState(snapshot: RoomStateSnapshot) {
    if (this.firestoreDb && this.roomCode) {
      const roomRef = doc(this.firestoreDb, 'silang_rooms', this.roomCode);
      void setDoc(roomRef, snapshot).catch(() => {});
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.hostToken) {
      this.ws.send(
        JSON.stringify({
          type: 'room:sync_state',
          hostToken: this.hostToken,
          snapshot,
        }),
      );
    }
    try {
      localStorage.setItem(this.localRoomKey(snapshot.roomCode), JSON.stringify(snapshot));
    } catch {
      // ignore
    }
    this.bc?.postMessage({ type: 'state', snapshot });
  }

  public sendPlayerProgress(progress: PlayerProgress) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:player_update', progress }));
    }
  }

  public sendVote(targetPlayerId: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:vote', targetPlayerId }));
    }
  }

  public sendReaction(emoji: string, senderName: string): FloatingReaction {
    const reaction: FloatingReaction = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      emoji,
      senderName,
      xPercent: 12 + Math.floor(Math.random() * 76),
      createdAt: Date.now(),
    };
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:reaction', emoji, senderName }));
    } else {
      this.callbacks.onReaction(reaction);
    }
    this.bc?.postMessage({ type: 'reaction', reaction });
    return reaction;
  }

  public disconnect() {
    this.firestoreUnsub?.();
    this.firestoreUnsub = null;
    if (this.bc) {
      this.bc.close();
      this.bc = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
