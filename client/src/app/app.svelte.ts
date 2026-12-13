/** Assemble contenu, compte, gestes et moteur. Seul module qui lit l'horloge, le réseau et le stockage. */
import { recommend, type ActionState, type Proposal, type Question, type Recommendation } from "../../../engine/src/index.ts";
import { ApiError, excess, issue, looksLikeKey, read, type Fetch, type Reading, type Token } from "../api/gw2.ts";
import { LANGUAGE, t } from "../i18n/i18n.ts";
import { openStore, type Store } from "../store/store.ts";
import { newsOf, record, type Entry, type News } from "./journal.ts";
import { loadContent, type Content } from "./content.ts";
import * as S from "./state.ts";
import { searchIn, type Search } from "./view.ts";
import { withVault } from "./vault.ts";

const MINUTE = 60_000;
/** Délai entre deux lectures de confirmation, quand l'API refuse la clé. Une panne est retentée plus tôt : `plan()`. */
/** Durée d'affichage de ce qu'une lecture a appris. */
const SHOWN = 8_000;

class Forgotten extends Error {}

export class App {
  status = $state<"loading" | "ready" | "broken">("loading");
  private loaded = $state.raw<Content>();
  reading = $state.raw<Reading>();
  /** Changements constatés, les plus récents d'abord. */
  journal = $state.raw<Entry[]>([]);
  private state = $state.raw(S.initial());
  now = $state(Date.now());
  hasKey = $state(false);
  busy = $state(false);
  /** Données publiées en cours de rechargement. */
  fetching = $state(false);
  error = $state("");
  volatile = $state(false);
  /** Dernier geste annulable. */
  undo = $state.raw<{ text: string; back: S.State } | null>(null);
  /** Droits en trop de la clé. */
  extra = $state<string[]>([]);
  /** Dernière lecture du compte en échec. */
  failed = $state(false);
  /** Ce que la dernière lecture a appris ; `asked` : lecture demandée par le joueur. */
  news = $state.raw<(News & { asked: boolean }) | null>(null);

  /** Contenu publié, plus les objectifs de la chambre forte attribués au compte. */
  readonly content: Content | undefined = $derived(this.loaded && withVault(this.loaded, this.reading));
  /** Dernier changement des données publiées, heure UTC ISO. */
  readonly updated = $derived(this.loaded?.updated);
  readonly saved = $derived(this.state.saved);
  readonly refused = $derived(this.state.session.refusals.filter((r) => r.until === null || r.until > this.now).length);
  readonly search: Search = $derived(this.content ? searchIn(this.content) : () => []);
  readonly result: Recommendation | undefined = $derived.by(() => {
    const { content, state, reading, now } = this;
    if (!content || !reading) return undefined;
    const facts = S.factsOf(content, state.saved, reading, now);
    return recommend(content.pack, facts, S.contextOf(content, state, now, facts.offers?.listed));
  });
  /** État de la lecture du compte, dans la barre (D89). */
  readonly freshness = $derived.by(() => {
    if (this.busy) return "RUNNING";
    if (this.failed) return "FAILED";
    return this.loaded ? S.freshnessOf(this.loaded, this.reading, this.now) : "NEVER";
  });

  private store!: Store;
  private key = "";
  private token: Token | undefined;
  private tried = 0;
  private forgotten = 0;
  /** Échecs de lecture de suite, et nouvel essai prévu. */
  private failures = 0;
  private retry: ReturnType<typeof setTimeout> | undefined;
  /** Clé refusée ou droits insuffisants : plus de lecture automatique jusqu'à une lecture réussie. */
  private halted = false;
  private shown: ReturnType<typeof setTimeout> | undefined;
  private readonly fetch: Fetch = (url, init) => window.fetch(url, init);

  async start(): Promise<void> {
    try {
      this.store = await openStore();
      this.volatile = !this.store.durable;
      const [content, key, token, reading, saved, journal] = await Promise.all([
        loadContent(new URL("data/", document.baseURI), LANGUAGE),
        this.store.get<string>("key"), this.store.get<Token>("token"), this.store.get<Reading>("reading"), this.store.get<S.Saved>("saved"),
        this.store.get<Entry[]>("journal"),
      ]);
      this.key = key ?? "";
      this.hasKey = this.key !== "";
      this.token = token;
      this.reading = reading;
      this.journal = journal ?? [];
      if (saved) this.state = S.initial(saved);
      this.loaded = content;
      this.status = "ready";
    } catch {
      this.status = "broken";
      return;
    }
    setInterval(() => this.tick(), MINUTE);
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && this.tick(S.BACK));
    if (this.hasKey) await this.refresh();
  }

  /** Chaque minute, et au retour sur la page (`gap` : `BACK`) : relit le compte s'il le faut (D89), page visible seulement. */
  private tick(gap = S.EVERY): void {
    this.now = Date.now();
    if (!this.hasKey || this.halted || this.busy || this.retry !== undefined || !this.loaded || document.visibilityState !== "visible") return;
    if (S.readingDue(this.loaded, this.saved, this.reading, this.tried, this.now, gap)) void this.refresh(false);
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
    this.unplan();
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

  /** `asked` : demandée par le joueur, elle dit aussi quand rien n'a changé. */
  async refresh(asked = true): Promise<boolean> {
    if (this.busy) return false;
    this.now = Date.now();
    this.unplan();
    const done = await this.run(async () => {
      try {
        await this.load(this.key, this.token, asked);
      } catch (error) {
        this.failed = true;
        // Une clé refusée ne s'arrange pas en insistant.
        if (error instanceof ApiError && (error.failure === "UNAVAILABLE" || error.failure === "INVALID")) this.failures++;
        else {
          this.failures = 0;
          this.halted = error instanceof ApiError;
        }
        throw error;
      }
    });
    if (!done && this.hasKey && this.failures > 0) this.plan();
    return done;
  }

  /** Retélécharge les données publiées (D86) ; garde les précédentes en cas d'échec. */
  async reload(): Promise<void> {
    if (this.fetching) return;
    this.fetching = true;
    try {
      this.loaded = await loadContent(new URL("data/", document.baseURI), LANGUAGE);
      if (this.error === t("data.failed")) this.error = "";
    } catch {
      this.error = t("data.failed");
    } finally {
      this.fetching = false;
    }
  }

  /** Nouvel essai après une panne. */
  private plan(): void {
    const delay = S.retryDelay(this.failures);
    this.unplan();
    this.retry = setTimeout(() => {
      this.retry = undefined;
      if (this.busy) this.plan();
      else void this.refresh();
    }, delay);
    this.error = `${this.error} ${t("read.retry", { n: delay / 1000 })}`.trim();
  }

  /** Affiche un moment ce que la lecture a appris ; une lecture automatique sans nouveauté se tait. */
  private tell(news: News & { asked: boolean }): void {
    if (!news.asked && news.changes + news.vault === 0) return;
    clearTimeout(this.shown);
    this.news = news;
    this.shown = setTimeout(() => (this.news = null), SHOWN);
  }

  private unplan(): void {
    clearTimeout(this.retry);
    this.retry = undefined;
  }

  private async load(key: string, token: Token | undefined, asked = true): Promise<void> {
    const { forgotten } = this;
    this.tried = Date.now();
    const character = this.saved.character;
    const since = this.loaded ? S.lastReset(this.loaded, this.tried) : undefined;
    const { token: used, reading } = await read(this.fetch, key, token, character, this.reading, this.tried, this.content?.offered ?? [], this.content?.vault?.currency.id, since);
    this.unless(forgotten);
    const before = this.reading;
    this.unplan();
    this.failures = 0;
    this.failed = false;
    this.halted = false;
    this.tell({ ...newsOf(before, reading), asked: asked && before !== undefined });
    this.token = used;
    this.now = Date.now();
    this.reading = reading;
    this.journal = record(this.journal, before, reading);
    const next = S.reconcile(this.state, before, reading);
    if (next !== this.state) this.undo = null;
    await this.apply(next);
    this.unless(forgotten);
    await Promise.all([this.store.set("token", used), this.store.set("reading", reading), this.store.set("journal", this.journal)]);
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
  playFor = (goal: S.GoalName | undefined): void => this.gesture(S.playFor(this.state, goal));
  playMode = (mode: S.ModeName): void => this.gesture(S.playMode(this.state, mode));
  toggleFestival = (festival: string): void => this.gesture(S.toggleFestival(this.state, festival));
  toggleFamily = (family: string): void => this.gesture(S.toggleFamily(this.state, family));
  toggleRunning = (): void => this.gesture(S.toggleRunning(this.state));
  /** Mode en cours (D88). */
  get mode(): S.ModeName {
    return S.modeOf(this.saved);
  }
  postpone = (q: Question): void => this.gesture(S.postpone(this.state, q));
  answer = (answers: Record<string, boolean>): void => this.gesture(S.answer(this.state, this.content!, answers, Date.now()), t("undo.answered"));
  withdraw = (action: string): void => this.gesture(S.withdraw(this.state, action));
  toggleFavorite = (id: string): void =>
    this.gesture(S.toggleFavorite(this.state, id), this.saved.favorites.includes(id) ? t("undo.unstarred") : undefined);
  takeBack = (): void => {
    if (this.undo) this.gesture(this.undo.back);
  };

  clearJournal = async (): Promise<void> => {
    try {
      await this.store.remove("journal");
      this.journal = [];
    } catch {
      this.error = t("error.STORAGE");
    }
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
