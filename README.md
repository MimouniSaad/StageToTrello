# StageToTrello

[![CI](https://github.com/MimouniSaad/StageToTrello/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/MimouniSaad/StageToTrello/actions/workflows/ci.yml)
[![Version sur AMO](https://img.shields.io/amo/v/stagetotrello?label=Firefox%20Add-ons)](https://addons.mozilla.org/fr/firefox/addon/stagetotrello/)
[![Utilisateurs](https://img.shields.io/amo/users/stagetotrello?label=utilisateurs)](https://addons.mozilla.org/fr/firefox/addon/stagetotrello/)

Extension Firefox qui transforme une offre de stage (ou d'emploi) ouverte dans le navigateur en **carte Trello complète, en un clic**. Rien à installer en dehors de Firefox : l'utilisateur clique sur **Connecter Trello**, autorise l'accès, et c'est prêt.

**[Installer StageToTrello depuis addons.mozilla.org](https://addons.mozilla.org/fr/firefox/addon/stagetotrello/)**

Chaque carte contient :

- un **titre normalisé** : `Entreprise - Poste` (ex. `Capgemini - Ingénieur GRC`) ;
- la **description de l'offre** (missions, profil, avantages…), reprise des données structurées de la page ou, à défaut, de son texte principal ;
- le **lien de l'offre en pièce jointe** ;
- des **étiquettes** (DevOps, Cloud, Cybersécurité…) choisies parmi celles du tableau.

L'entreprise, l'intitulé du poste et les étiquettes sont déterminés par un modèle d'IA hébergé chez Groq, interrogé via un petit relais (Cloudflare Worker) qui garde la clé Groq. Ça fonctionne sur n'importe quel site, sans règles à écrire site par site, et l'extension ne contient aucun secret.


> StageToTrello est un projet indépendant, **non affilié à Trello ni à Atlassian**. Politique de confidentialité : [`PRIVACY.md`](PRIVACY.md).
---

## Sommaire

1. [Installation](#installation)
2. [Comment ça marche](#comment-ça-marche)
3. [Contenu du dépôt](#contenu-du-dépôt)
4. [Mise en place (propriétaire de l'extension)](#mise-en-place-propriétaire-de-lextension)
5. [Développer dans le conteneur](#développer-dans-le-conteneur)
6. [Publier une nouvelle version](#publier-une-nouvelle-version)
7. [Utilisation](#utilisation)
8. [Détail du fonctionnement](#détail-du-fonctionnement)
9. [Tests](#tests)
10. [Sécurité et confidentialité](#sécurité-et-confidentialité)
11. [Limites connues](#limites-connues)
12. [Dépannage](#dépannage)
13. [Licence](#licence)

---

## Installation

Pour les utilisateurs, rien d'autre que Firefox (version 140 ou plus récente sur ordinateur) :

1. Installe **StageToTrello** depuis le site des modules complémentaires de Firefox : <https://addons.mozilla.org/fr/firefox/addon/stagetotrello/> → **Ajouter à Firefox**.
2. Épingle le bouton dans la barre d'outils (icône de pièce de puzzle → ⚙ à côté de StageToTrello → **Épingler à la barre d'outils**).
3. Ouvre le popup, clique sur **Connecter Trello** et autorise l'accès. C'est tout : aucune clé à créer, aucun réglage.

## Comment ça marche

```
 Firefox                                               Services externes
┌──────────────────────────────────────┐
│  Popup : tableau, liste, bouton      │
│                                      │
│  Arrière-plan                        │   ┌──────────────┐   ┌──────────┐
│   1. lit la page de l'offre          │──▶│ Relais       │──▶│ API Groq │ entreprise, poste,
│   2. extrait les informations        │   │ (Cloudflare) │   └──────────┘ étiquettes
│                                      │   └──────────────┘
│   3. crée la carte                   │   ┌──────────────┐
│                                      │──▶│ API Trello   │ tableaux, carte, pièce jointe
│   + connexion Trello                 │   └──────────────┘
└──────────────────────────────────────┘
```

1. Au premier usage, l'utilisateur clique sur **Connecter Trello**. La page d'autorisation officielle de Trello s'ouvre ; après accord, Trello renvoie un jeton personnel que l'extension garde dans son stockage local.
2. Sur la page d'une offre, le popup affiche ses tableaux et listes Trello.
3. Au clic sur **Ajouter à Trello**, l'extension lit la page telle qu'elle est affichée (données `JobPosting` JSON-LD, titre, nom du site, texte principal via Mozilla Readability).
4. Elle envoie le texte de l'offre au relais avec le jeton Trello de l'utilisateur. Le relais vérifie le jeton, applique la limite quotidienne et demande à Groq l'entreprise, l'intitulé et les étiquettes.
5. L'extension crée la carte et y joint le lien. Tout se passe dans le script d'arrière-plan : fermer le popup n'interrompt rien, et le résultat s'affiche sur le bouton (badge) et dans une notification.

## Contenu du dépôt

```
.
├── extension/
│   ├── manifest.json         # Manifeste Firefox (Manifest V2)
│   ├── config.js             # Configuration (clé publique de l'app Trello, adresse du relais) ; aucun secret
│   ├── background.js         # Connexion Trello et ajout des offres (badge, notification, un ajout à la fois)
│   ├── popup.html, popup.js  # Popup : connexion, choix du tableau et de la liste, envoi
│   ├── THIRD_PARTY_NOTICES.txt  # Licence et mentions de Readability (Apache-2.0), incluses dans le paquet
│   ├── icons/                # Logo : icon.svg (barre d'outils) + PNG 48/96/128 (AMO, about:addons)
│   └── lib/
│       ├── core.js           # Logique pure : prompt, lecture de réponse, JSON-LD, mode de secours
│       ├── add.js            # Ajout d'une offre : lecture de la page, analyse, création de la carte
│       ├── markdown.js       # Conversion HTML → Markdown de la description de la carte
│       ├── relay.js          # Client du relais (analyse par IA, compteur quotidien)
│       ├── quota.js          # Limite quotidienne : copie locale du compteur du relais, temps d'attente
│       ├── trello.js         # Client Trello (en-tête OAuth, erreurs lisibles)
│       ├── page.js           # Script injecté dans l'onglet pour lire la page
│       └── Readability.js    # Mozilla Readability 0.6.0 (Apache-2.0), copie vérifiée par tests/readability.test.js
├── relay/                    # Relais Cloudflare Worker : garde la clé Groq, vérifie le jeton Trello, limite quotidienne (voir relay/README.md)
├── tests/                    # Tests Node (node --test)
├── PRIVACY.md                # Politique de confidentialité (lien « Confidentialité » du popup)
├── SECURITY.md               # Politique de sécurité : signalement privé des failles, délais, périmètre
├── CHANGELOG.md              # Journal des modifications (Keep a Changelog, SemVer)
├── .devcontainer/            # Conteneur de développement (Node 22, npm ci, port du relais local)
├── .gitleaks.toml            # Détection de secrets : règles gitleaks (dont clés Groq) et unique exception
├── .pre-commit-config.yaml   # Hook pre-commit : gitleaks avant chaque commit
├── .semgrep/                 # Règles Semgrep propres au projet (regles.yml) et leurs exemples de test (regles.js)
├── scripts/package.js        # npm run package : vérifications, tests, lint et zip pour AMO
├── scripts/check-version.js  # npm run version:check : même version SemVer partout (CI)
├── scripts/release-notes.js  # Notes d'une version extraites de CHANGELOG.md (workflow Release)
├── package.json              # Scripts test, lint, package ; outils (web-ext, ESLint, Prettier, Wrangler) et Readability en dépendances de développement, versions exactes
├── docs/permissions.md       # Justification de chaque permission et de la CSP de l'extension
└── docs/superpowers/         # Design et plan d'implémentation
```

## Mise en place (propriétaire de l'extension)

Ces étapes ne sont à faire qu'une fois, par la personne qui publie l'extension. Les utilisateurs n'ont rien à configurer.

### 1. Créer l'application Trello

1. Crée une application sur <https://trello.com/power-ups/admin> (choisis « **n'utilise pas les fonctionnalités Power-up** »).
2. Dans la section **API Key**, génère une clé. Cette clé est **publique** : elle identifie l'application, pas un utilisateur. Seul le jeton obtenu par chaque utilisateur est secret.

### 2. Configurer l'extension

`extension/config.js` est commité avec les valeurs de l'extension publiée. Pour pointer vers ta propre app Trello ou ton propre relais (fork), modifie-le :

| Champ | Description | `lib/markdown.js`, `lib/core.js` | Convertie en **Markdown** (affiché par Trello) : titres, sous-titres, paragraphes, gras, italique, listes et liens conservés ; scripts, images, formulaires et texte caché ignorés ; « faux titres » (`<strong>Missions :</strong>`, lignes en majuscules) transformés en titres. Source : description JSON-LD si elle dépasse 300 caractères, sinon l'article extrait par Readability. Coupée à 16 000 caractères sur une fin de paragraphe (limite Trello : 16 384). L'IA reçoit toujours le texte brut |
|---|---|
| `TRELLO_KEY` | Clé de l'application Trello (étape 1) |
| `RELAY_URL` | Adresse du relais déployé (`https://stage-trello-relay.mimsaad03.workers.dev`, voir `relay/README.md`) |
| `DEFAULT_LIST` | Nom de la liste présélectionnée au premier usage (défaut : `Stages`) |

`config.js` ne contient aucun secret (la clé Trello est publique, la clé Groq reste sur le relais). La `TRELLO_KEY` identifie l'application, pas un utilisateur : elle est la même pour tous et peut être publique. Ne confonds pas avec le *Secret* OAuth de la page d'admin Trello, qui ne doit jamais être publié (l'extension ne l'utilise pas).

### 3. Autoriser l'URL de redirection dans Trello

Trello ne renvoie le jeton qu'aux adresses autorisées.

1. Charge l'extension (voir l'étape 4), ouvre `about:debugging#/runtime/this-firefox`, clique sur **Examiner** à côté de « StageToTrello » et tape dans la console :

   ```js
   browser.identity.getRedirectURL()
   ```

2. Copie l'adresse obtenue (de la forme `https://….extensions.allizom.org/`) et ajoute-la dans **Allowed origins** de l'application Trello (<https://trello.com/power-ups/admin>).

Cette adresse dépend de l'identifiant de l'extension (`browser_specific_settings.gecko.id` dans `manifest.json`) : si tu le changes, recommence cette étape.

### 4. Tester l'extension

`about:debugging#/runtime/this-firefox` → **Charger un module complémentaire temporaire…** → `extension/manifest.json`. L'extension disparaît au redémarrage de Firefox.

Les installations permanentes passent par la version publiée sur AMO (voir ci-dessous).

## Développer dans le conteneur

Le dépôt fournit un conteneur de développement (`.devcontainer/devcontainer.json`) : Node 22, dépendances installées automatiquement (`npm ci`), GitHub CLI, extensions ESLint et Prettier pour VS Code. Tout le monde travaille avec le même environnement que la CI.

**Prérequis :** Docker.

**Ouvrir le projet dans le conteneur :**

- VS Code : `F1` → *Dev Containers: Reopen in Container* ;
- IDE JetBrains : *File → Remote Development → Dev Containers* ;
- sans IDE :

  ```bash
  npx @devcontainers/cli up --workspace-folder .
  npx @devcontainers/cli exec --workspace-folder . bash -c "npm test && npm run lint:js && npm run format:check && npm run package"
  ```

**Firefox reste sur la machine hôte.** Lancer un navigateur graphique depuis Docker est complexe et fragile ; le dossier du projet étant partagé avec le conteneur, on charge `extension/` comme d'habitude depuis `about:debugging#/runtime/this-firefox`. Le conteneur sert au code, aux tests, au lint et au paquet.

**Relais en local :** `cd relay && npx wrangler dev`, accessible sur le port 8787 (redirigé automatiquement par l'IDE).

**Jeton Cloudflare :** nécessaire seulement pour `wrangler deploy`. Il est recopié depuis la machine hôte (`remoteEnv` + `${localEnv:CLOUDFLARE_API_TOKEN}`) et n'est jamais écrit dans le dépôt. Charge-le **avant** de créer le conteneur :

```bash
read -s "CLOUDFLARE_API_TOKEN?Jeton Cloudflare : " && export CLOUDFLARE_API_TOKEN && echo
```

Utilise un jeton d'API à droits limités (modèle « Edit Cloudflare Workers », avec une date d'expiration), jamais la Global API Key.

## Publier une nouvelle version

Branches : on développe sur des branches `feature/`, `fix/`, `refactor/`, `chore/` ou `docs/` fusionnées dans `develop` (branche par défaut) ; `main` ne reçoit que des versions validées, par une PR `develop` → `main`. Les deux branches sont protégées par un ruleset : PR obligatoire, contrôles CI verts (`Tests`, `Lint de l'extension`, `Paquet AMO`, `Construction du relais`, `Dépendances`, `SAST`, `Secrets`, `Source de la PR vers main`) et résultats CodeQL sans nouvelle alerte de sécurité *high* ou plus, aucun push direct, *force push* ni suppression ; `main` n'accepte que des PR venant de `develop`. Les branches fusionnées sont supprimées automatiquement. Un `Closes #<ticket>` dans la description d'une PR ferme le ticket à la fusion dans `develop`.

1. **Valider sur `develop`** : tester la version dans Firefox (connexion, ajout avec et sans `JobPosting`, page sans offre, limite quotidienne, relais indisponible).
2. **Version** (SemVer `MAJEUR.MINEUR.CORRECTIF`) :
   - **CORRECTIF** (`3.0.1`) : correction de bug ; **MINEUR** (`3.1.0`) : nouvelle fonctionnalité ou nouvel outillage ; **MAJEUR** (`4.0.0`) : changement incompatible (par exemple une API du relais qui oblige à mettre à jour l'extension) ;
   - mets la même version dans `extension/manifest.json` et `package.json`, et transforme la section `[Non publié]` de `CHANGELOG.md` en `[x.y.z] - AAAA-MM-JJ` ; `npm run version:check` (aussi lancé par la CI) vérifie la cohérence ;
   - une seule version pour tout le dépôt : une version qui ne touche pas `extension/` (CI, relais, documentation) est étiquetée et publiée sur GitHub, mais **pas envoyée sur AMO** ;
   - Mozilla refuse de signer deux fois la même version.
3. **Relais** : si `relay/` ou `extension/lib/core.js` (dont le relais réutilise le prompt) a changé, redéploie-le d'abord, en restant compatible avec la version de l'extension déjà publiée :

   ```bash
   cd relay && npx wrangler deploy && cd ..
   ```

4. **Paquet** :

   ```bash
   npm install          # une fois : installe web-ext (version figée)
   npm run package      # → web-ext-artifacts/stagetotrello-<version>.zip
   ```

   Le script vérifie le manifeste et `config.js` (clé Trello, adresse du relais autorisée), l'absence de clé Groq dans `extension/`, la présence des icônes et des mentions de licence, puis lance les tests et `web-ext lint` (0 erreur exigée) avant de créer le zip. Il s'arrête au premier problème.

5. **Envoi sur AMO** : <https://addons.mozilla.org/developers/> → StageToTrello → **Envoyer une nouvelle version** (première fois : **Submit a New Add-on** → **On this site**). Envoie le zip ; à la question sur le code source, réponds **Non** (aucune minification ni outil de build). Ajoute des notes de version et, pour les relecteurs, comment tester (connexion avec leur propre compte Trello, rôle du relais) et la justification des permissions et de la CSP (résumé de [`docs/permissions.md`](docs/permissions.md)).
6. **Publier sur `main`** : PR `develop` → `main`, puis étiquette la version :

   ```bash
   git checkout main && git pull && git tag -a v<version> -m "StageToTrello <version>" && git push origin v<version>
   ```

   L'étiquette déclenche le workflow **Release** (`.github/workflows/release.yml`), qui :
   - vérifie que l'étiquette correspond à la version du manifeste (`v3.1.0` ↔ `3.1.0`) et qu'elle est sur un commit de `main` ;
   - relance `npm run version:check` et `npm run package` ;
   - calcule l'empreinte SHA-256 du zip (`SHA256SUMS`) ;
   - signe une **attestation de provenance** du zip (SLSA, avec `actions/attest`), puis la vérifie avec `gh attestation verify` : si la vérification échoue, aucune release n'est créée ;
   - crée la **GitHub Release** « StageToTrello <version> » avec le zip, `SHA256SUMS` et les notes de la section correspondante de `CHANGELOG.md` (`scripts/release-notes.js`).

   C'est ce zip, construit et vérifié par la CI, qu'on envoie ensuite sur AMO (étape 5) si `extension/` a changé.

7. **Politique de confidentialité** : si les données traitées changent, mets à jour `PRIVACY.md` (et sa date) dans la même version, ainsi que le champ correspondant sur AMO.

## Utilisation

1. Installe l'extension et épingle son bouton dans la barre d'outils.
2. Ouvre le popup et clique sur **Connecter Trello**, puis autorise l'accès dans la fenêtre Trello. Le popup peut se fermer pendant l'autorisation : rouvre-le ensuite.
3. Ouvre la **page de l'offre elle-même** (pas une liste de résultats), puis le popup (bouton ou `Alt+Shift+S`).
4. Choisis le tableau et la liste (le choix est mémorisé), puis clique sur **Ajouter à Trello**. Coche « Envoyer dès l'ouverture » pour que les prochaines ouvertures du popup envoient directement l'offre.
5. Le popup affiche `✓ Entreprise - Poste`, ou `✗` avec le message d'erreur. Tu peux le fermer sans attendre : l'ajout continue, le bouton affiche un badge (`…`, puis `✓` ou `✗`) et une notification donne le résultat. Clique sur la notification pour ouvrir la carte.

Si la page ne contient pas d'offre (page générique, lien expiré, liste de résultats), **aucune carte n'est créée**. Le lien **Déconnecter** efface le jeton Trello de l'extension.

## Détail du fonctionnement

| Étape | Fichier | Rôle |
|---|---|---|
| Connexion | `background.js` | `browser.identity.launchWebAuthFlow` vers `https://trello.com/1/authorize` (`scope=read,write`, `expiration=never`, `callback_method=fragment`) ; jeton lu dans le fragment de l'URL de retour et stocké dans `storage.local` |
| Lecture | `lib/page.js` | Injecté dans l'onglet : JSON-LD, `og:title`, `og:site_name`, `<title>`, texte principal via Readability (repli sur le texte visible) |
| Sans IA | `lib/core.js` | Si la page publie un `JobPosting` JSON-LD avec entreprise **et** intitulé : carte créée directement, sans appel au relais ni quota consommé. Intitulé nettoyé (`cleanTitle` : H/F, durée, « (stage de fin d'études) », ville), étiquettes par mots-clés |
| Extraction | `lib/relay.js`, `lib/core.js` | Envoie les 10 000 premiers caractères au relais, qui interroge Groq ; lit 4 lignes : `FOUND`, `COMPANY`, `TITLE`, `LABELS` |
| Limite | `lib/quota.js` | Copie locale du compteur du relais (`used`, `limit`, `resetAt`) : offres restantes, bouton bloqué et temps d'attente quand la limite est atteinte |
| Secours | `lib/core.js` | Si le relais est saturé ou injoignable : la carte n'est créée que si la page publie un `JobPosting` JSON-LD (entreprise ou intitulé) ; étiquettes par mots-clés (`keywordLabels`). Sinon : « Analyse indisponible et offre non détectée automatiquement, réessaie plus tard. » |
| Description | `lib/core.js` | Description JSON-LD si elle dépasse 300 caractères, sinon texte de la page ; tronquée à 16 000 caractères (limite Trello : 16 384) |
| Trello | `lib/trello.js` | Tableaux, étiquettes, création de la carte et pièce jointe |
| Ajout | `background.js`, `lib/add.js` | Le popup envoie `{type: "add", tabId, board, list}` ; l'arrière-plan enchaîne lecture, analyse et création, un seul ajout à la fois, puis affiche le badge et, si le popup est fermé, une notification |

Points notables :

- **Garde-fou `FOUND`** : si le modèle estime que la page n'est pas une offre précise, rien n'est créé.
- **Réponses du relais** : `401` → jeton effacé et retour à **Connecter Trello** ; `429` (limite du jour) → aucune carte, message de limite avec le temps d'attente ; `503`, `502` ou relais injoignable (délai de 25 s) → mode de secours. Le relais essaie lui-même les modèles Groq tour à tour.
- **Authentification Trello** : clé et jeton dans l'en-tête `Authorization: OAuth oauth_consumer_key="…", oauth_token="…"`, jamais dans l'URL. Si Trello répond 401 (jeton révoqué), l'extension efface le jeton et réaffiche **Connecter Trello**.
- **Étiquettes** : 1 à 3 par offre, uniquement parmi les étiquettes nommées du tableau choisi. Sans IA (`JobPosting` ou mode de secours), `keywordLabels` rattache chaque étiquette à un thème (DevOps, Cloud, Cybersécurité, Data, Développement, Marketing, RH…) d'après son nom, sans tenir compte de la casse ni des accents, et la choisit si l'offre contient un mot-clé du thème ou le nom de l'étiquette ; celles trouvées dans le titre passent en premier. Ça marche avec les étiquettes de n'importe quel tableau ; pour ajouter un thème, complète `THEMES` dans `lib/core.js`.
- **Connexion et ajout en arrière-plan** : Firefox ferme le popup dès qu'il perd le focus ; la connexion Trello et l'ajout des offres tournent donc dans `background.js`, gardé éveillé pendant le traitement. Un popup rouvert pendant un ajout affiche « Création de la carte… » puis le résultat.

## Tests

La logique (prompt, lecture des réponses, JSON-LD, mode de secours, limite quotidienne, clients du relais et de Trello) et le relais lui-même sont testés sous Node, sans dépendance :

```bash
npm test
```

**Couverture** (lancée par la CI dans le job « Tests », avec un résumé dans l'onglet *Summary* de l'exécution) :

```bash
npm run coverage
```

Elle mesure `extension/lib/` (hors `Readability.js`, code tiers) et `relay/src/`, et échoue sous les seuils : **95 % des lignes, 85 % des branches, 95 % des fonctions**. Valeurs au moment de la mise en place : 100 % des lignes, 90,6 % des branches, 100 % des fonctions.

Le popup (`popup.js`), le script d'arrière-plan (`background.js`, testé en partie dans un contexte isolé) et le script injecté (`page.js`) dépendent du navigateur et ne sont pas comptés ; ils se testent à la main dans Firefox (étape 4 de la mise en place).

### Qualité du code

```bash
npm run lint:js        # ESLint : erreurs probables (variables inutilisées, globales inconnues…)
npm run format:check   # Prettier : vérifie la mise en forme
npm run format         # Prettier : met en forme tous les fichiers
```

La configuration ESLint (`eslint.config.mjs`) déclare un environnement par dossier : `extension/` (scripts classiques du navigateur et objets partagés `Core`, `Quota`…), `relay/src/` (Cloudflare Workers), `relay/test/` et `tests/`, `scripts/` (Node). Prettier (`.prettierrc.json`) exclut le code tiers, les fixtures des tests et le Markdown (`.prettierignore`). Les deux tournent dans le job CI « Lint de l'extension » : une PR avec une erreur ESLint ou un fichier mal formaté est bloquée. Le commit de formatage initial est ignoré par `git blame` (`.git-blame-ignore-revs`).

### Détection de secrets (gitleaks)

[gitleaks](https://github.com/gitleaks/gitleaks) cherche les secrets (clés Groq, jetons, clés privées, clés d'API connues…) à deux niveaux :

| Niveau | Quand | Portée |
|---|---|---|
| Hook [pre-commit](https://pre-commit.com) | avant chaque commit, sur ta machine | fichiers indexés : le commit est refusé si un secret est trouvé |
| Job CI « Secrets » | sur chaque PR et chaque push | **tout l'historique** du dépôt (`fetch-depth: 0`) |

GitHub ajoute un troisième niveau, réglé dans le dépôt : *Secret scanning* et *Push protection*.

À faire une fois par clone :

```bash
pipx install pre-commit   # ou : sudo apt install pre-commit
pre-commit install
```

Le premier commit compile gitleaks dans un environnement isolé (quelques minutes, une seule fois). Pour vérifier tout le dépôt sans commiter : `pre-commit run --all-files`.

**Configuration** (`.gitleaks.toml`) : toutes les règles intégrées de gitleaks (`useDefault = true`), plus la règle `groq-api-key` (`gsk_` suivi de 52 caractères). Une seule exception, commentée : la ligne `TRELLO_KEY` de `extension/config.js`, clé publique par conception. En cas de faux positif, **ne contourne pas le hook** avec `git commit --no-verify` : ajoute une exception ciblée (une ligne précise, jamais un fichier entier) et commentée dans `.gitleaks.toml`.

**Mettre à jour gitleaks** : la version est figée à deux endroits, à changer ensemble pour que le hook et la CI appliquent les mêmes règles :
- `rev:` dans `.pre-commit-config.yaml` ;
- `GITLEAKS_VERSION` et `GITLEAKS_SHA256` dans `.github/workflows/ci.yml` (empreinte de `gitleaks_<version>_linux_x64.tar.gz`, dans le fichier `gitleaks_<version>_checksums.txt` de la release). La CI vérifie cette empreinte avant d'exécuter le binaire.

### Audit des dépendances

Le job CI « Dépendances » cherche les failles connues dans **toutes** les dépendances du projet (directes et transitives, environ 450 paquets décrits par `package-lock.json`) :

| Vérification | Ce qu'elle fait |
|---|---|
| `npm audit --audit-level=high` | compare chaque paquet à la base d'avis de GitHub ; **bloque** à partir d'une gravité *high* |
| `npm audit signatures` | vérifie que chaque paquet installé est bien celui publié sur le registre npm (signatures), et les attestations de provenance quand elles existent |
| OSV-Scanner 2.7.1 | compare `package-lock.json` à la base [OSV](https://osv.dev) (avis GitHub, autres sources et paquets malveillants connus) ; **bloque à partir de *high* (score CVSS ≥ 7)**, comme `npm audit` ; les failles moins graves sont affichées dans le rapport sans bloquer |

En local :

```bash
npm audit --audit-level=high
npm audit signatures
```

Toutes les dépendances npm sont des **outils de développement** : aucune n'est envoyée aux utilisateurs. Une faille dans l'une d'elles menace la machine du développeur, la CI ou la construction du paquet, d'où l'audit des dépendances de développement comprises. Le seul code tiers présent dans l'extension est **Readability**, copié dans `extension/lib/`.

**Readability** est déclaré en `devDependency` avec sa version exacte (`@mozilla/readability`), pour être surveillé par `npm audit`, OSV-Scanner et Dependabot comme le reste. `tests/readability.test.js` vérifie que la copie `extension/lib/Readability.js` est identique, octet pour octet, au fichier du paquet déclaré, et que `extension/THIRD_PARTY_NOTICES.txt` indique la même version. Quand Dependabot propose une nouvelle version, ce test échoue tant que la copie n'est pas à jour :

1. `cp node_modules/@mozilla/readability/Readability.js extension/lib/Readability.js` ;
2. mettre à jour la version dans `extension/THIRD_PARTY_NOTICES.txt` (titre et nom du paquet) et dans « Contenu du dépôt » ci-dessus ;
3. tester l'extension dans Firefox : c'est du code envoyé aux utilisateurs.

**Face à une alerte**, dans cet ordre :

1. **Mettre à jour** : si une version corrigée existe, fusionner la PR de Dependabot, ou mettre à jour la dépendance directe concernée.
2. **Forcer une version saine d'une dépendance transitive** quand la dépendance directe n'est pas encore corrigée : champ [`overrides`](https://docs.npmjs.com/cli/configuring-npm/package-json#overrides) de `package.json`, à retirer dès que possible.
3. **Accepter le risque, par écrit**, seulement si la faille ne peut pas nous concerner (fonction jamais utilisée, outil absent du paquet publié) ou s'il n'existe aucune correction : exception dans un fichier `osv-scanner.toml` avec la raison et une date d'expiration (`ignoreUntil`), mentionnée dans la PR. Ne jamais désactiver le job ni baisser le seuil pour faire passer une PR.

Mettre à jour OSV-Scanner : changer ensemble `OSV_SCANNER_VERSION` et `OSV_SCANNER_SHA256` dans `.github/workflows/ci.yml` (empreinte de `osv-scanner_linux_amd64`, dans le fichier `osv-scanner_SHA256SUMS` de la release).

### Analyse statique (SAST)

Deux outils analysent **le code du projet** sans l'exécuter, à chaque PR :

| Outil | Où | Ce qu'il apporte |
|---|---|---|
| [Semgrep](https://semgrep.dev) 1.187.0 | job CI « SAST » (`ci.yml`) | règles publiques `p/default` et `p/secrets`, plus **les règles propres au projet** (`.semgrep/regles.yml`) ; bloque au moindre résultat |
| [CodeQL](https://codeql.github.com) | workflow `codeql.yml`, aussi chaque dimanche | suit les **flux de données** (une donnée d'une page web qui atteint `innerHTML`, par exemple), suite `security-extended`, sur le JavaScript **et les workflows GitHub Actions** ; résultats dans **Security → Code scanning** |

**Règles Semgrep du projet** (`.semgrep/regles.yml`) :

- `extension-pas-de-html-brut` : dans `extension/`, aucune écriture de `innerHTML` ou `outerHTML`, ni `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, `setTimeout`/`setInterval` avec une chaîne. Le contenu des pages vient de sites tiers : utiliser `textContent` et `document.createElement`.
- `relais-pas-de-secret-dans-les-journaux` : dans `relay/src/`, aucun `console.*` qui contient un jeton, une clé ou un en-tête `Authorization` (les journaux sont lisibles depuis Cloudflare).

Chaque règle est testée par des exemples annotés (`.semgrep/regles.js` : `// ruleid:` doit être détecté, `// ok:` ne doit pas l'être). La CI lance ces tests avant le scan. En local :

```bash
pipx install semgrep==1.187.0
semgrep --test --config .semgrep/regles.yml .semgrep/regles.js
semgrep scan --metrics=off --error --config p/default --config p/secrets --config .semgrep/regles.yml extension relay/src scripts
```

Le code tiers (`extension/lib/Readability.js`, vérifié par empreinte) et les exemples de test Semgrep sont exclus des deux analyses (`paths` dans les règles Semgrep, `.github/codeql/codeql-config.yml` pour CodeQL).

**Bloquer** : « SAST » est un contrôle obligatoire du ruleset, et la règle *Require code scanning results* bloque une PR qui introduit une nouvelle alerte CodeQL de sécurité *high* ou plus.

**Faux positif** : comme pour gitleaks, une exception ciblée et justifiée, jamais la désactivation d'une règle ou d'un fichier entier.

- Semgrep : commentaire sur la ligne, ou celle d'avant, avec **l'identifiant complet** de la règle et la raison, par exemple `// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp -- mot échappé par escapeRx`. Un `// nosemgrep` sans identifiant désactiverait toutes les règles sur la ligne.
- CodeQL : dans Security → Code scanning, **Dismiss alert** avec la raison (*False positive*, *Used in tests*, *Won't fix*) et un commentaire. Exemple : les contrôles d'URL par sous-chaîne du faux `fetch` des tests du relais (*Used in tests*).

Les RegExp construites à partir de variables dans `extension/lib/core.js` sont justifiées par `escapeRx`, qui en fait un texte littéral (ni injection ni ReDoS), et la ville lue dans la page est en plus bornée à 100 caractères. Des tests de `tests/core.test.js` le vérifient : si l'échappement cassait, les exceptions ne seraient plus justifiées.

### Intégrité des versions publiées (SLSA)

Chaque GitHub Release est accompagnée de deux preuves, produites par le workflow **Release** :

| Preuve | Ce qu'elle garantit | Comment |
|---|---|---|
| `SHA256SUMS` | **Intégrité** : le zip téléchargé est identique à celui publié | empreinte SHA-256 calculée par la CI, jointe à la release |
| Attestation de provenance | **Origine** : le zip a été construit par le workflow `release.yml` de ce dépôt, à partir du commit de l'étiquette, sur un runner GitHub | provenance [SLSA](https://slsa.dev/spec/v1.0/provenance) signée **sans clé** par [Sigstore](https://www.sigstore.dev/) avec le jeton OIDC du workflow, inscrite dans le journal public de transparence ; visible dans l'onglet **Actions → Attestations** |

Cela correspond au niveau **SLSA Build L2** (provenance signée par une plateforme de build hébergée). Le niveau L3, qui exige un build isolé du job qui signe, n'est pas visé.

**Vérifier un paquet** téléchargé depuis la page [Releases](https://github.com/MimouniSaad/StageToTrello/releases) (le zip et `SHA256SUMS` dans le même dossier) :

```bash
sha256sum -c SHA256SUMS
gh attestation verify stagetotrello-<version>.zip \
  --repo MimouniSaad/StageToTrello \
  --signer-workflow MimouniSaad/StageToTrello/.github/workflows/release.yml
```

La première commande doit afficher `OK`, la seconde `Verification succeeded!`. Un échec signifie que le fichier a été modifié, ou qu'il ne vient pas du workflow de ce dépôt : ne l'installe pas.

**Version installée depuis AMO** : Mozilla **re-signe** chaque version publiée sur addons.mozilla.org. Le fichier `.xpi` installé est donc différent du zip et ses empreintes ne correspondent pas : c'est normal. L'attestation porte sur le zip de la GitHub Release, c'est-à-dire sur le paquet envoyé à Mozilla.

**Points de vigilance** : l'action `actions/attest` est épinglée par SHA de commit (le job peut écrire dans le dépôt et signer), et les permissions `id-token: write` et `attestations: write` ne sont accordées qu'au job de release.

## Sécurité et confidentialité

- **Clé Groq** : elle n'est **pas** dans l'extension. Elle est enregistrée comme secret du relais Cloudflare (`wrangler secret put GROQ_API_KEY`) et ne doit **jamais** apparaître dans le dépôt Git. En cas de fuite, régénère-la sur la console Groq puis remplace le secret, sans mise à jour de l'extension.
- **Secrets dans le dépôt** : gitleaks bloque les secrets avant le commit et en CI sur tout l'historique (voir [Détection de secrets](#détection-de-secrets-gitleaks)).
- **Dépendances** : failles connues et authenticité des paquets vérifiées en CI à chaque PR (voir [Audit des dépendances](#audit-des-dépendances)).
- **Code** : analyse statique par Semgrep (règles publiques et règles du projet) et CodeQL à chaque PR (voir [Analyse statique](#analyse-statique-sast)).
- **Versions publiées** : chaque release fournit l'empreinte SHA-256 du paquet et une attestation de provenance SLSA signée, vérifiables par tous (voir [Intégrité des versions publiées](#intégrité-des-versions-publiées-slsa)).
- **Jeton Trello** : propre à chaque utilisateur, stocké uniquement dans le profil Firefox (`storage.local`). Il donne accès en lecture et écriture au compte Trello ; l'utilisateur peut le révoquer depuis les réglages de son compte Trello, rubrique applications.
- **Données transmises** : au clic, le début du texte de la page est envoyé au relais, qui le transmet à Groq sans le conserver ; la description est envoyée à Trello. Le relais ne garde que des compteurs quotidiens liés à l'identifiant Trello (2 jours au plus) et un cache d'une heure de la vérification du jeton, sous forme hachée. Le manifeste le déclare (`data_collection_permissions` : `websiteContent`). Consulte les conditions d'utilisation de Groq et n'utilise l'extension que sur des offres publiques, pas sur des pages privées ou sensibles.
- **Permissions** : `activeTab` (lire la page active au clic), `storage`, `identity` (connexion Trello), `notifications` (résultat de l'ajout quand le popup est fermé), et l'accès à `api.trello.com` et au relais `stage-trello-relay.mimsaad03.workers.dev` uniquement. Chaque permission est justifiée dans [`docs/permissions.md`](docs/permissions.md).
- **CSP de l'extension** : le manifeste n'autorise que les scripts du paquet (`script-src 'self'`, ni script en ligne ni `eval`), aucun plugin, et des connexions vers Trello et le relais uniquement (`connect-src`). Le test `tests/manifest.test.js` vérifie que la CSP et les permissions restent cohérentes.

- **Politique de confidentialité** : [`PRIVACY.md`](PRIVACY.md), accessible depuis le lien « Confidentialité » du popup (avant et après la connexion).
- **Signaler une faille** : en privé, jamais dans un ticket public. Voir [`SECURITY.md`](SECURITY.md) (signalement privé de GitHub, délais, périmètre).

## Limites connues

- **40 analyses par jour et par compte Trello** au maximum, comptées par le relais (remise à zéro à minuit UTC, soit 01:00 ou 02:00 en France). Seules les analyses qui trouvent une offre comptent : les offres qui publient un `JobPosting` complet sont ajoutées sans IA et ne comptent pas, et les pages sans offre sont gratuites dans la limite de 20 par jour (au-delà, elles comptent aussi). Quand la limite est atteinte, le popup indique le temps restant avant la réinitialisation.
- Il faut l'**URL directe de l'offre**. Sur une page de liste ou une page générique, l'extension répond « Aucune offre trouvée sur cette page. ».
- Les pages protégées de Firefox (`about:`, boutique d'extensions) ne peuvent pas être lues.
- Sans données `JobPosting`, la description est le texte extrait par Readability : il peut contenir des éléments parasites ; relis la carte en cas de doute.
- Le modèle ne voit que les 10 000 premiers caractères de la page.
- Les quotas gratuits de Groq sont limités (≈ 330 analyses par jour pour tous les utilisateurs, voir la spec) ; en cas de surcharge, le relais passe au modèle suivant, puis l'extension passe au mode de secours.
- Testé sous Linux et Firefox ; non testé sous macOS/Windows ni sous Chrome.

## Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| `✗ config.js manquant ou incomplet` | `extension/config.js` absent, ou `TRELLO_KEY` / `RELAY_URL` vide | Restaurer `extension/config.js` depuis le dépôt (`git checkout extension/config.js`) |
| « Connexion Trello annulée. » sans avoir annulé | URL de redirection absente des « Allowed origins » de l'app Trello | Refaire l'étape 3 de la mise en place |
| « Session Trello expirée, reconnecte-toi. » | Jeton révoqué ou invalide (401) | Cliquer sur **Connecter Trello** |
| `✗ Erreur Trello 4xx : …` | Trello refuse la requête (liste supprimée, droits insuffisants) | Lire le message ; rechoisir le tableau et la liste |
| « Impossible de lire cette page. » | Page protégée de Firefox | Ouvrir l'offre dans un onglet normal |
| « Aucune offre trouvée sur cette page. » | Page générique, liste, lien expiré | Ouvrir l'offre elle-même |
| « Analyse indisponible et offre non détectée automatiquement… » | Relais saturé ou injoignable, et la page ne publie pas de `JobPosting` | Réessayer un peu plus tard |
| Étiquettes absentes ou peu pertinentes | Relais saturé ou injoignable (mode de secours) ou étiquettes sans nom | Vérifier le relais (`curl …/` doit répondre `{"ok":true}`, logs : `npx wrangler tail`) ; nommer les étiquettes Trello ; au besoin, compléter `THEMES` dans `lib/core.js` |
| « Limite de 40 offres par jour atteinte » | Limite quotidienne du relais | Attendre l'heure de réinitialisation affichée |

Pour voir les messages techniques (par exemple « Analyse indisponible ») : `about:debugging#/runtime/this-firefox` → **Examiner** sur l'extension.

## Licence

[MIT](LICENSE). L'extension inclut Mozilla Readability 0.6.0 (Apache-2.0), non modifié : voir [`extension/THIRD_PARTY_NOTICES.txt`](extension/THIRD_PARTY_NOTICES.txt).
