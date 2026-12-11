/** Assemble contenu, compte, gestes et moteur. Seul module qui lit l'horloge, le réseau et le stockage. */
import { recommend, type ActionState, type Proposal, type Question, type Recommendation } from "../../../engine/src/index.ts";
import { ApiError, excess, issue, looksLikeKey, read, type Fetch, type Reading, type Token } from "../api/gw2.ts";
import { LANGUAGE, t } from "../i18n/i18n.ts";
import { openStore, type Store } from "../store/store.ts";
import { loadContent, type Content } from "./content.ts";
import * as S from "./state.ts";
import { searchIn, type Search } from "./view.ts";

const MINUTE = 60_000;
/** Délai entre deux lectures automatiques, si la première échoue. */
const RETRY = 5 * MINUTE;

class Forgotten extends Error {}

export class App {
  status = $state<"loading" | "ready" | "broken">("loading");
  content = $state.raw<Content>();
  reading = $state.raw<Reading>();
  private state = $state.raw(S.initial());
  now = $state(Date.now());
  hasKey = $state(false);
  busy = $state(false);
  error = $state("");
  volatile = $state(false);
  /** Dernier geste annulable. */
  undo = $state.raw<{ text: string; back: S.State } | null>(null);
  /** Droits en trop de la clé. */
  extra = $state<string[]>([]);

  readonly saved = $derived(this.state.saved);
  readonly refused = $derived(this.state.session.refusals.filter((r) => r.until === null || r.until > this.now).length);
  readonly search: Search = $derived(this.content ? searchIn(this.content) : () => []);
  readonly result: Recommendation | undefined = $derived.by(() => {
    const { content, state, reading, now } = this;
    if (!content || !reading) return undefined;
    return recommend(content.pack, S.factsOf(content, state.saved, reading), S.contextOf(content, state, now));
  });

  private store!: Store;
  private key = "";
  private token: Token | undefined;
  private tried = 0;
  private forgotten = 0;
  private readonly fetch: Fetch = (url, init) => window.fetch(url, init);

  async start(): Promise<void> {
    try {
      this.store = await openStore();
      this.volatile = !this.store.durable;
      const [content, key, token, reading, saved] = await Promise.all([
        loadContent(new URL("data/", document.baseURI), LANGUAGE),
        this.store.get<string>("key"), this.store.get<Token>("token"), this.store.get<Reading>("reading"), this.store.get<S.Saved>("saved"),
      ]);
      this.key = key ?? "";
      this.hasKey = this.key !== "";
      this.token = token;
      this.reading = reading;
      if (saved) this.state = S.initial(saved);
      this.content = content;
      this.status = "ready";
    } catch {
      this.status = "broken";
      return;
    }
    setInterval(() => this.tick(), MINUTE);
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && this.tick());
    if (this.hasKey) await this.refresh();
  }

  private tick(): void {
    this.now = Date.now();
    if (this.hasKey && this.now - this.tried > RETRY && S.readingDue(this.saved, this.reading, this.now)) void this.refresh();
  }

  /** Enregistre la clé seulement si elle permet une lecture complète. */
  async saveKey(text: string): Promise<boolean> {
    const key = text.trim();
    if (!looksLikeKey(key)) {
      this.error = t("key.shape");
      return false;
    }
    return this.run(async () => {
      const { forgotten } = this;
      const token = await issue(this.fetch, key, Date.now());
      const extra = await excess(this.fetch, token);
      this.unless(forgotten);
      await this.load(key, token);
      this.unless(forgotten);
      this.key = key;
      this.hasKey = true;
      this.extra = extra;
      await this.store.set("key", key);
      // Demande au navigateur de ne pas effacer la clé de lui-même. Sans attendre : Firefox interroge le joueur.
      void navigator.storage?.persist?.().catch(() => false);
    });
  }

  async forgetKey(): Promise<void> {
    this.forgotten++;
    this.key = "";
    this.token = undefined;
    this.hasKey = false;
    this.extra = [];
    this.error = "";
    try {
      await Promise.all([this.store.remove("key"), this.store.remove("token")]);
      this.error = t("key.forgotten");
    } catch {
      this.error = t("error.STORAGE");
    }
  }

  refresh(): Promise<boolean> {
    this.now = Date.now();
    return this.run(() => this.load(this.key, this.token));
  }

  private async load(key: string, token: Token | undefined): Promise<void> {
    const { forgotten } = this;
    this.tried = Date.now();
    const character = this.saved.character;
    const { token: used, reading } = await read(this.fetch, key, token, character, this.reading, this.tried);
    this.unless(forgotten);
    const before = this.reading;
    this.token = used;
    this.now = Date.now();
    this.reading = reading;
    const next = S.reconcile(this.state, before, reading);
    if (next !== this.state) this.undo = null;
    await this.apply(next);
    this.unless(forgotten);
    await Promise.all([this.store.set("token", used), this.store.set("reading", reading)]);
  }

  /** La clé a été oubliée pendant la lecture : ne rien garder. */
  private unless(forgotten: number): void {
    if (this.forgotten !== forgotten) throw new Forgotten();
  }

  private async run(work: () => Promise<void>): Promise<boolean> {
    if (this.busy) return false;
    this.busy = true;
    const asked = this.saved.character;
    this.error = "";
    try {
      await work();
      return true;
    } catch (error) {
      if (error instanceof Forgotten) return false;
      this.error = error instanceof ApiError ? t(`error.${error.failure}`, { list: error.permissions.join(", ") || "account, progression, characters" }) : t("error.STORAGE");
      return false;
    } finally {
      this.busy = false;
      // Un personnage choisi pendant la lecture n'a pas été lu.
      const { character } = this.saved;
      if (character !== undefined && character !== asked) void this.readCharacter();
    }
  }

  private async apply(next: S.State): Promise<void> {
    const changed = next.saved !== this.state.saved;
    this.state = next;
    if (!changed) return;
    await this.store.set("saved", next.saved).catch(() => void (this.error = t("error.STORAGE")));
  }

  /** Geste du joueur. `text` : annonce, si le geste est annulable. */
  private gesture(next: S.State, text?: string): void {
    this.now = Date.now();
    this.undo = text ? { text, back: this.state } : null;
    void this.apply(next);
  }

  complete = (p: Proposal): void => this.gesture(S.complete(this.state, p, Date.now()), t("undo.done"));
  refuse = (a: ActionState): void => this.gesture(S.refuse(this.state, a), t("undo.refused"));
  restore = (): void => this.gesture(S.restoreRefusals(this.state));
  choose = (action: string, place: string): void => this.gesture(S.choose(this.state, action, place));
  moveTo = (place: string | undefined): void => this.gesture(S.moveTo(this.state, place));
  postpone = (q: Question): void => this.gesture(S.postpone(this.state, q));
  answer = (answers: Record<string, boolean>): void => this.gesture(S.answer(this.state, this.content!, answers, Date.now()), t("undo.answered"));
  withdraw = (action: string): void => this.gesture(S.withdraw(this.state, action));
  toggleFavorite = (id: string): void =>
    this.gesture(S.toggleFavorite(this.state, id), this.saved.favorites.includes(id) ? t("undo.unstarred") : undefined);
  takeBack = (): void => {
    if (this.undo) this.gesture(this.undo.back);
  };

  /** Les étapes d'histoire d'un personnage ne sont lues qu'une fois celui-ci choisi. */
  playAs = (character: string | undefined): void => {
    this.gesture(S.playAs(this.state, character));
    void this.readCharacter();
  };

  private async readCharacter(): Promise<void> {
    const { character } = this.saved;
    if (character !== undefined && this.hasKey && !this.busy && !this.reading?.quests[character]) await this.refresh();
  }
}
