# Méthode de travail --- GW2 Success Mentor

## 1. Objectif

Ce document décrit la méthode de collaboration utilisée pour concevoir
et développer **GW2 Success Mentor** avec ChatGPT et Cortex.

Le dépôt Git constitue la source de vérité durable du projet. Les
conversations servent d'espaces de travail temporaires : elles ne
remplacent ni la documentation ni l'historique du dépôt.

## 2. Rôle des outils

### ChatGPT

ChatGPT accompagne la réflexion et le travail de conception :

-   clarifier les besoins et les contraintes ;
-   proposer des solutions et expliquer leurs conséquences ;
-   analyser les documents et les comptes rendus de Cortex ;
-   identifier les incohérences, les décisions manquantes et les risques
    ;
-   préparer, lorsque nécessaire, des consignes précises à transmettre à
    Cortex ;
-   produire des synthèses et des prompts de reprise pour les
    changements de conversation.

ChatGPT ne doit pas prétendre qu'un fichier a été créé ou modifié sans
preuve que l'opération a été effectuée.

### Cortex

Cortex intervient directement sur le dépôt lorsqu'une tâche lui est
confiée :

-   examiner les fichiers pertinents avant toute modification ;
-   respecter les consignes du dépôt et le périmètre demandé ;
-   limiter ses changements aux fichiers explicitement concernés ;
-   signaler les fichiers consultés et modifiés ;
-   fournir un compte rendu précis des changements, vérifications et
    éventuels problèmes.

Un compte rendu de Cortex permet d'analyser son travail, mais ne
dispense pas de vérifier les changements lorsque cela est nécessaire.

## 3. Source de vérité et documentation

-   Le dépôt Git est la référence pour les décisions, spécifications,
    modèles et implémentations du projet.
-   Une décision importante validée dans une conversation doit être
    intégrée au document du dépôt correspondant.
-   Une conversation ne doit pas devenir l'unique endroit où une
    décision importante est conservée.
-   Avant de créer un document, vérifier si un document existant couvre
    déjà le sujet.
-   Éviter les duplications : chaque document doit avoir une
    responsabilité identifiable.
-   Ne pas modifier une décision validée implicitement. Toute évolution
    doit être explicite et traçable.

Les documents de référence peuvent notamment couvrir :

-   la méthode de travail ;
-   la spécification fonctionnelle ;
-   le modèle de données ;
-   l'architecture logicielle ;
-   l'architecture technique ;
-   l'état et les prochaines étapes du projet.

Leur présence et leur emplacement réels doivent être vérifiés dans le
dépôt ; cette liste ne présume pas qu'ils existent tous.

## 4. Statut des informations et des décisions

Dans les échanges et les documents de conception, distinguer clairement
:

-   **Décision validée** : choix explicitement accepté et retenu.
-   **Proposition** : solution recommandée, pas encore validée lorsque
    l'arbitrage est nécessaire.
-   **Hypothèse** : élément provisoire qui reste à confirmer.
-   **Point ouvert** : question qui nécessite une analyse ou une
    décision.

Ne pas présenter une proposition ou une hypothèse comme une décision
acquise.

## 5. Conduite des décisions

-   ChatGPT formule une recommandation directe lorsqu'une solution
    s'impose raisonnablement.
-   L'utilisateur est sollicité lorsqu'il existe un véritable arbitrage,
    une préférence personnelle déterminante ou un risque raisonnable de
    désaccord.
-   Chaque question d'arbitrage présente le choix recommandé et une
    justification concise.
-   Éviter les demandes de validation répétitives pour des choix
    évidents ou déjà décidés.
-   Les conséquences importantes, compromis et limites d'une décision
    doivent être explicités.

## 6. Cloisonnement des conversations

Les conversations sont organisées par grand domaine de travail afin de
conserver un contexte ciblé.

Exemples de périmètres :

-   **Spécification fonctionnelle** : ce que l'application doit faire et
    les besoins auxquels elle répond.
-   **Modèle de données** : les concepts métier, les entités, leurs
    relations et leurs règles d'intégrité.
-   **Architecture logicielle** : les responsabilités, composants,
    interfaces et interactions logiques.
-   **Architecture technique** : les technologies, environnements, choix
    d'implémentation et contraintes techniques.
-   **Développement** : la réalisation, les tests, le débogage et les
    évolutions du code.

Une conversation peut traiter un sujet connexe si cela est nécessaire,
mais elle ne doit pas devenir un espace général qui mélange durablement
tous les domaines.

Lors d'un changement de conversation :

1.  préparer un prompt de reprise court et adapté au nouveau périmètre ;
2.  indiquer les documents du dépôt à consulter ;
3.  transmettre uniquement le contexte nécessaire à la tâche ;
4.  préciser les décisions importantes et les points encore ouverts ;
5.  repartir des documents du dépôt plutôt que de supposer que la
    nouvelle conversation connaît l'historique.

## 7. Travail sur le dépôt

Avant toute modification :

1.  identifier le périmètre exact de la tâche ;
2.  examiner les consignes applicables, notamment `AGENTS.md` ;
3.  lire les documents existants qui concernent le sujet ;
4.  repérer les éventuelles décisions ou contraintes déjà établies ;
5.  annoncer clairement les fichiers qui doivent être modifiés, si la
    tâche le nécessite.

Après une modification :

1.  examiner le diff ;
2.  vérifier que seuls les changements attendus ont été effectués ;
3.  exécuter les validations pertinentes lorsque cela est possible ;
4.  signaler les résultats, les limites et les points non vérifiés ;
5.  mettre à jour l'état du projet si la progression ou la prochaine
    étape a changé de manière significative.

Ne jamais supposer qu'une modification a été effectuée sur la seule base
d'une consigne envoyée à Cortex.

## 8. Progression et niveau de détail

-   Avancer par étapes cohérentes et suffisamment petites pour permettre
    une vérification régulière.
-   Éviter de présenter trop de décisions ou d'actions à la fois.
-   Ne pas introduire prématurément des choix techniques ou du code
    lorsqu'une étape de conception est encore en cours.
-   Adapter la profondeur de l'analyse à la question posée.
-   Préférer une prochaine étape clairement définie à une longue liste
    d'actions hypothétiques.

## 9. Mise à jour de la méthode

Ce document évolue uniquement lorsque la méthode de collaboration change
de façon utile et durable.

Toute modification doit rester cohérente avec le principe central : **le
dépôt documente le projet ; les conversations servent à faire avancer le
travail.**
