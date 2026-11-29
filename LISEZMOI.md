# DOSE · Veille d’Anesthésie

Application web installable sur iPhone (PWA) pour la veille bibliographique et réglementaire en anesthésie.

## Contenu
| Fichier | Rôle |
|---|---|
| `index.html` | la page de l'application |
| `app.js` | le code de l'application |
| `logo-dose.jpg`, `logo-dose-m.jpg` | logo DOSE (ordinateur / téléphone) |
| `sw.js` | service worker : ouverture hors ligne et notifications |
| `manifest.json`, `icon-*.png` | installation sur l'écran d'accueil |
| `hero.jpg` | image floutée du bandeau (moniteur d'anesthésie, 20 Ko) |
| `brief.jpg` | photo du « point du jour » (scialytique, 8 Ko) |
| `serveur/worker.js` | serveur facultatif (Cloudflare Worker) |
| `serveur/wrangler.toml` | configuration pour un déploiement en ligne de commande |
| `GUIDE-DEPLOIEMENT.md` | mise en ligne pas à pas (app et serveur) |

## Fonctions
**Sans serveur**
- PubMed, grandes revues (Crossref) et preprints (Europe PMC), sur 7, 14 ou 30 jours.
- Thèmes : techniques, ALR, pharmacologie, voies aériennes, SSPI, curarisation, hypotension, ambulatoire, douleur, périopératoire, pédiatrie, réanimation. Obstétrique, chirurgie cardiaque et neurochirurgie (non pratiquées) sont reléguées en bas du tri « Pertinents » et du point du jour.
- Filtres : source, francophone (affiliation française ou revue française), mes mots-clés, type de publication, recherche (y compris dans les titres traduits).
- Niveau de preuve (recommandation, méta-analyse, essai randomisé, observationnel, cas / avis) et effectif (n) repéré dans le résumé.
- Tri « Récents » ou « Pertinents » (niveau de preuve, grande revue, mots-clés, nouveauté).
- Titres et résumés traduits en français, badge « Nouveau », partage.
- Mode lecture plein écran, en passant d'un article à l'autre par glissement ou avec les flèches.
- À lire : notes personnelles, statut (à lire, à relire, lu), export PDF, Zotero (.ris) ou message.

**Avec le serveur** (voir le guide)
- « Le point du jour » en tête de page : synthèse IA de quelques lignes des nouveautés (études, recommandations, avancées) et de ce qu'elles peuvent changer au bloc, avec ses sources.
- Onglet Réglementation : Journal officiel (Légifrance) et actualités de la SFAR.
- « L'essentiel ✦ » : synthèse en trois lignes par IA.
- Notification chaque matin et e-mail des 10 articles marquants chaque lundi.
- Synchronisation iPhone ↔ PC.

## Données enregistrées sur l'appareil (localStorage)
`veille4:<jours>` (dernière recherche, 6 h ; une seule période gardée), `veille:favs` (À lire, notes, statuts), `veille:seen` (badge Nouveau),
`veille:brief` (point du jour), `veille:briefFold` (point du jour replié), `veille:tr` et `veille:trai` (traductions), `veille:ai` (synthèses IA), `veille:reg:<jours>` (réglementation, 3 h),
`veille:cfg` (réglages : mots-clés, clé NCBI, serveur, code de synchronisation), `veille:absLang`, `veille:localAt`.
Sur iOS, Safari peut effacer ces données si l'app reste plusieurs semaines sans être ouverte. La synchronisation protège contre cette perte.

## Traductions
Avec le serveur : IA gratuite de Cloudflare (Gemma 4), avec un glossaire d'anesthésie (SSPI, NVPO, rachianesthésie…).
Sans serveur ou si l'IA ne répond pas : Google Traduction (point d'accès public), puis MyMemory.
Une traduction faite par l'IA remplace automatiquement une ancienne traduction Google.
