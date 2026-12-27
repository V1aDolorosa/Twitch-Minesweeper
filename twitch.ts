// One broadcaster, one read-only chat subscription. OAuth tokens live only in this tab.
const auth = "https://id.twitch.tv/oauth2/";
const api = "https://api.twitch.tv/helix/";
const endpoint = "wss://eventsub.wss.twitch.tv/ws";
const scope = "user:read:chat";
const encode = (arr: Uint8Array) =>
  btoa(String.fromCharCode(...arr))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
const nonce = () => encode(crypto.getRandomValues(new Uint8Array(32)));
export type Profile = { id: string; login: string; profile_image_url: string };
export type ViewerCommand = (name: string, cmd: string, key: string) => void;
export class ChatFilter {
  seen = new Set<string>();
  receive(event: any, channel: string, send: ViewerCommand) {
    const id = event?.message_id;
    if (
      !id ||
      event.broadcaster_user_id !== channel ||
      !event.chatter_user_id ||
      event.chatter_user_id === channel ||
      (event.source_broadcaster_user_id &&
        event.source_broadcaster_user_id !== channel) ||
      this.seen.has(id)
    )
      return;
    const command = String(event.message?.text).trim().toLowerCase();
    if (!["!play", "!leave", "!me"].includes(command)) return;
    this.seen.add(id);
    if (this.seen.size > 2000)
      this.seen.delete(this.seen.values().next().value!);
    send(
      event.chatter_user_name || event.chatter_user_login,
      command,
      "twitch:" + event.chatter_user_id,
    );
  }
}
export class Twitch {
  profile?: Profile;
  status = "Чат отключён";
  connected = false;
  private filter = new ChatFilter();
  private version = 0;
  private sockets = new Set<WebSocket>();
  private popup: Window | null = null;
  private cleanup = () => {};
  private token = "";
  private client = "";
  private hourly = 0;
  private retry = 0;
  private failures = 0;
  private update: () => void;
  private send: ViewerCommand;
  constructor(update: () => void, send: ViewerCommand) {
    this.update = update;
    this.send = send;
  }
  private report(s: string, connected = false) {
    this.status = s;
    this.connected = connected;
    this.update();
  }
  disconnect(message = "Чат отключён") {
    this.version++;
    this.cleanup();
    this.popup?.close();
    for (const ws of this.sockets) ws.close();
    this.sockets.clear();
    clearInterval(this.hourly);
    clearTimeout(this.retry);
    this.token = "";
    this.profile = undefined;
    this.failures = 0;
    this.report(message);
  }
  async connect(client: string) {
    this.disconnect();
    const version = this.version;
    this.client = client;
    const popup = (this.popup = window.open(
      "about:blank",
      "twitch-login",
      "popup,width=550,height=740",
    ));
    if (!popup) return this.report("Разреши всплывающие окна и повтори вход");
    this.report("Ожидаю разрешения Twitch…");
    const redirect_uri = location.origin + "/auth.html",
      state = nonce(),
      verifier = nonce();
    try {
      const challenge = encode(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(verifier),
          ),
        ),
      );
      if (version !== this.version) return;
      const listener = (e: MessageEvent) => {
        if (
          e.source !== popup ||
          e.origin !== location.origin ||
          e.data?.type !== "twitch" ||
          e.data.state !== state
        )
          return;
        this.cleanup();
        if (!e.data.code) return this.disconnect("Вход отменён");
        void this.login(
          version,
          new URLSearchParams({
            client_id: client,
            code: e.data.code,
            code_verifier: verifier,
            grant_type: "authorization_code",
            redirect_uri,
          }),
        );
      };
      window.addEventListener("message", listener);
      const timer = window.setInterval(() => {
        if (popup.closed) this.disconnect("Окно входа закрыто");
      }, 1000);
      this.cleanup = () => {
        clearInterval(timer);
        window.removeEventListener("message", listener);
      };
      popup.location.href =
        auth +
        "authorize?" +
        new URLSearchParams({
          client_id: client,
          redirect_uri,
          scope,
          state,
          response_type: "code",
          code_challenge: challenge,
          code_challenge_method: "S256",
        });
    } catch {
      this.disconnect("Не удалось начать вход. Открой игру на localhost.");
    }
  }
  private get headers() {
    return { "Client-Id": this.client, Authorization: "Bearer " + this.token };
  }
  private async validate() {
    const r = await fetch(auth + "validate", {
      headers: { Authorization: "OAuth " + this.token },
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw Error();
    const a = await r.json();
    if (a.client_id !== this.client || !a.scopes?.includes(scope) || !a.user_id)
      throw Error();
    return a.user_id;
  }
  private async login(v: number, body: URLSearchParams) {
    this.report("Подключаю канал…");
    try {
      const r = await fetch(auth + "token", {
        method: "POST",
        body,
        signal: AbortSignal.timeout(15000),
      });
      const result = await r.json();
      if (v !== this.version) return;
      if (!r.ok || !result.access_token) throw Error();
      this.token = result.access_token;
      const id = await this.validate();
      if (v !== this.version) return;
      const user = await fetch(api + "users", {
        headers: this.headers,
        signal: AbortSignal.timeout(12000),
      });
      const profile = (await user.json()).data?.[0];
      if (v !== this.version) return;
      if (!user.ok || profile?.id !== id) throw Error();
      this.profile = profile;
      this.hourly = window.setInterval(
        () =>
          this.validate().catch(() => {
            if (this.version === v) this.disconnect("Повтори вход в Twitch");
          }),
        3600000,
      );
      this.open(v);
    } catch {
      if (v === this.version)
        this.disconnect(
          "Ошибка входа. Проверь Client ID, адрес возврата и сеть.",
        );
    }
  }
  private open(v: number, url = endpoint, old?: WebSocket) {
    if (v !== this.version) return;
    const ws = new WebSocket(url);
    this.sockets.add(ws);
    let ttl = 15000,
      watchdog = window.setTimeout(() => ws.close(), ttl);
    const ready = () => {
      this.failures = 0;
      this.report("Чат подключён · " + this.profile!.login, true);
    };
    ws.onmessage = async (e) => {
      if (v !== this.version || !this.sockets.has(ws)) return;
      const { metadata, payload } = JSON.parse(e.data);
      const type = metadata.message_type,
        session = payload.session;
      if (type === "session_welcome")
        ttl = ((session.keepalive_timeout_seconds || 10) + 4) * 1000;
      clearTimeout(watchdog);
      watchdog = window.setTimeout(() => ws.close(), ttl);
      if (type === "session_welcome") {
        if (old) {
          this.sockets.delete(old);
          old.close();
          ready();
          return;
        }
        const id = this.profile!.id;
        try {
          const r = await fetch(api + "eventsub/subscriptions", {
            method: "POST",
            signal: AbortSignal.timeout(9500),
            headers: { ...this.headers, "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "channel.chat.message",
              version: "1",
              condition: { broadcaster_user_id: id, user_id: id },
              transport: { method: "websocket", session_id: session.id },
            }),
          });
          if (v !== this.version || !this.sockets.has(ws)) return;
          if (r.ok) ready();
          else if (r.status === 401 || r.status === 403)
            this.disconnect("Нет доступа к чату. Повтори вход.");
          else ws.close();
        } catch {
          ws.close();
        }
      } else if (
        type === "notification" &&
        metadata.subscription_type === "channel.chat.message"
      ) {
        this.filter.receive(payload.event, this.profile!.id, this.send);
      } else if (type === "session_reconnect") {
        const next = new URL(session.reconnect_url);
        if (next.protocol === "wss:" && next.hostname.endsWith(".twitch.tv"))
          this.open(v, next.href, ws);
        else ws.close();
      } else if (type === "revocation")
        this.disconnect("Twitch отозвал доступ. Повтори вход.");
    };
    ws.onclose = () => {
      clearTimeout(watchdog);
      if (!this.sockets.delete(ws) || v !== this.version || this.sockets.size)
        return;
      this.report("Связь потеряна. Переподключаюсь…");
      this.retry = window.setTimeout(
        () => this.open(v),
        Math.min(30000, 1000 * 2 ** this.failures++),
      );
    };
  }
}
