// Public chat, read only. A socket isn't ready until the room confirms its ID.
export type Profile = { id: string; login: string; profile_image_url: string };
export type ViewerMessage = (
  name: string,
  text: string,
  key: string,
  id: string,
) => void;
type Remove = (key?: string, id?: string) => void;
export function channelName(input: string) {
  const login = input.trim().replace(/^[@#]/, "").toLowerCase();
  return /^[a-z0-9_]{1,25}$/.test(login) ? login : "";
}
export function parseLine(line: string) {
  const match =
    /^(?:@([^ ]+) )?(?::([^ ]+) )?(\w+)(?: ([^ :]+))?(?: [^:]*)?(?: :(.*))?$/.exec(
      line,
    );
  if (!match) return;
  const [, meta, prefix, command, target] = match;
  const tags: Record<string, string> = Object.create(null);
  for (const entry of meta?.split(";") || []) {
    const at = entry.indexOf("=");
    if (at > 0)
      tags[entry.slice(0, at)] = entry
        .slice(at + 1)
        .replace(/\\([s:\\rn])/g, (_, ch) =>
          ch === ":" ? ";" : ch === "\\" ? "\\" : " ",
        );
  }
  return {
    tags,
    command,
    target,
    text: match[5] || "",
    login: prefix?.split("!")[0],
  };
}
type Line = NonNullable<ReturnType<typeof parseLine>>;
export class ChatFilter {
  seen = new Set<string>();
  receive(event: Line, channel: Profile, send: ViewerMessage, remove: Remove) {
    const { command, tags: t, target, login } = event;
    if (
      target !== "#" + channel.login ||
      (t["room-id"] && t["room-id"] !== channel.id) ||
      (t["source-room-id"] && t["source-room-id"] !== channel.id)
    )
      return;
    if (command === "CLEARMSG" && t["target-msg-id"])
      return remove(undefined, t["target-msg-id"]);
    if (command === "CLEARCHAT")
      return remove(
        t["target-user-id"] ? "twitch:" + t["target-user-id"] : undefined,
      );
    const id = t.id,
      uid = t["user-id"];
    if (
      command !== "PRIVMSG" ||
      !id ||
      !uid ||
      uid === channel.id ||
      this.seen.has(id)
    )
      return;
    const message = event.text.trim();
    if (
      !message ||
      (message.startsWith("!") && !/^!(play|me|leave)$/i.test(message))
    )
      return;
    this.seen.add(id);
    if (this.seen.size > 2000)
      this.seen.delete(this.seen.values().next().value!);
    const name = t["display-name"];
    send(
      /^[\p{L}\p{M}\p{N}_-]{1,30}$/u.test(name || "") ? name : login,
      message.startsWith("!") ? message.toLowerCase() : message,
      "twitch:" + uid,
      id,
    );
  }
}
async function loadAvatar(profile: Profile) {
  try {
    const response = await fetch(
      "https://decapi.me/twitch/avatar/" + profile.login,
      {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!response.ok) return;
    const url = new URL((await response.text()).trim());
    if (url.origin === "https://static-cdn.jtvnw.net")
      profile.profile_image_url = url.href;
  } catch {
    /* The local portrait stays available offline. */
  }
}
export class Twitch {
  profile?: Profile;
  connected = false;
  private filter = new ChatFilter();
  private ws?: WebSocket;
  private retry = 0;
  private failures = 0;
  private stop = () => {};
  private update: () => void;
  private send: ViewerMessage;
  private remove: Remove;
  constructor(update: () => void, send: ViewerMessage, remove: Remove) {
    this.update = update;
    this.send = send;
    this.remove = remove;
  }
  disconnect() {
    clearTimeout(this.retry);
    this.stop();
    this.connected = false;
    this.profile = undefined;
  }
  connect(login: string): Promise<boolean> {
    return new Promise((resolve) => {
      const ws = (this.ws = new WebSocket("wss://irc-ws.chat.twitch.tv:443"));
      let timeout = window.setTimeout(() => ws.close(), 12000),
        joined = false;
      const watch = () => {
        clearTimeout(timeout);
        timeout = window.setTimeout(() => ws.close(), 360000);
      };
      this.stop = () => {
        clearTimeout(timeout);
        this.ws = undefined;
        ws.close();
        resolve(false);
      };
      ws.onopen = () => {
        if (this.ws !== ws) return;
        ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
        ws.send("NICK justinfan" + Math.floor(100000 + Math.random() * 800000));
      };
      ws.onclose = () => {
        if (this.ws !== ws) return;
        clearTimeout(timeout);
        this.ws = undefined;
        this.connected = false;
        resolve(false);
        if (this.profile) {
          this.update();
          this.retry = window.setTimeout(
            () => void this.connect(login),
            Math.min(30000, 1200 * 2 ** this.failures++),
          );
        }
      };
      ws.onmessage = (e) => {
        if (this.ws !== ws) return;
        for (const raw of String(e.data).split(/\r?\n/)) {
          if (ws.readyState !== WebSocket.OPEN) return;
          const line = parseLine(raw);
          if (!line) continue;
          if (joined) watch();
          const { command, target, text, tags } = line;
          if (command === "PING") ws.send("PONG :" + text);
          else if (command === "001") ws.send("JOIN #" + login);
          else if (command === "RECONNECT" || (!joined && command === "NOTICE"))
            ws.close();
          else if (
            !joined &&
            command === "ROOMSTATE" &&
            target === "#" + login &&
            tags["room-id"]
          ) {
            if (this.profile && this.profile.id !== tags["room-id"]) {
              ws.close();
              return;
            }
            const profile = (this.profile ??= {
              login,
              id: tags["room-id"],
              profile_image_url: "",
            });
            this.connected = joined = true;
            this.failures = 0;
            watch();
            resolve(true);
            this.update();
            if (!profile.profile_image_url)
              void loadAvatar(profile).then(() => {
                if (this.profile === profile) this.update();
              });
          } else if (joined)
            this.filter.receive(line, this.profile!, this.send, this.remove);
        }
      };
    });
  }
}
