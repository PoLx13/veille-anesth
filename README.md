# DOSE · Daily Updates on Scientific Evidence

*Veille d’Anesthésie, © by Paul Amigo*

**Une application de veille bibliographique et réglementaire en anesthésie, pensée pour les infirmiers anesthésistes (IADE) et les équipes de bloc.**
Elle s’installe sur iPhone comme une vraie app (PWA), fonctionne sans compte, et réunit chaque jour les nouvelles publications, recommandations et textes officiels qui comptent pour la pratique au bloc et en SSPI.

> Outil d’aide à la lecture : il ne remplace ni l’analyse critique des articles, ni les recommandations des sociétés savantes, ni les protocoles de votre établissement.

---

## Ce que fait l’application

### Le point du jour ✦
En tête de page, une synthèse de quelques lignes, rédigée chaque matin par IA :
- les nouveautés marquantes (études, recommandations, avancées technologiques ou réglementaires) ;
- un encadré **« Au bloc »** : ce que cela peut changer concrètement pour notre pratique ;
- chaque affirmation renvoie à sa source.

### Publications
- **Sources** : PubMed, onze grandes revues d’anesthésie (via Crossref, dès leur mise en ligne) et preprints (Europe PMC), sur 1, 7, 14 ou 30 jours, 6 mois ou 1 an (sur les longues périodes : recommandations, méta-analyses, revues systématiques et essais randomisés les plus pertinents).
- **Thèmes** : techniques, ALR, pharmacologie, voies aériennes, SSPI, curarisation, hypotension, ambulatoire, douleur, périopératoire, pédiatrie, réanimation.
- **Niveau de preuve** affiché en couleur (recommandation, méta-analyse, essai randomisé, observationnel, cas / avis) et **effectif** de l’étude.
- **Filtres** : source, type d’étude, « Francophone », « Mes mots-clés » ; recherche plein texte.
- **Tri « Pertinents »** : recommandations et essais des grandes revues sur vos mots-clés en premier.
- **En français** : titres et résumés traduits par l’IA gratuite du serveur (terminologie d’anesthésie), ou par Google en l’absence de serveur ; **« L’essentiel »** : trois lignes rédigées par IA.
- Badge **Nouveau** depuis la dernière visite, partage d’un article en un geste.

### Morphée, l’assistant IA 🤖
Un petit robot anesthésiste, en bas à droite, répond à vos questions de professionnels : doses, protocoles, conduites à tenir, ce qu’il ferait à votre place. Ouvert depuis un article, il en tient compte. IA gratuite (Workers AI) : recoupez toujours avec vos protocoles.

### Lecture et suivi
- **Mode lecture** plein écran, d’un article à l’autre par glissement.
- **À lire** : liste personnelle avec notes, statut facultatif (à lire, à relire, lu ; un second appui le retire).
- **Navigation rapide** : puces pour remonter en haut, descendre en bas ou passer d’un article à l’autre.
- **Export** : PDF, fichier de références pour Zotero / Mendeley (.ris), ou message à envoyer à un collègue.

### Réglementation
Textes du **Journal officiel** (via l’API Légifrance) concernant l’exercice IADE et l’anesthésie, et actualités de la **SFAR**.

### Être prévenu
- **Sélection DOSE** : une dizaine d’études par jour, 30 au maximum sur 30 jours, choisies pour la pratique au bloc (cas cliniques, lettres, protocoles, preprints et études hors bloc écartés) ; « Voir plus » ou « Tout afficher » pour le reste.
- **Newsletter du lundi à 9 h** : 5 à 10 études de la semaine, résumées et analysées, avec liens et miniatures.
- **Notification personnelle chaque matin** : nombre de nouvelles publications, dont recommandations et méta-analyses, et résultats sur **vos** mots-clés.
- **Synchronisation** des articles À lire, notes et mots-clés entre iPhone et ordinateur.

---

## Installation

### 1. L’application (gratuit, indispensable)
Hébergée sur GitHub Pages. Sur iPhone : ouvrir l’adresse du site dans **Safari** → *Partager* → **Sur l’écran d’accueil**.
Toutes les fonctions de lecture, tri, traduction, notes et export marchent sans rien d’autre.

### 2. Le serveur (gratuit, déjà en place)
Un petit serveur **Cloudflare Workers** (`serveur/worker.js`) active le point du jour, « L’essentiel », Morphée, la réglementation, les notifications et la synchronisation. **L’app y est reliée d’office : les utilisateurs n’ont rien à configurer.**

➡️ Pas à pas complet : **[GUIDE-DEPLOIEMENT.md](GUIDE-DEPLOIEMENT.md)**

| Fonction | Service nécessaire |
|---|---|
| Point du jour, L’essentiel | IA gratuite de Cloudflare (Workers AI, modèle Gemma 4), sans clé |
| Journal officiel | compte PISTE (gratuit) |
| Notifications | clés générées par le serveur lui-même |
| Synchronisation | stockage Cloudflare KV (gratuit) |

---

## Structure du dépôt

```
index.html            la page de l’application (HTML et CSS)
app.js                le code de l’application (JavaScript sans dépendance)
logo-dose*.jpg        logo DOSE (versions ordinateur et téléphone)
sw.js                 service worker : hors ligne et notifications
manifest.json         installation sur l’écran d’accueil
brief.jpg             illustration du point du jour (scialytique), dessinée pour l’app
dose-*.png            icônes de l’app (écran d’accueil, notifications)
serveur/worker.js     serveur commun (Cloudflare Worker)
serveur/wrangler.toml configuration pour un déploiement en ligne de commande
GUIDE-DEPLOIEMENT.md  mise en ligne pas à pas
LISEZMOI.md           notes techniques (données stockées, traductions)
```

## Sécurité
- Politique de sécurité du contenu (CSP) : seul le code du site s’exécute, et l’app ne contacte que les services listés.
- Serveur commun ouvert aux seuls utilisateurs de l’app (contrôle de l’origine), avec des limites par appareil et des plafonds quotidiens d’IA.
- Administration protégée par un code, comparé en temps constant, jamais transmis dans une adresse.
- Modifications du code : uniquement par le propriétaire du dépôt ; le serveur se redéploie depuis la branche `main`.

## Confidentialité
- Aucun compte, aucune publicité, aucun traceur.
- Les préférences, notes et articles À lire restent sur l’appareil (et sur **votre** serveur si vous activez la synchronisation).
- Les clés d’API sont stockées uniquement comme secrets du serveur, jamais dans ce dépôt.

## Limites
- Les traductions et synthèses sont automatiques : le texte original fait foi.
- Les résumés sont en anglais à la source ; l’accès au texte intégral dépend de votre abonnement ou de celui de votre établissement (le lien « Accès libre » propose la version gratuite et légale quand elle existe).
- Sur iOS, les notifications exigent que l’app soit installée sur l’écran d’accueil.

---

*Sources de données : NCBI PubMed, Crossref, Europe PMC, Unpaywall, Légifrance (DILA), SFAR. Projet personnel, sans lien avec ces organismes.*
