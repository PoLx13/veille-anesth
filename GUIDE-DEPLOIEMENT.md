# Guide de déploiement : DOSE · Veille d’Anesthésie

Deux parties, toutes deux gratuites :

- **A. L'app** (GitHub Pages) : indispensable. Toutes les fonctions de tri, lecture, notes et export marchent avec elle seule.
- **B. Le serveur** (Cloudflare Workers) : facultatif. Il active la réglementation, « L'essentiel », les notifications, l'e-mail hebdomadaire et la synchronisation.

Comptez 15 minutes pour A et 30 minutes pour B (hors délais d'activation des comptes externes).

---

## A. Mettre l'app en ligne (GitHub Pages)

1. Créez un compte sur **github.com** si besoin.
2. **New repository** → nom `veille-anesth` → *Public* → *Create repository*.
3. *uploading an existing file* → déposez **tous les fichiers à la racine du zip** (`index.html`, `sw.js`, `manifest.json`, `hero.jpg`, les icônes). Le dossier `serveur/` n'est pas nécessaire ici. → *Commit changes*.
4. **Settings → Pages** → *Source* : « Deploy from a branch », branche `main`, dossier `/ (root)` → *Save*.
5. Au bout d'une à deux minutes, l'adresse s'affiche : `https://VOTRE-IDENTIFIANT.github.io/veille-anesth/`.
6. Sur l'iPhone, ouvrez cette adresse dans **Safari**, puis *Partager → Sur l'écran d'accueil*.

**Mettre à jour plus tard** : remplacez les fichiers sur GitHub (*Add file → Upload files*). Le numéro `VERSION` de `sw.js` change à chaque version que je vous fournis, ce qui force l'iPhone à se mettre à jour. Il suffit de fermer et rouvrir l'app.

---

## B. Installer le serveur (Cloudflare Workers)

### Installation réalisée pour ce dépôt (novembre 2026)
- Worker **`veille-anesth`** : https://veille-anesth.asoulet-paul.workers.dev
- Le Worker est **relié au dépôt GitHub** (Workers Builds, dossier racine `/serveur`) : chaque envoi sur `main` le redéploie automatiquement.
- Stockage KV `veille-kv`, origine autorisée, modèle d'IA et tâches planifiées : définis dans `serveur/wrangler.toml`. Ne les modifiez pas dans le tableau de bord, car le prochain déploiement les écraserait.
- Les secrets (`APP_TOKEN`, puis les clés) se saisissent dans le tableau de bord : **Worker → Settings → Variables and Secrets → Add variable → Type : Secret**. Les déploiements les conservent.

### Pour refaire l'installation sur un autre compte
1. Créez un compte gratuit sur **dash.cloudflare.com**.
2. **Storage & databases → Workers KV → Create** → nom `veille-kv`, puis reportez son identifiant dans `serveur/wrangler.toml` (`kv_namespaces`).
3. Adaptez `ALLOWED_ORIGIN` et `VAPID_SUBJECT` dans `wrangler.toml` à votre adresse GitHub Pages, puis envoyez sur GitHub.
4. **Workers & Pages → Create → Connect GitHub** → autorisez l'application Cloudflare (sur ce seul dépôt), choisissez le dépôt, puis dans *Advanced settings* : **Path** `/serveur`. Désactivez les *Preview builds*, puis lancez **Deploy**.
5. Ajoutez le secret **`APP_TOKEN`** : un code d'au moins 16 caractères. La page `/setup` signale un code trop court.

### B5. Vérifier
Ouvrez `https://veille-anesth.VOTRE-COMPTE.workers.dev/setup` et saisissez votre code d'accès dans le champ prévu. Le code n'est jamais mis dans l'adresse. La page indique ce qui est configuré et propose des boutons de test.

Puis, dans l'app : **roue dentée → Serveur de veille** → collez l'adresse du Worker et le code → **Tester la connexion**.

---

## C. Activer chaque fonction (au choix)

### Notifications du matin
1. Sur la page `/setup`, cliquez sur **« Générer des clés de notification »** : deux clés s'affichent. Ajoutez-les comme **secrets** : `VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY`.
2. `VAPID_SUBJECT` est déjà défini dans `wrangler.toml` (adresse de l'app).
3. Sur l'iPhone, ouvrez l'app **depuis l'icône de l'écran d'accueil** (c'est obligatoire sous iOS). Allez dans **Réglages → Notifications → Activer**, puis acceptez.
4. Test : bouton « Envoyer une notification maintenant » sur `/setup`.
   ⚠️ Chaque clic sur « Générer » produit une nouvelle paire : copiez les deux valeurs du même affichage.

### « Le point du jour » et « L'essentiel » (IA gratuite)
Rien à faire : le serveur utilise **Workers AI**, l'IA intégrée à Cloudflare, via la liaison `AI` déclarée dans `serveur/wrangler.toml`.
- **Modèle** : Gemma 4 (`@cf/google/gemma-4-26b-a4b-it`), disponible sur l'offre gratuite. Pour en changer, modifiez la variable `AI_MODEL` dans `wrangler.toml`.
- **Gratuit** : le quota offert est de 10 000 « neurones » par jour. Une synthèse « L'essentiel » en consomme environ 20, le point du jour environ 60.
- **Plafond** : `AI_DAILY_MAX` (150 synthèses « L'essentiel » par jour) protège le quota. Au-delà, ou si le quota est épuisé, l'app affiche « quota gratuit d'IA du jour atteint » et tout reprend le lendemain.
- **Coût** : aucune carte bancaire. Sans l'offre payante de Cloudflare, rien ne peut jamais être facturé.
- Chaque synthèse est mise en cache : relire un article ne consomme rien.
- **Morphée** (discussion) utilise la même IA gratuite. Il est limité par `CHAT_DAILY_MAX` (200 questions par jour par défaut).
- **Test** : lien « Régénérer le point du jour » sur `/setup`.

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

### E-mail du lundi
1. Créez un compte gratuit sur **resend.com**, puis une clé API. Ajoutez-la comme secret `RESEND_API_KEY`.
2. Ajoutez la variable `EMAIL_TO` = votre adresse. Sans domaine vérifié chez Resend, l'envoi ne fonctionne que vers l'adresse de votre compte Resend.
3. Test : bouton « Envoyer l'e-mail hebdomadaire maintenant » sur `/setup`.
   Les titres sont aussi traduits en français par l'IA gratuite.

### Synchronisation iPhone ↔ PC
Dans l'app sur l'iPhone, allez dans **Réglages → Synchronisation → Générer un code**. Recopiez ce code sur le PC, avec la même adresse de serveur et le même code d'accès, puis touchez **Synchroniser maintenant**.
Ensuite, chaque modification (articles À lire, notes, statuts, mots-clés) est envoyée automatiquement. À l'ouverture, l'app récupère la version la plus récente.

### Clé NCBI (PubMed)
Elle est facultative, mais utile si vous actualisez souvent. Créez-la sur ncbi.nlm.nih.gov (*Account settings → API Key Management*). Collez-la dans les réglages de l'app, et ajoutez-la si vous voulez comme secret `NCBI_API_KEY` du serveur.

---

## Sécurité
- Le code d'accès (`APP_TOKEN`) protège tout ce qui coûte ou stocke : réglementation, IA, synchronisation et abonnements. Ne le partagez pas, et ne l'écrivez pas dans GitHub.
- Les clés (PISTE, Resend, VAPID) restent sur le serveur, en **secrets** : l'app ne les voit jamais.
- Le code de synchronisation sert d'identifiant à vos données : choisissez celui que génère l'app plutôt qu'un mot simple.

## Déploiement en ligne de commande (pour les curieux)
Le fichier `serveur/wrangler.toml` est prêt à l'emploi :
```
npm install -g wrangler
wrangler login
wrangler kv namespace create KV        # reportez l'id dans wrangler.toml
wrangler secret put APP_TOKEN          # puis les autres secrets
wrangler deploy
```
