# Journal des modifications

Toutes les modifications notables de StageToTrello sont décrites ici.

Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Numérotation : [Semantic Versioning](https://semver.org/lang/fr/) (`MAJEUR.MINEUR.CORRECTIF`).

## [Non publié]

### Ajouté
- Politique de sécurité (`SECURITY.md`) : signalement privé des failles via GitHub, délais indicatifs, périmètre et règles de tests de bonne foi ; lien depuis les modèles de tickets et le README (#69).

### Modifié
- OSV-Scanner bloque désormais à partir d'une gravité *high* (score CVSS ≥ 7), comme `npm audit` : un seul seuil pour les deux outils ; les failles moins graves restent affichées dans le rapport (#67).
- Politique de confidentialité : mention du compteur de pages sans offre conservé par le relais (#118).

### Corrigé
- Compteur d'analyses du popup : à l'ouverture, la copie locale s'affiche puis est remplacée par le compteur du relais (nouvelle route `GET /usage`, sans appel à Groq ni rien compté), partagé entre toutes les installations du compte ; en cas d'erreur réseau, la copie locale reste. Politique de confidentialité mise à jour : le jeton Trello est aussi envoyé au relais à l'ouverture du popup (#120).
- Description des cartes : une description JobPosting « à plat » (sans titres, listes ni paragraphes, comme chez Capgemini) est remplacée par l'article de la page s'il est structuré ; elle reste utilisée quand la page est pauvre (#126).

### Sécurité
- Wrangler figé à une version exacte dans `package-lock.json` (avec son empreinte) ; la CI refuse d'en télécharger une autre version (`npx --no-install`) (#114).
- Détection de secrets avec gitleaks 8.30.1 : hook pre-commit qui refuse le commit, job CI « Secrets » sur tout l'historique (binaire à empreinte SHA-256 vérifiée), règle dédiée aux clés Groq et unique exception commentée pour la clé publique Trello (#62).
- Audit des dépendances en CI (job « Dépendances ») : `npm audit` bloquant à partir de *high*, vérification des signatures et attestations du registre npm, OSV-Scanner 2.7.1 (binaire à empreinte SHA-256 vérifiée) ; Readability déclaré en dépendance de développement et copie embarquée vérifiée par empreinte (#64).
- Analyse statique (SAST) : job CI « SAST » avec Semgrep 1.187.0 (règles publiques `p/default` et `p/secrets`, et deux règles propres au projet, testées : pas de HTML brut ni de code dynamique dans l'extension, pas de secret dans les journaux du relais) ; CodeQL (`security-extended`) sur le JavaScript et les workflows, bloquant pour les nouvelles alertes *high* ou plus (#63).
- Expressions régulières : `parseLlm` utilise des expressions fixes ; la ville lue dans le JSON-LD de la page est bornée à 100 caractères avant d'être échappée (#63).
- Dépendances : `cross-spawn` 7.1.2 (GHSA-ghv9-86vm-4v8m), `node-forge` 1.4.4 (GHSA-w73w-hhm4-q25p), et `ws` 8.23.1 forcé pour miniflare en attendant une version corrigée de Wrangler (GHSA-37g9-w4hg-h9qr) (#146).
- Intégrité des versions publiées : chaque GitHub Release joint l'empreinte SHA-256 du paquet (`SHA256SUMS`) et une attestation de provenance SLSA (niveau Build L2) signée sans clé par Sigstore (`actions/attest`, épinglée par SHA), vérifiée par `gh attestation verify` avant la publication ; procédure de vérification dans le README (#66).
- Extension durcie : politique de sécurité du contenu explicite dans le manifeste (`script-src 'self'`, `object-src 'none'`, connexions limitées à l'API Trello et au relais par `connect-src`) ; chaque permission justifiée dans `docs/permissions.md` ; test de cohérence entre la CSP, les permissions et l'adresse du relais (#70).

## [3.1.0] - 2026-11-21

Nouveau design du popup, description des cartes mise en forme, et chaîne DevOps complète (CI, protection des branches, release automatique, Dependabot, ESLint et Prettier, conteneur de développement).

### Ajouté
- CI GitHub Actions sur chaque PR et chaque push vers `develop` et `main` : tests, lint de l'extension, paquet AMO, construction du relais (#53).
- Protection des branches `main` et `develop` par un ruleset ; `main` n'accepte que des PR venant de `develop` (#54).
- Numérotation SemVer, ce journal des modifications et vérification de la cohérence des versions en CI (#57).
- Couverture de tests mesurée en CI avec seuils minimaux (lignes 95 %, branches 85 %, fonctions 95 %) et résumé dans l'exécution ; nouveaux tests des cas d'erreur du relais (#56).
- Release automatique : une étiquette `v<version>` sur `main` crée la GitHub Release avec le zip et les notes du CHANGELOG, après vérification de la version (#58).
- Dependabot : mises à jour hebdomadaires groupées des dépendances npm et des GitHub Actions, PR vers `develop` (#59).
- ESLint (configuration par environnement : extension, relais, tests, scripts) et Prettier, vérifiés par la CI dans le job « Lint de l'extension » ; scripts `lint:js`, `format`, `format:check` (#55).
- Conteneur de développement (`.devcontainer/`) : Node 22 (image figée), dépendances installées automatiquement, GitHub CLI, extensions ESLint et Prettier, port du relais local, jeton Cloudflare transmis depuis la machine hôte (#60).
- Lien d'installation depuis addons.mozilla.org et badges AMO (version publiée, nombre d'utilisateurs) dans le README.

### Modifié
- Nouveau design du popup, plus apaisant : palette douce, mode sombre dédié, compteur avec barre de progression, bandeau d'état avec icône, focus visible au clavier (#61).
- Description de la carte mise en forme en Markdown : titres, sous-titres, paragraphes, gras, listes et liens de l'offre conservés, sans lignes parasites (#100).

### Corrigé
- Le compteur ne baisse plus sur les pages qui ne sont pas des offres : le relais ne compte que les analyses qui trouvent une offre ; les pages sans offre restent bornées à 20 gratuites par jour et par compte, puis comptent (#118).

## [3.0.0] - 2026-11-18

Première version publique, sur addons.mozilla.org.

### Ajouté
- Connexion à Trello en un clic (flux d'autorisation officiel), sans clé à créer.
- Relais Cloudflare Worker : la clé Groq n'est plus dans l'extension ; vérification du jeton Trello ; limite de 40 analyses par jour et par compte Trello.
- Ajout en arrière-plan : badge `…`/`✓`/`✗`, notification si le popup est fermé, un seul ajout à la fois.
- Création directe, sans IA, quand la page publie un `JobPosting` complet ; titre nettoyé (H/F, durée, ville).
- Étiquettes par mots-clés valables pour n'importe quel tableau (`THEMES`).
- Politique de confidentialité (`PRIVACY.md`) et lien « Confidentialité » dans le popup.
- Script `npm run package` : vérifications, tests, lint et zip pour AMO.
- Nom public StageToTrello et nouveau logo.

### Modifié
- Le mode de secours ne crée une carte que pour une offre avec `JobPosting`.

### Supprimé
- Serveur Python local (`server.py`, `add_stage.py`, service systemd).

### Sécurité
- Aucun secret dans le paquet de l'extension ; clé Groq en secret Cloudflare.

## [2.0] - 2026-11-17

Extension autonome (sans serveur Python), clé Groq intégrée au paquet ; diffusion privée uniquement.

## [1.2] - 2026-11-17

Extension Firefox et serveur Python local (Gemini puis Groq) ; usage personnel.

[Non publié]: https://github.com/MimouniSaad/StageToTrello/compare/v3.1.0...develop
[3.1.0]: https://github.com/MimouniSaad/StageToTrello/compare/v3.0.0...v3.1.0
[3.0.0]: https://github.com/MimouniSaad/StageToTrello/releases/tag/v3.0.0
