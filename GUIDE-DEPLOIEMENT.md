# Guide de déploiement : DOSE · Veille d’Anesthésie

Deux parties, toutes deux gratuites :

- **A. L'app** (GitHub Pages) : indispensable. Toutes les fonctions de tri, lecture, notes et export marchent avec elle seule.
- **B. Le serveur** (Cloudflare Workers) : il active le point du jour, la réglementation, « L'essentiel », Morphée, les notifications et la synchronisation.

**Pour les utilisateurs, il n'y a rien à configurer.** L'app est reliée d'office au serveur commun : il suffit de l'installer sur l'écran d'accueil. Ce guide ne concerne que l'administrateur.

Comptez 15 minutes pour A et 30 minutes pour B (hors délais d'activation des comptes externes).

---

## A. Mettre l'app en ligne (GitHub Pages)

1. Créez un compte sur **github.com** si besoin.
2. **New repository** → nom `veille-anesth` → *Public* → *Create repository*.
3. *uploading an existing file* → déposez **tous les fichiers à la racine du zip** (`index.html`, `app.js`, `sw.js`, `manifest.json`, `logo-dose.jpg`, `logo-dose-m.jpg`, `brief.jpg`, les icônes `dose-*.png`). Le dossier `serveur/` n'est pas nécessaire ici. → *Commit changes*.
4. **Settings → Pages** → *Source* : « Deploy from a branch », branche `main`, dossier `/ (root)` → *Save*.
5. Au bout d'une à deux minutes, l'adresse s'affiche : `https://VOTRE-IDENTIFIANT.github.io/veille-anesth/`.
6. Sur l'iPhone, ouvrez cette adresse dans **Safari**, puis *Partager → Sur l'écran d'accueil*.

**Mettre à jour plus tard** : chaque envoi sur la branche `main` met l'app à jour en une à deux minutes. Le numéro `VERSION` de `sw.js` change à chaque version, ce qui force l'iPhone à se mettre à jour : il suffit de fermer et rouvrir l'app.
Un changement d'icône d'écran d'accueil n'est pris en compte qu'en supprimant puis réinstallant l'app sur l'iPhone.

---

## B. Installer le serveur (Cloudflare Workers)

### Installation réalisée pour ce dépôt (novembre 2026)
- Worker **`veille-anesth`** : https://veille-anesth.asoulet-paul.workers.dev
- Le Worker est **relié au dépôt GitHub** (Workers Builds, dossier racine `/serveur`) : chaque envoi sur `main` le redéploie automatiquement.
- Stockage KV `veille-kv`, origine autorisée, modèle d'IA, limites par appareil et tâche planifiée : définis dans `serveur/wrangler.toml`. Ne les modifiez pas dans le tableau de bord, car le prochain déploiement les écraserait.
- L'adresse du serveur est inscrite dans l'app (`DEFAULT_SERVER`, au début de `app.js`). Si vous changez de serveur, modifiez cette ligne.
- Les secrets (`APP_TOKEN`, puis les clés) se saisissent dans le tableau de bord : **Worker → Settings → Variables and Secrets → Add variable → Type : Secret**. Les déploiements les conservent.

### Pour refaire l'installation sur un autre compte
1. Créez un compte gratuit sur **dash.cloudflare.com**.
2. **Storage & databases → Workers KV → Create** → nom `veille-kv`, puis reportez son identifiant dans `serveur/wrangler.toml` (`kv_namespaces`).
3. Adaptez `ALLOWED_ORIGIN` et `VAPID_SUBJECT` dans `wrangler.toml` à votre adresse GitHub Pages, puis envoyez sur GitHub.
4. **Workers & Pages → Create → Connect GitHub** → autorisez l'application Cloudflare (sur ce seul dépôt), choisissez le dépôt, puis dans *Advanced settings* : **Path** `/serveur`. Désactivez les *Preview builds*, puis lancez **Deploy**.
5. Ajoutez le secret **`APP_TOKEN`** : c'est le **code d'administration**, d'au moins 16 caractères. La page `/setup` signale un code trop court. Les utilisateurs n'en ont pas besoin.
6. Dans `app.js`, remplacez l'adresse de `DEFAULT_SERVER` par celle de votre Worker, puis envoyez sur GitHub.

### B5. Vérifier
Ouvrez `https://veille-anesth.VOTRE-COMPTE.workers.dev/setup` et saisissez votre code d'administration dans le champ prévu. Le code n'est jamais mis dans l'adresse. La page indique ce qui est configuré et propose des boutons de test.

Dans l'app, **roue dentée → Serveur de veille** doit afficher « Connecté au serveur DOSE ».
Pour l'administrateur seulement : **Administration (facultatif)** → collez le code → **Tester la connexion**. Avec le code, l'app affiche l'état détaillé du serveur, et vos mots-clés servent aussi au classement du point du jour commun.

---

## C. Activer chaque fonction (au choix)

### Notifications du matin
1. Sur la page `/setup`, cliquez sur **« Générer des clés de notification »** : deux clés s'affichent. Ajoutez-les comme **secrets** : `VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY`.
2. `VAPID_SUBJECT` est déjà défini dans `wrangler.toml` (adresse de l'app).
3. Chaque utilisateur, sur son iPhone, ouvre l'app **depuis l'icône de l'écran d'accueil** (c'est obligatoire sous iOS), va dans **Réglages → Notifications → Activer**, puis accepte. Aucun code n'est demandé.
   Les notifications sont **personnelles** : le message du matin ajoute le nombre de publications qui touchent les mots-clés de cet appareil. Quand l'utilisateur modifie ses mots-clés, son abonnement suit automatiquement.
4. Test : bouton « Envoyer une notification maintenant » sur `/setup`.
   ⚠️ Chaque clic sur « Générer » produit une nouvelle paire : copiez les deux valeurs du même affichage.

### « Le point du jour » et « L'essentiel » (IA gratuite)
Rien à faire : le serveur utilise **Workers AI**, l'IA intégrée à Cloudflare, via la liaison `AI` déclarée dans `serveur/wrangler.toml`.
- **Modèle** : Gemma 4 (`@cf/google/gemma-4-26b-a4b-it`), disponible sur l'offre gratuite. Pour en changer, modifiez la variable `AI_MODEL` dans `wrangler.toml`.
- **Gratuit** : le quota offert est de 10 000 « neurones » par jour. Une synthèse « L'essentiel » en consomme environ 20, le point du jour environ 60.
- **Plafond** : `AI_DAILY_MAX` (150 synthèses « L'essentiel » par jour, tous utilisateurs confondus) protège le quota. Avec beaucoup d'utilisateurs, augmentez-le dans `wrangler.toml`, sans dépasser ce que permet le quota gratuit. Au-delà, ou si le quota est épuisé, l'app affiche « quota gratuit d'IA du jour atteint » et tout reprend le lendemain.
- **Coût** : aucune carte bancaire. Sans l'offre payante de Cloudflare, rien ne peut jamais être facturé.
- Chaque synthèse est mise en cache : relire un article ne consomme rien.
- **Morphée** (discussion) utilise la même IA gratuite. Il est limité par `CHAT_DAILY_MAX` (200 questions par jour par défaut, tous utilisateurs confondus).
- **Test** : lien « Régénérer le point du jour » sur `/setup`.

### Newsletter du lundi (9 h)

Chaque utilisateur s'inscrit dans **Réglages → Newsletter du lundi** et confirme son adresse par un e-mail (double opt-in). Chaque lundi à 9 h (heure de Paris), le serveur envoie les 5 à 10 études de la semaine les plus utiles au bloc, avec un résumé, ce qu'il faut retenir, la principale limite et un lien vers l'étude. Chaque e-mail contient un lien de désinscription en un clic.

**Comment les études sont choisies** (`serveur/newsletter.js`) :
1. PubMed, 7 derniers jours, même requête que l'app ;
2. exclusions : cas cliniques, lettres, éditoriaux, protocoles, études animales ou de laboratoire, réanimation pure, douleur chronique, enseignement et organisation, obstétrique, chirurgie cardiaque, thoracique et neurochirurgie ;
3. classement : niveau de preuve (lu dans le type PubMed puis dans le résumé), grande revue, thèmes du bloc ;
4. les 14 meilleures sont lues par l'IA gratuite, qui note leur pertinence pour notre bloc (0 à 10), traduit le titre et rédige résumé, point à retenir et limite **à partir du seul résumé de l'étude** ; seules les études notées 6 ou plus sont retenues, 3 au plus par thème.

La sélection est préparée le lundi vers 7 h 30, puis envoyée à 9 h.

**Mise en route (une fois)** : l'envoi d'e-mails à n'importe quelle adresse demande un **nom de domaine** (environ 10 € par an) et un service d'envoi.
1. Achetez un nom de domaine (par exemple chez Cloudflare : *Domain Registration → Register Domains*).
2. Créez un compte gratuit sur **resend.com** (3 000 e-mails par mois, 100 par jour) — ou sur **brevo.com** (300 par jour, voir plus bas). Dans *Domains → Add Domain*, ajoutez votre domaine et créez les enregistrements DNS indiqués (automatique si le domaine est chez Cloudflare). Attendez le statut *Verified*.
3. Dans Resend, *API Keys → Create API Key* (permission *Sending access*).
4. Dans Cloudflare, Worker `veille-anesth` → *Settings → Variables and Secrets* :
   - secret **`RESEND_API_KEY`** : la clé Resend ;
   - secret **`NEWSLETTER_FROM`** : l'expéditeur, par exemple `DOSE <newsletter@votre-domaine.fr>`.
5. Sur la page `/setup` : **Préparer la sélection de la semaine**, puis **Aperçu**, puis **Envoyer le test** à votre adresse.

**Limité pour rester gratuit.** Le serveur compte chaque e-mail envoyé (confirmations, tests et newsletter) et refuse d'aller au-delà de l'offre gratuite :

| Service | Offre gratuite | Plafond appliqué | Inscrits au maximum |
|---|---|---|---|
| Resend (`RESEND_API_KEY`) | 100 e-mails/jour, 3 000/mois | 95/jour, 2 900/mois | 80 |
| Brevo (`BREVO_API_KEY`) | 300 e-mails/jour | 290/jour, 8 700/mois | 250 |

- Quand la liste est pleine, l'app affiche « la liste est complète » et l'inscription est refusée.
- Si le plafond du jour est atteint (par exemple après beaucoup de tests), le reste de la newsletter part le lendemain matin, automatiquement.
- Les variables `NL_DAILY_MAX`, `NL_MONTHLY_MAX` et `NL_MAX_SUBSCRIBERS` permettent de **baisser** ces plafonds ; elles ne peuvent pas les dépasser.
- Bouton **Quota gratuit utilisé** sur la page `/setup` : inscrits, envois du jour et du mois.

**Boîte principale plutôt que « Promotions » (Gmail).** Le classement est décidé par Gmail, rien ne le garantit. Pour mettre toutes les chances de son côté :
- mise en page visuelle par défaut (bannière, miniatures, boutons) ; une version « lettre » plus sobre existe (variable `NL_STYLE = lettre`), mais elle n’a pas évité « Promotions » lors de nos essais ;
- l’e-mail de confirmation demande d’ajouter l’expéditeur aux contacts : les messages d’un contact arrivent en principe dans « Principale » ;
- si un message arrive dans « Promotions », le faire glisser vers « Principale » et accepter quand Gmail propose de le faire pour les suivants.

Brevo (gratuit, 300 e-mails par jour) peut remplacer Resend : créez un compte sur brevo.com, déclarez l'adresse d'expédition (ou authentifiez votre domaine, recommandé pour ne pas finir en courrier indésirable), créez une clé API, puis mettez-la dans le secret **`BREVO_API_KEY`** à la place de `RESEND_API_KEY`. Les miniatures des études sont dans le dossier `nl/` de l'app (une image par thème).

### Journal officiel (Légifrance)
1. Créez un compte sur **piste.gouv.fr**. L'activation peut prendre quelques jours.
2. Dans *Applications*, créez une application, puis abonnez-la à l'API **Légifrance** et acceptez les CGU.
3. Copiez les identifiants OAuth et ajoutez-les comme secrets `PISTE_CLIENT_ID` et `PISTE_CLIENT_SECRET`.
4. Test : bouton « Tester la réglementation » sur `/setup`.
5. Les recherches par défaut sont « infirmier anesthésiste », « infirmiers anesthésistes », « anesthésie-réanimation », « surveillance post-interventionnelle », « anesthésie » et « profession d'infirmier ». Pour les changer, ajoutez la variable `REG_QUERIES`, par exemple `["infirmier anesthésiste","pratique avancée"]`.

> ⚠️ Je n'ai pas pu consulter la documentation détaillée des réponses de l'API Légifrance. Le serveur les lit de façon tolérante, mais si le test renvoie une erreur ou une liste vide alors que des textes existent, envoyez-moi le message affiché.

### Sociétés savantes (flux RSS)
Par défaut, le serveur lit le flux d'actualités de la SFAR (`https://sfar.org/feed/`). Je n'ai pas pu joindre ce flux pour le vérifier : le test `/setup/reg` indiquera s'il répond.
Pour ajouter d'autres sources, créez la variable `RSS_FEEDS`. `filter` est facultatif : seuls les articles qui contiennent l'un de ces mots sont gardés.
```json
[{"name":"SFAR","url":"https://sfar.org/feed/"},
 {"name":"Autre site","url":"https://exemple.fr/feed/","filter":"IADE|infirmier anesthésiste"}]
```

### Synchronisation iPhone ↔ PC
Dans l'app sur l'iPhone, allez dans **Réglages → Synchronisation → Générer un code**. Recopiez ce code dans l'app sur le PC, puis touchez **Synchroniser maintenant**. Aucun autre réglage n'est nécessaire.
Ensuite, chaque modification (articles À lire, notes, statuts, mots-clés) est envoyée automatiquement. À l'ouverture, l'app récupère la version la plus récente.

### Clé NCBI (PubMed)
Elle est facultative, mais utile si vous actualisez souvent. Créez-la sur ncbi.nlm.nih.gov (*Account settings → API Key Management*). Collez-la dans les réglages de l'app, et ajoutez-la si vous voulez comme secret `NCBI_API_KEY` du serveur.

---

### Statistiques de fréquentation (anonymes)

Page `/setup` → onglet **Statistiques** : visiteurs (appareils distincts), visites, durée moyenne et totale, part d'utilisation en app installée, visites par jour, fonctions utilisées, villes, appareils, liste des visiteurs et des dernières visites (ville, IP tronquée, appareil, durée, activité).

- Stockage : base **D1 `dose-stats`** (liaison `DB`, hébergée dans l'Union européenne), gratuite jusqu'à 100 000 écritures par jour.
- Conçu pour l'exemption de consentement de la CNIL (mesure d'audience) : identifiant aléatoire d'appareil renouvelé tous les 13 mois, IP tronquée (dernier octet masqué), ville déduite par Cloudflare, aucun contenu saisi (ni recherche, ni question), aucun service tiers, effacement automatique après 13 mois, information dans l'avertissement de l'app.
- Bouton **Effacer toutes les statistiques** dans l'onglet Sécurité.

### Règle « aucun mirage »

DOSE n'affiche jamais une étude ou un texte réglementaire produit par l'IA : publications et réglementation viennent toujours des sources (PubMed, Crossref, Europe PMC, Légifrance, SFAR), avec leur lien d'origine. L'IA se limite à résumer ce qu'on lui fournit, sous contrôle :
- **chiffres vérifiés** : chaque chiffre écrit par l'IA (point du jour, « L'essentiel », newsletter) doit figurer dans le texte source ; sinon l'IA réécrit une fois, puis le texte est écarté (« L'essentiel » renvoie au résumé original, le point du jour se limite à la liste des documents du jour, l'étude n'entre pas dans la newsletter) ;
- **Morphée** ne cite aucune étude de mémoire (auteurs, « et al. », année d'essai, revue, DOI) : seulement les sociétés savantes et le RCP ; une référence détectée est réécrite, puis retirée avec un avertissement.

## Sécurité
- **Fonctions ouvertes à tous les utilisateurs de l'app**, sans code : point du jour, réglementation, « L'essentiel », Morphée, traduction, notifications, synchronisation et inscription à la newsletter.
- **Newsletter** : inscription confirmée par e-mail (une demande par adresse et par heure au plus), validation par un bouton (les antivirus de messagerie qui ouvrent les liens ne valident rien), désinscription en un clic. Les adresses ne sont stockées que dans le KV du Worker. Le serveur les réserve à l'app publiée : une demande venue d'un autre site est refusée.
- **Limites par appareil** (Rate Limiting de Cloudflare, gratuit) : 12 demandes d'IA et 60 demandes au total par minute. Les plafonds quotidiens `AI_DAILY_MAX` et `CHAT_DAILY_MAX` protègent en plus le quota gratuit d'IA.
- **Le code d'administration (`APP_TOKEN`)** protège la page `/setup` (tests, envoi de notifications, clés), l'état du serveur, l'actualisation forcée de la réglementation et les mots-clés communs du point du jour. Ne le partagez pas, et ne l'écrivez pas dans GitHub.
- **Changer le code d'administration** : page `/setup` → « Code d'administration ». Le nouveau code (16 caractères au moins) est rangé sous forme d'empreinte (PBKDF2) dans le KV ; dès lors, `APP_TOKEN` n'est plus accepté. Remplacez aussi le code dans l'app (réglages → Administration). **Code oublié** : dans Cloudflare, *Storage & Databases → KV → veille-kv*, supprimez la clé `admin:pw` ; `APP_TOKEN` redevient le code valable.
- **Inscrits à la newsletter** : page `/setup` → « Voir les adresses inscrites » (adresse, date, bouton « Retirer »). Ces adresses sont des données personnelles : à ne pas diffuser.
- Limite : un script hors navigateur peut imiter l'app. Les limites par appareil et les plafonds quotidiens bornent alors l'usage du quota gratuit.
- Les clés (PISTE, Resend, VAPID) restent sur le serveur, en **secrets** : l'app ne les voit jamais.
- Le code de synchronisation sert d'identifiant à vos données : choisissez celui que génère l'app plutôt qu'un mot simple.

## Déploiement en ligne de commande (pour les curieux)
Le fichier `serveur/wrangler.toml` est prêt à l'emploi :
```
npm install -g wrangler
wrangler login
wrangler kv namespace create KV        # reportez l'id dans wrangler.toml
wrangler secret put APP_TOKEN          # code d'administration, puis les autres secrets
wrangler deploy
```
