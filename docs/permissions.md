# Permissions et politique de sécurité du contenu (CSP)

Ce document justifie chaque permission demandée par l'extension et explique la CSP déclarée dans `extension/manifest.json` (#70). Principe suivi : **moindre privilège**, chaque accès a un usage précis dans le code, et rien de plus.

À relire à chaque changement de `permissions`, de `content_security_policy` ou de l'adresse du relais. Le test `tests/manifest.test.js` vérifie automatiquement la cohérence décrite ici.

## Permissions

| Permission | Utilisée dans | Pourquoi | Avertissement affiché à l'installation |
|---|---|---|---|
| `activeTab` | `lib/add.js` (`tabs.executeScript` de `lib/Readability.js` et `lib/page.js`) | Lire l'offre de **l'onglet actif seulement**, et **seulement après une action** de l'utilisateur : clic sur le bouton de la barre d'outils ou raccourci `Alt+Shift+S`. | Aucun |
| `storage` | `popup.js`, `background.js`, `lib/add.js` | Conserver le jeton Trello, le tableau et la liste choisis, l'option « auto » et la copie locale du compteur quotidien. Stockage local au profil (`storage.local`), jamais synchronisé. | Aucun |
| `identity` | `background.js` (`identity.launchWebAuthFlow`) | Connexion OAuth à Trello : l'utilisateur autorise l'application sur trello.com et l'extension reçoit le jeton, sans copier-coller. | Aucun |
| `notifications` | `background.js` (`notifications.create`) | Indiquer le résultat de l'ajout (carte créée ou erreur) quand le popup est déjà fermé. | « Afficher des notifications » |
| `https://api.trello.com/*` | `lib/trello.js` | Lire les tableaux, listes et étiquettes, créer la carte. | « Accéder à vos données pour api.trello.com » |
| `https://stage-trello-relay.mimsaad03.workers.dev/*` | `lib/relay.js` | Appeler le relais, qui garde la clé Groq et applique la limite quotidienne. | « Accéder à vos données pour … workers.dev » |

### Permissions volontairement absentes

| Permission | Pourquoi on s'en passe |
|---|---|
| `<all_urls>`, `*://*/*` | `activeTab` suffit : l'accès à la page n'est accordé qu'au clic et qu'à l'onglet actif. Aucun script ne tourne en permanence sur les sites visités (pas de `content_scripts` dans le manifeste). |
| `tabs` | L'extension n'a pas besoin de l'adresse ni du titre des autres onglets ; `activeTab` donne l'accès nécessaire à l'onglet courant. |
| `cookies`, `history`, `webRequest` | Aucun usage. |
| `unlimitedStorage` | Les données stockées tiennent en quelques kilo-octets. |

## Politique de sécurité du contenu (CSP)

```
script-src 'self'; object-src 'none'; connect-src https://api.trello.com https://stage-trello-relay.mimsaad03.workers.dev
```

La CSP s'applique aux **pages de l'extension** : le popup (`popup.html`) et le script d'arrière-plan. C'est une défense en profondeur : si une donnée extérieure (titre d'offre, nom de tableau Trello) parvenait un jour à injecter du code dans le popup, ce code ne pourrait ni s'exécuter, ni envoyer le jeton Trello ailleurs que chez Trello ou au relais.

| Directive | Effet |
|---|---|
| `script-src 'self'` | Seuls les fichiers JavaScript du paquet s'exécutent : ni script en ligne, ni `eval`, ni bibliothèque chargée depuis Internet. |
| `object-src 'none'` | Aucun contenu `<object>` ou `<embed>`. |
| `connect-src` | `fetch` n'est autorisé que vers l'API Trello et le relais. C'est l'apport principal par rapport à la CSP par défaut de Firefox, qui ne limite pas les connexions. |

### Choix et limites

- **Pas de `default-src`** : il s'appliquerait aussi aux styles et aux images. Le popup utilise un bloc `<style>` et des images `data:` dans son CSS, qui seraient bloqués. Les directives utiles à la sécurité (scripts, plugins, connexions) sont déclarées explicitement.
- **Hôtes identiques** dans `connect-src` et dans les permissions : une permission d'hôte autorise la requête cross-origin, la CSP interdit tout le reste. Si l'adresse du relais change (domaine personnalisé, #74), il faut modifier `config.js`, les permissions **et** la CSP ; le test `tests/manifest.test.js` échoue sinon.
- **`identity.launchWebAuthFlow`** ouvre trello.com dans une fenêtre gérée par Firefox : il n'est pas concerné par `connect-src`.
- **Le script injecté dans la page de l'offre** (`lib/page.js` et Readability) n'est pas soumis à cette CSP : c'est un script de contenu, qui tourne dans le contexte de la page web visitée. Il ne fait que lire le DOM et renvoyer du texte ; il ne fait aucune requête réseau.
- Le code est vérifié par ailleurs : ESLint et la règle Semgrep du projet interdisent le HTML brut (`innerHTML`) et le code dynamique (`eval`, `new Function`) dans l'extension (#63).

## Vérifier après une modification

1. `npm test` : `tests/manifest.test.js` contrôle la CSP, les permissions et l'absence de script en ligne dans le popup.
2. `npm run lint` : `web-ext lint` valide le manifeste pour AMO.
3. Test manuel dans Firefox (`about:debugging` → Ce Firefox → Charger un module temporaire → `extension/manifest.json`), console du popup ouverte (bouton **Inspecter**) pour repérer tout message `Content-Security-Policy` :
   - connexion à Trello, puis déconnexion ;
   - choix du tableau et de la liste ;
   - ajout d'une offre depuis le popup, puis avec le raccourci `Alt+Shift+S` ;
   - option « auto » ;
   - notification de résultat, popup fermé ;
   - lien « Confidentialité ».

## Vérifier que la CSP bloque

Le test manuel ci-dessus montre que la CSP **ne casse rien**. Ces essais montrent qu'elle **bloque** ce qu'elle doit bloquer : ils simulent, depuis la console, ce que ferait un code injecté dans le popup.

### Se placer dans le bon contexte

La console doit s'exécuter **dans la page du popup** ; sinon les résultats ne prouvent rien.

1. `about:debugging` → Ce Firefox → **Inspecter** sur StageToTrello.
2. Dans la boîte à outils, menu **⋯** → **Désactiver le masquage automatique des popups** (sinon le popup se ferme dès qu'on clique dans la console).
3. Ouvrir le popup depuis la barre d'outils.
4. Icône de sélection de cadre (_Select an iframe as the currently targeted document_) → choisir la ligne qui se termine par `/popup.html`.
5. Vérifier :
   ```js
   location.href; // attendu : "moz-extension://…/popup.html"
   ```

> **Piège** : si les messages CSP citent la directive `default-src 'none'`, la console n'est pas dans le popup mais dans une page de secours des outils de développement de Firefox (l'arrière-plan, non persistant, était arrêté). Cette page bloque **toutes** les connexions, Trello compris : recommencer à l'étape 3.

### Essais et résultats attendus

| Essai | Commande | Attendu |
|---|---|---|
| Connexion vers un site non autorisé (vol de jeton simulé) | `fetch("https://api.github.com/zen").then(r => r.text()).then(console.log, console.error)` | `NetworkError` et message CSP citant **notre** directive `connect-src https://api.trello.com https://stage-trello-relay.mimsaad03.workers.dev` |
| API Trello autorisée | `fetch("https://api.trello.com/1/members/me").then(r => console.log("Trello :", r.status))` | `Trello : 401` (pas de jeton envoyé), aucun message CSP |
| Relais autorisé | `fetch("https://stage-trello-relay.mimsaad03.workers.dev/").then(r => console.log("Relais :", r.status))` | un code HTTP (404, 405…), aucun message CSP |
| Script en ligne injecté | `const s = document.createElement("script"); s.textContent = 'console.log("INJECTÉ")'; document.body.append(s);` | « INJECTÉ » ne s'affiche pas ; message CSP (`script-src`) |
| Gestionnaire d'événement injecté | `document.body.insertAdjacentHTML("beforeend", '<img src="x" onerror="console.log(1)">')` | `1` ne s'affiche pas ; message CSP (`script-src`) |
| Script distant | `const r = document.createElement("script"); r.src = "https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js"; document.body.append(r);` | script non chargé ; message CSP (`script-src`) |

`api.github.com` est choisi exprès : il autorise les requêtes venant d'autres sites (en-têtes CORS ouverts). Sans `connect-src`, la requête réussirait ; avec un site sans CORS, elle échouerait de toute façon et l'essai ne prouverait rien.

Le premier essai peut aussi être lancé dans la console de l'arrière-plan (même CSP).

### Ce que la CSP explicite apporte

Pour le constater, charger une version d'avant #70 et relancer le premier essai : la requête vers GitHub **réussit**.

| Essai | CSP par défaut de Firefox (avant #70) | CSP explicite (#70) |
|---|---|---|
| Connexion vers un site non autorisé | passe | bloquée (`connect-src`) |
| Connexion vers Trello et le relais | passe | passe |
| Script injecté, `onerror`, script distant | déjà bloqués | bloqués |

Ces essais sont manuels ; ils pourront être automatisés avec les tests de bout en bout dans Firefox headless (#115).
