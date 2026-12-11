import fr from "./fr.json" with { type: "json" };

export type Values = Record<string, string | number>;
export const LANGUAGE = "fr";
const TEXTS: Record<string, string> = fr;
const plural = new Intl.PluralRules(LANGUAGE);

/** Texte de l'interface. Avec `n`, la forme accordée est prise si elle existe. Une clé absente est une erreur. */
export function t(key: string, values: Values = {}): string {
  const text = (typeof values.n === "number" ? TEXTS[`${key}.${plural.select(values.n)}`] ?? TEXTS[`${key}.other`] : undefined) ?? TEXTS[key];
  if (text === undefined) throw new Error(`texte absent : ${key}`);
  return text.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (values[name] === undefined) throw new Error(`valeur absente : ${key}, ${name}`);
    return String(values[name]);
  });
}

/** Nombre arrondi : une décimale sous 10. */
export const amount = (n: number): string => new Intl.NumberFormat(LANGUAGE, { maximumFractionDigits: n < 10 ? 1 : 0 }).format(n);

/** Heure dans le fuseau du joueur (D44). */
export const hour = (at: number): string => new Intl.DateTimeFormat(LANGUAGE, { hour: "2-digit", minute: "2-digit" }).format(at);
export const day = (at: number): string => new Intl.DateTimeFormat(LANGUAGE, { day: "numeric", month: "long" }).format(at);
