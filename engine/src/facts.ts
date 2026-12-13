/** Faits du joueur. Les heures sont en millisecondes UTC ; le moteur ne lit jamais l'horloge (I5). */

import type { Goal } from "./goal.ts";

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
  /** Constatée par une source (étape listée par l'API), sans date de réalisation : elle prouve seulement des accès. */
  observed?: boolean;
}

export interface Facts {
  /** Dernière lecture réussie ; absente tant que rien n'a été lu. */
  reading?: { at: number; progress: Record<string, Progress> };
  accesses: AccessFact[];
  executions: Execution[];
  /** Programme des objectifs périodiques lu dans l'API (D81) : au programme ou non ; objectif absent = inconnu. */
  offers?: { at: number; listed: Record<string, boolean> };
}

export interface Context {
  now: number;
  /** Objectifs que le joueur a activés. */
  active: string[];
  /** Objectifs à réaliser d'abord (D74). Leurs sous-étapes en héritent par calcul. */
  favorites?: string[];
  /** Rang des favoris, le plus petit d'abord (priorités du mode, D88) ; absent : 0. */
  priority?: Readonly<Record<string, number>>;
  /** But du joueur (D78) ; absent : tout se vaut. */
  goal?: Goal;
  character?: string;
  /** Lieu courant (docs/ENGINE.md §5) : celui de la dernière action choisie. */
  place?: string;
  /** Action choisie par le joueur : elle reste la prochaine tant qu'elle est proposable. */
  chosen?: string;
  refusals?: Refusal[];
  /** Questions remises à plus tard, par identifiant. */
  postponed?: string[];
  /** Festivals que le joueur ne fait pas (D88) : leurs périodiques ne sont pas proposés d'office. */
  festivalsOff?: string[];
  /** Avance avec laquelle un événement est proposé ; 10 minutes par défaut. */
  leadMinutes?: number;
}

/** `until` : fin de l'occurrence refusée ; `null` : jusqu'à la fin de la session. */
export interface Refusal {
  action: string;
  until: number | null;
}
