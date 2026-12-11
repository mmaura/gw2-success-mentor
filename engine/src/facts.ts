/** Faits du joueur. Les heures sont en millisecondes UTC ; le moteur ne lit jamais l'horloge (I5). */

/** Progression lue pour un objectif. `elements` : éléments obtenus (D50). */
export interface Progress {
  current: number;
  done: boolean;
  elements?: number[];
}

/** Accès acquis ou non, déclaré par le joueur ou lu dans l'API. */
export interface AccessFact {
  unlock: string;
  value: boolean;
  at: number;
  /** Obligatoire pour un accès de portée personnage (R18). */
  character?: string;
}

export interface Execution {
  action: string;
  state: "STARTED" | "COMPLETED" | "ABANDONED";
  at: number;
  character?: string;
}

export interface Facts {
  /** Dernière lecture réussie ; absente tant que rien n'a été lu. */
  reading?: { at: number; progress: Record<string, Progress> };
  accesses: AccessFact[];
  executions: Execution[];
}

export interface Context {
  now: number;
  /** Objectifs que le joueur a activés. */
  active: string[];
  character?: string;
}
