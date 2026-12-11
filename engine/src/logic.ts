/** Logique à trois états (docs/model/logic.md, R11). */
export type Truth = "TRUE" | "FALSE" | "UNKNOWN";

/** `TRUE` si au moins `n` valeurs le sont ; `FALSE` si elles ne peuvent plus l'être. */
export function atLeast(n: number, values: readonly Truth[]): Truth {
  const yes = values.filter((v) => v === "TRUE").length;
  const maybe = values.filter((v) => v === "UNKNOWN").length;
  if (yes >= n) return "TRUE";
  return yes + maybe < n ? "FALSE" : "UNKNOWN";
}

export const all = (values: readonly Truth[]): Truth => atLeast(values.length, values);
export const any = (values: readonly Truth[]): Truth => atLeast(1, values);
