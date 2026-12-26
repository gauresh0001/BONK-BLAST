import type {
  NetWorldSnapshot,
  PlayerInputState,
  PlayerLoadout,
  RoomSettings,
  RoomState,
} from './types';

export interface LanInfo {
  addresses: string[];
  port: number;
  activeRooms: number;
  transport: string;
}

export async function fetchLanInfo(): Promise<LanInfo | null> {
  try {
    const res = await fetch('/api/lan-info');
    if (!res.ok) return null;
    return (await res.json()) as LanInfo;
  } catch {
    return null;
  }
}

type Listener = {
  onStatus?: (connected: boolean, error?: string) => void;
  onRoom?: (room: RoomState | null, notice?: string) => void;
  onMatchStart?: (room: RoomState, seed: number) => void;
  onRemoteInput?: (playerId: string, input: PlayerInputState, seq: number) => void;
  onWorldSnapshot?: (snapshot: NetWorldSnapshot) => void;
  onGameEvent?: (eventName: string, payload: unknown, eventId: string) => void;
  onEmote?: (playerId: string, emoteId: string) => void;
};

class MultiplayerManagerClass {
  private ws: WebSocket | null = null;
  private customHostUrl: string | null = null;
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private connectPromise: Promise<void> | null = null;
  private listeners = new Set<Listener>();
  private seenEventIds = new Set<string>();

  playerId = '';
  connected = false;
  room: RoomState | null = null;

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private getWsUrl(overrideHost?: string): string {
    if (overrideHost && overrideHost.trim()) {
      const cleaned = overrideHost.trim().replace(/\/+$/, '');
      if (cleaned.startsWith('ws://') || cleaned.startsWith('wss://')) {
        return cleaned.endsWith('/ws') ? cleaned : `${cleaned}/ws`;
      }
      if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
        return cleaned.replace(/^http/, 'ws') + '/ws';
      }
      return `ws://${cleaned}/ws`;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  async connect(overrideHost?: string): Promise<void> {
    if (overrideHost !== undefined) {
      const next = overrideHost.trim() || null;
      if (next !== this.customHostUrl) {
        this.customHostUrl = next;
        this.disconnectSocketOnly();
      }
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) return;
    if (this.connectPromise) return this.connectPromise;

    this.connectPromise = new Promise<void>((resolve, reject) => {
      const url = this.getWsUrl(this.customHostUrl || undefined);
      let settled = false;
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch (err) {
        this.connectPromise = null;
        reject(new Error(`Unable to open WebSocket to ${url}`));
        return;
      }

      this.ws = ws;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.connectPromise = null;
          ws.close();
          reject(new Error(`Connection timed out (${url}). Check Wi-Fi / host address.`));
        }
      }, 6500);

      ws.onopen = () => {
        window.clearTimeout(timeout);
        this.connected = true;
        this.connectPromise = null;
        this.startPing();
        this.listeners.forEach((l) => l.onStatus?.(true));
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }
        this.handleMessage(msg);
      };

      ws.onclose = () => {
        window.clearTimeout(timeout);
        this.stopPing();
        const wasConnected = this.connected;
        this.connected = false;
        this.connectPromise = null;
        if (!settled) {
          settled = true;
          reject(new Error(`Disconnected from host (${url}).`));
        } else if (wasConnected) {
          this.listeners.forEach((l) => l.onStatus?.(false, 'Disconnected from LAN host.'));
        }
      };

      ws.onerror = () => {
        window.clearTimeout(timeout);
        this.connected = false;
        this.connectPromise = null;
        if (!settled) {
          settled = true;
          reject(new Error(`Could not reach host server at ${url}.`));
        }
        this.listeners.forEach((l) => l.onStatus?.(false, 'Connection error. Verify host IP and Wi-Fi.'));
      };
    });

    return this.connectPromise;
  }

  private handleMessage(msg: Record<string, unknown>) {
    const type = String(msg.type || '');
    if (type === 'welcome') {
      this.playerId = String(msg.playerId || '');
      return;
    }
    if (type === 'room:joined') {
      this.playerId = String(msg.playerId || this.playerId);
      this.room = msg.room as RoomState;
      this.listeners.forEach((l) => l.onRoom?.(this.room));
      return;
    }
    if (type === 'room:state') {
      this.room = msg.room as RoomState;
      const notice = typeof msg.notice === 'string' ? msg.notice : undefined;
      this.listeners.forEach((l) => l.onRoom?.(this.room, notice));
      return;
    }
    if (type === 'room:left') {
      this.room = null;
      this.listeners.forEach((l) => l.onRoom?.(null));
      return;
    }
    if (type === 'room:started') {
      this.room = msg.room as RoomState;
      this.seenEventIds.clear();
      this.listeners.forEach((l) => l.onMatchStart?.(this.room!, Number(msg.seed) || 1));
      return;
    }
    if (type === 'game:input') {
      this.listeners.forEach((l) =>
        l.onRemoteInput?.(String(msg.playerId), msg.input as PlayerInputState, Number(msg.seq) || 0)
      );
      return;
    }
    if (type === 'game:state') {
      this.listeners.forEach((l) => l.onWorldSnapshot?.(msg.snapshot as NetWorldSnapshot));
      return;
    }
    if (type === 'game:event') {
      const id = String(msg.eventId || '');
      if (id && this.seenEventIds.has(id)) return;
      if (id) {
        this.seenEventIds.add(id);
        if (this.seenEventIds.size > 400) {
          const first = this.seenEventIds.values().next().value;
          if (first) this.seenEventIds.delete(first);
        }
      }
      this.listeners.forEach((l) => l.onGameEvent?.(String(msg.eventName), msg.payload, id));
      return;
    }
    if (type === 'game:emote') {
      this.listeners.forEach((l) => l.onEmote?.(String(msg.playerId), String(msg.emoteId)));
      return;
    }
    if (type === 'error') {
      this.listeners.forEach((l) => l.onStatus?.(this.connected, String(msg.message || 'Server error.')));
    }
  }

  private startPing() {
    this.stopPing();
    this.pingTimer = window.setInterval(() => {
      this.send({ type: 'ping' });
    }, 10000);
  }

  private stopPing() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private disconnectSocketOnly() {
    this.stopPing();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    this.connected = false;
  }

  send(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch {
        // Ignore
      }
    }
  }

  async createRoom(name: string, loadout: PlayerLoadout, settings: RoomSettings, overrideHost?: string) {
    await this.connect(overrideHost);
    this.send({ type: 'room:create', name, loadout, settings });
  }

  async joinRoom(code: string, name: string, loadout: PlayerLoadout, overrideHost?: string) {
    await this.connect(overrideHost);
    this.send({ type: 'room:join', code: code.toUpperCase().trim(), name, loadout });
  }

  updateRoomSettings(settings: Partial<RoomSettings>) {
    this.send({ type: 'room:update', settings });
  }

  setReady(ready: boolean) {
    this.send({ type: 'room:ready', ready });
  }

  updateCharacter(name: string, loadout: PlayerLoadout) {
    this.send({ type: 'room:character', name, loadout });
  }

  startMatch(override?: { modeId?: string; arenaId?: string; round?: number; seed?: number }) {
    this.send({ type: 'room:start', ...override });
  }

  returnToLobby() {
    this.send({ type: 'room:return_lobby' });
  }

  leaveRoom() {
    this.send({ type: 'room:leave' });
    this.room = null;
    this.listeners.forEach((l) => l.onRoom?.(null));
  }

  sendInput(input: PlayerInputState, seq: number) {
    this.send({ type: 'game:input', input, seq });
  }

  sendWorldSnapshot(snapshot: NetWorldSnapshot) {
    this.send({ type: 'game:state', snapshot });
  }

  sendGameEvent(
    eventName: string,
    payload: unknown,
    standings?: Array<{ id: string; score: number; playlistDelta?: number; wonRound?: boolean; kos?: number }>
  ) {
    const eventId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    this.send({ type: 'game:event', eventName, payload, eventId, standings });
  }

  sendEmote(emoteId: string) {
    this.send({ type: 'game:emote', emoteId });
  }
}

export const MultiplayerManager = new MultiplayerManagerClass();
