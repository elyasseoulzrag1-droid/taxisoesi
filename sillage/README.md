# Sillage

Application iPhone de découverte de **parfumerie de niche** : on swipe des cartes comme sur une appli de
rencontre, et les suggestions s'affinent selon votre profil olfactif, vos avis et les parfums que vous
possédez. Les grandes marques restent consultables par la recherche, mais ne sont pas mises en avant.

Nom provisoire, facile à changer dans `app.json`.

## Ce que fait l'app

- **Questionnaire d'accueil** : prénom (facultatif), type de parfums portés, âge, parfums fétiches, « pourquoi en changer ? »,
  16 cartes d'odeurs à swiper (bord de mer, forêt d'automne, jasmin, cuir…), radar olfactif modifiable
  au doigt, notes favorites et à éviter, saison, moment, critères spéciaux.
- **Découvrir** : paquet de cartes à swiper. Droite : j'aime. Gauche : bof. Haut : à tester.
  Boutons pour annuler, mettre en fétiche, et un mode « Sortir de ma zone » qui propose
  volontairement l'inverse de vos goûts. Les cartes viennent de la sélection Sillage : maisons de niche
  référencées sur Fragrantica et collections privées des grandes maisons (repérées par un badge).
  Chaque carte dit pourquoi elle vous est proposée (« Proche de Gypsy Water, de votre collection »,
  « Vos notes : vanille, ambre »), avec l'affinité, le sillage et la tenue votés, la note des membres,
  le nez et vos notes aimées en noir. Le bouton « Filtres » permet de choisir : sélection, niche seule
  ou toutes les maisons, genre, familles, budget, saison, moment et époque.
- **Pour moi** : votre meilleure piste mise en avant (avec la raison), puis la sélection niche classée par
  affinité (deux parfums par maison au plus), filtrable par famille ou par maisons suivies.
- **Explorer** : près de 53 000 parfums, recherche sans accents ni majuscules, les maisons de niche les
  plus suivies et les outils (dupes, comparateur, sommelier, layering).
- **Fiche parfum** : note et nombre d'avis Fragrantica, accords principaux, pyramide tête, cœur et fond,
  le nez, radar « profil d'odeurs », famille olfactive, saison, moment, sillage, tenue, prix estimé,
  histoire, parfums similaires, bouton « Voir sur Fragrantica ».
- **Dupes** (« Find my dupe ») : alternatives moins chères, les plus proches, ou avec une meilleure tenue,
  avec le pourcentage de ressemblance et l'économie estimée.
- **Comparateur** : deux parfums côte à côte, ressemblance globale et détaillée (notes olfactives,
  accords et profil, évolution sur la peau, tenue, sillage), notes partagées, économie potentielle.
- **Sommelier** : on décrit ce qu'on cherche en français (« un oud framboise, sans vanille », « une
  nouveauté boisée pour l'hiver », « comme Baccarat Rouge 540 mais pas cher ») et l'app comprend les
  critères. Très strict : chaque note demandée doit être présente, et un parfum dominé par une note non
  demandée (la vanille dans un « oud framboise ») recule. Accessible partout par une bulle noire au-dessus
  des onglets, qui s'annonce une fois à chaque ouverture. Tout est calculé sur le téléphone.
- **Layering** : un « fond » et un « voile » posés dans deux arches, l'harmonie en grand, la composition
  détaillée, le rituel de vaporisation et les notes du duo. Des accords de niche autour d'un parfum
  choisi, des duos signature et des associations avec votre collection.
- **Analyse du dressing** : statistiques de la collection (familles, saisons, moments, accords signature,
  valeur estimée) et ce qui manque, avec des suggestions pour compléter.
- **Page maison** : tous ses parfums triés par affinité, date ou nom, bouton « Suivre ».
- **Collection** : vos flacons posés sur une étagère virtuelle en bois, rangés par date, famille, maison
  ou saison. Un appui long sur un flacon ouvre ses actions (parfum signature, fétiche, dupe, retirer).
  Onglets Fétiches, J'aime, À tester et Bof.
- **Profil** : un vrai portrait personnel. Prénom, niveau (Éveil, Curiosité, Passion, Expertise,
  Virtuosité), portrait olfactif (« La Forêt intérieure », « Le Cocon gourmand »…), ADN olfactif en
  pourcentages, carte des envies (ce que vos avis révèlent face à vos réponses), parfum signature,
  notes signature, rythme (saisons, moments, sillage, tenue), maisons préférées, aperçu de l'étagère
  et prochain coup de cœur.

Interface : noir et blanc de maison de parfum (blanc pur, gris perle, noir profond, angles vifs, filets
fins, onglets soulignés, titres en petites capitales espacées, chiffres fins, typographie Jost). La couleur
est réservée aux matières : pastilles des notes, barres des accords, familles, jus des flacons dessinés
et photos. Le layering garde son panneau noir en arches. Transitions douces entre
les écrans et réponse au toucher sur chaque bouton. Les calculs de recommandation
passent après l'animation pour que l'app reste fluide.

Tout est stocké sur le téléphone (pas de compte pour l'instant).

## Ouvrir l'app sur l'iPhone sans ordinateur ni frais

La version web de l'app s'installe sur l'écran d'accueil comme une vraie app (icône, plein écran).
Elle est hébergée gratuitement par [Netlify](https://www.netlify.com), qui la reconstruit toute seule
à chaque mise à jour du code (réglages dans `netlify.toml`, à la racine du dépôt).

1. Sur l'iPhone, ouvrez app.netlify.com dans Safari et inscrivez-vous avec **GitHub**.
2. **Add new project** → **Import an existing project** → **GitHub**, autorisez Netlify, puis choisissez
   le dépôt `taxisoesi`.
3. Dans **Branch to deploy**, choisissez `claude/pensive-clarke-j1biv6`. Ne changez rien d'autre,
   puis **Deploy**. Après 2 à 3 minutes, l'adresse du site s'affiche (`quelque-chose.netlify.app`).
4. Ouvrez cette adresse dans **Safari**, touchez **Partager** puis **Sur l'écran d'accueil**.

Les données (profil, collection, avis) restent sur le téléphone, dans cette app web. La version web
n'a pas les vibrations ; tout le reste est identique.

### Version artefact claude.ai

L'app peut aussi être publiée comme artefact claude.ai : une page privée qui s'ouvre dans l'app Claude
ou dans Safari, sans hébergement. Un artefact n'a pas accès à Internet, donc les photos sont publiées
avec l'app : réduites à 300 px de large (WebP, environ 6 Ko) et regroupées en paquets d'environ 500 Ko,
les parfums les plus connus d'abord.

```bash
npx expo export --platform web
npm run build:artifact -- --photos chemin/vers/images.zip   # archive de doevent/perfume, 875 Mo
```

Le dossier `artifact/` (index.html, `app/`, `assets/`, `photos/`, environ 380 fichiers et 183 Mo) se
publie tel quel, en plusieurs envois (64 Mo au plus par envoi). Sans `--photos`, les flacons sont
illustrés. Les données sont gardées dans le navigateur de chaque personne qui ouvre la page.

Adaptations faites par `scripts/build_artifact.py` : le code est renommé (les noms commençant par « _ »
sont réservés), les adresses deviennent relatives, et la page fixe son adresse de base avant d'afficher
l'accueil. Les paquets de photos portent l'extension `.webp` : seuls les types de fichiers du web sont
acceptés, et le serveur sait alors renvoyer une seule photo par requête partielle.

## Lancer l'app sur votre iPhone (sans Mac)

1. Installez **Expo Go** depuis l'App Store sur l'iPhone.
2. Sur un ordinateur avec [Node.js](https://nodejs.org) (version 20 ou plus) :

   ```bash
   cd sillage
   npm install
   npx expo start
   ```

3. Scannez le QR code affiché avec l'appareil photo de l'iPhone : l'app s'ouvre dans Expo Go.
   L'ordinateur et l'iPhone doivent être sur le même Wi-Fi (sinon : `npx expo start --tunnel`).

Pour un aperçu rapide dans le navigateur : `npx expo start --web`.

## Publier sur l'App Store

Il faut un compte Apple Developer (99 € par an). Ensuite, sans Mac, via les serveurs d'Expo :

```bash
npx eas-cli@latest build --platform ios
npx eas-cli@latest submit --platform ios
```

## Données

Trois jeux de données ouverts, fusionnés par `scripts/build_db.py` :

1. [`doevent/perfume`](https://huggingface.co/datasets/doevent/perfume) sur Hugging Face (licence MIT) :
   maison, nom, année, genre, familles, notes, origine, description (26 248 parfums).
2. [Fragrantica.com Fragrance Dataset](https://www.kaggle.com/datasets/olgagmiufana1/fragrantica-com-fragrance-dataset)
   sur Kaggle (licence **CC BY-NC-SA 4.0**, 24 063 parfums) : notes de tête, cœur et fond, 5 accords
   principaux, parfumeurs, note moyenne et nombre d'avis des membres, adresse de la fiche Fragrantica.
   9 502 parfums existants ont été enrichis et 14 344 ajoutés (dont Zara, Lattafa, Maison Alhambra…).
3. [`dataset_Fragrantica_perfumes`](https://github.com/aStyxxx/dataset_Fragrantica_perfumes) sur GitHub
   (aStyxxx, 33 113 parfums ayant au moins 50 avis, sorties jusqu'en 2026 ; **licence non précisée**,
   à vérifier avant tout usage commercial) : accords pondérés, notes classées par intensité, sillage,
   tenue et rapport qualité-prix votés par les membres, popularité. 20 668 parfums mis à jour et
   12 433 ajoutés (Kryptonite de Khalil T., Santal de Paris de Place de la Rêverie…).

Chaque maison est classée par `scripts/brand_tiers.py` : niche, collection privée d'une grande maison,
grande maison, grand public, inspirations (dupes) ou inconnue. Seules la niche et les collections
privées sont suggérées (swipe, Pour moi, sommelier, layering) ; les parfums pour enfants, brumes,
coffrets et doublons sont écartés. Les dupes, eux, mettent en avant les maisons moins chères.

Le site Fragrantica n'est pas aspiré directement : ses conditions d'utilisation l'interdisent et les photos
de flacons sont protégées. L'app utilise ce jeu de données publié, et renvoie vers la fiche Fragrantica.

- Régénérer la base : `npm run build:db -- chemin/vers/perfumes.jsonl chemin/vers/fra_cleaned.csv chemin/vers/perfumes_actual.csv`
  (les deux derniers fichiers sont facultatifs ; l'ordre des parfums existants ne change jamais, les
  photos y sont rattachées par position). Sorties dans `src/data/` : `perfumes.json`, `descriptions.json`,
  `fragrantica.json`. Les notes (près de 300) et les accords sont traduits en français
  (tables dans `scripts/build_db.py` et `scripts/frag_data.py`).
- Pyramide officielle quand le parfum vient de Fragrantica, sinon **estimée** à partir des notes.
  Sillage et tenue viennent des votes des membres quand ils existent ; sinon, comme la saison et le
  moment, ils sont **estimés**. L'app l'indique à chaque fois.
- Prix : **gammes estimées par maison** (€ à €€€€, prix indicatif pour 100 ml) dans `src/lib/prices.ts`,
  faute de base de prix ouverte. À remplacer par une vraie source marchande si besoin.
- Les descriptions sont en anglais (texte d'origine).

### Photos de flacons

Les vraies photos (fond blanc, 500 × 667) viennent de l'archive `images.zip` de `doevent/perfume`
(26 000 photos, 875 Mo). L'app ne télécharge jamais l'archive : pour chaque parfum affiché, elle demande
seulement les octets de sa photo (requête HTTP partielle, environ 35 Ko), la décompresse et la garde
en cache sur le téléphone. Sans connexion ou sans photo, le flacon illustré s'affiche à la place.

- 28 170 parfums sur 40 592 ont une photo (69 %), dont 91 % des parfums qui ont plus de 5 000 avis
  Fragrantica. Les autres viennent seulement de Fragrantica, qui ne fournit pas de photos réutilisables.
- Quand un parfum Fragrantica n'a pas sa propre photo, l'app reprend celle du même parfum dans une autre
  concentration (même maison, même genre, ex. « Sauvage » et « Sauvage Eau de Toilette »).
- Régénérer l'association après `build:db` : `npm run build:photos` (option `--verifier 200` pour
  télécharger 200 photos au hasard et vérifier qu'elles sont lisibles). Sortie : `src/data/photos.json`.
- Le chargement est dans `src/lib/photos.ts`, l'affichage dans `src/components/PerfumeArt.tsx`.
- Version artefact : chaque flacon est détouré (`scripts/cutout.py` : fond retiré depuis les bords,
  contour net et anticrénelé, verre clair préservé), recadré et posé en bas d'un cadre transparent.
  Les flacons s'affichent ainsi sans aucun fond derrière eux. Ailleurs, la photo garde son fond blanc,
  fondu dans la couleur de dessous.

### Attention à la licence avant de vendre l'app

Le jeu Fragrantica est sous licence **non commerciale** (CC BY-NC-SA 4.0). Il convient pour un prototype
ou une app gratuite qui cite la source (c'est fait dans l'app). Pour une version payante (Premium,
abonnement, achats intégrés), il faudra une source de données sous licence commerciale, par exemple
une base achetée ou constituée en interne, ou retirer ces données (`npm run build:db` avec le seul
premier fichier).

Les photos de flacons appartiennent aux marques. Les montrer dans un catalogue est l'usage courant
(Fragrantica, revendeurs), mais aucune licence ne les couvre : une marque peut demander leur retrait.
Avant la publication, il est préférable de les héberger soi-même (Cloudflare R2, Hugging Face…) plutôt
que de dépendre de l'archive d'un tiers, ou de passer par les flux produits des revendeurs (Awin,
Rakuten : Notino, Sephora, Nocibé), qui donnent le droit d'utiliser les photos, les vrais prix et une
commission sur les ventes. Dans le code, il suffit de remplacer `download()` dans `src/lib/photos.ts`.

## Comment marchent les recommandations

Chaque parfum reçoit un vecteur sur 8 axes (agrumes, animales, boisées, épicées, florales, fruitées,
sucrées, vertes) calculé à partir de ses notes et de sa famille. Le score d'affinité combine :

- la proximité avec votre radar olfactif (corrigé au fil de vos swipes) ;
- vos notes favorites et à éviter, et les notes des cartes d'odeurs aimées ;
- la ressemblance (notes communes et profil) avec vos fétiches, vos « j'aime » et votre collection ;
- vos critères : type de parfum, saison, moment, tenue, « ne sentir comme personne ».

Le code est dans `src/lib/reco.ts`. Les accords Fragrantica comptent fortement dans le profil d'un parfum.

## Comment marchent les nouveaux outils

- **Ressemblance** (`src/lib/compare.ts`) : accords votés par les membres (pondérés par leur intensité,
  deux accords voisins comme vanillé et sucré comptent en partie), notes communes pondérées par les notes
  dominantes (avec les matières voisines : ambroxan et bois ambré, les différents muscs, rose et eau de
  rose…), profil sur 8 axes, évolution étage par étage, tenue et sillage. L'échelle est étalonnée sur des
  paires connues : les vrais dupes montent vers 90 à 98 %, les parfums de la même veine vers 60 à 80 %,
  les parfums sans rapport restent sous 40 %. Sous 55 %, une alternative n'est plus proposée.
- **Dupes vérifiés** (`src/data/dupes_known.json`, `src/lib/dupesKnown.ts`) : 161 paires recoupées sur
  plusieurs sources (comparatifs, listes « inspiré de », forums de clones), classées « dupe reconnu »
  (Club de Nuit Untold pour Baccarat Rouge 540, Club de Nuit Intense pour Aventus, Kismet Angel pour
  Angels' Share…) ou « souvent comparé ». Ils sortent en tête des dupes avec leur badge. Les faux dupes
  courants (Ariana Grande Cloud pour Baccarat Rouge 540, par exemple) ont été écartés. Les sources de
  chaque paire sont dans `scripts/dupes_sources.json`.
- **Affinité** (`src/lib/reco.ts`) : le pourcentage est étalonné sur vos propres scores, du meilleur
  parfum du catalogue (vers 98 %) au parfum médian (50 %).
- **Sommelier** (`src/lib/sommelier.ts`) : reconnaissance de mots-clés (familles, ambiances comme
  « sensuel » ou « élégant », près de 300 notes, négations comme « sans patchouli », saison, moment,
  sillage, tenue, budget, nouveautés, maison citée, « comme tel parfum »). Toutes les notes citées sont
  exigées, leur place compte (note dominante, pyramide, simple mention), et les notes dominantes non
  demandées pénalisent. La recherche reste dans la niche et ne s'élargit aux grandes maisons que si
  moins de quatre parfums répondent à tout (l'écran le dit). Un vrai modèle d'IA pourra être branché plus tard,
  mais il demandera un serveur et une clé d'API.
- **Layering** (`src/lib/layering.ts`) : harmonie des notes, complémentarité des profils, associations
  classiques (vanille et agrumes, rose et bois…), le plus riche est vaporisé en premier.

## Structure

```
src/app/           écrans (Expo Router)
  (tabs)/          Collection, Explorer, Découvrir, Pour moi, Profil
  parfum/[id].tsx  fiche parfum
  marque/[id].tsx  page maison
  onboarding.tsx   questionnaire d'accueil
  preferences.tsx  préférences
  notes.tsx        choix des notes
  ajouter.tsx      ajout à la bibliothèque
  dupes.tsx        alternatives (moins chères, proches, meilleure tenue)
  comparer.tsx     comparateur de deux parfums
  sommelier.tsx    demande en langage courant
  layering.tsx     associations de parfums
  dressing.tsx     analyse de la collection
src/components/    étagère, radar, photo ou flacon illustré, cartes à swiper, feuille d'actions,
                   animations, illustrations d'odeurs, interface
src/lib/           base de parfums, moteur de recommandation, portrait du profil, stockage
scripts/           construction de la base, association des photos, icône, version artefact
```

## Pistes pour la suite

- Comptes utilisateurs et synchronisation entre appareils (par exemple avec Supabase).
- Héberger les photos soi-même et trouver une source sous licence pour les parfums qui n'en ont pas
  (les jeux de données ouverts trouvés n'ont pas d'images ; les photos Fragrantica et des marques sont
  protégées). En attendant, ces parfums ont un flacon dessiné : verre clair, jus teinté par leurs notes,
  bouchon et étiquette propres à chaque maison.
- Ajout manuel d'un parfum absent de la base.
- Prix réels et disponibilité (nécessite une source de données marchande, à la place des gammes estimées).
- Version Premium (par exemple achat unique) : nécessite un « development build » Expo et les achats
  intégrés d'Apple (RevenueCat ou `expo-iap`) ; ne fonctionne pas dans Expo Go. Voir la licence ci-dessus.
- Sommelier connecté à un modèle d'IA (via un petit serveur qui garde la clé d'API).
