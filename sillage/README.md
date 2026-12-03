# Sillage

Application iPhone de découverte de parfums : on swipe des cartes comme sur une appli de rencontre,
et les suggestions s'affinent selon votre profil olfactif, vos avis et les parfums que vous possédez.

Nom provisoire, facile à changer dans `app.json`.

## Ce que fait l'app

- **Questionnaire d'accueil** : type de parfums portés, âge, parfums fétiches, « pourquoi en changer ? »,
  16 cartes d'odeurs à swiper (bord de mer, forêt d'automne, jasmin, cuir…), radar olfactif modifiable
  au doigt, notes favorites et à éviter, saison, moment, critères spéciaux.
- **Découvrir** : paquet de cartes à swiper. Droite : j'aime. Gauche : bof. Haut : à tester.
  Boutons pour annuler, mettre en fétiche, et un mode « Sortir de ma zone » qui propose
  volontairement l'inverse de vos goûts.
- **Sélection** : tous les parfums classés par affinité (en %), filtrables par famille ou par maisons suivies.
- **Rechercher** : 26 248 parfums et 1 263 maisons, recherche sans accents ni majuscules.
- **Fiche parfum** : radar « profil d'odeurs », famille olfactive, notes de tête, cœur et fond,
  saison, moment, sillage, tenue, histoire, parfums similaires.
- **Page maison** : tous ses parfums triés par affinité, date ou nom, bouton « Suivre ».
- **Bibliothèque** : Ma collection, À tester, J'aime, Fétiches, Bof.
- **Profil** : radar de votre profil, analyse en texte, notes à explorer, préférences complètes.

Tout est stocké sur le téléphone (pas de compte pour l'instant).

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

- Source : jeu de données ouvert [`doevent/perfume`](https://huggingface.co/datasets/doevent/perfume)
  sur Hugging Face (licence MIT) : maison, nom, année, genre, familles, notes, origine, description.
- `scripts/build_db.py` convertit ce jeu en deux fichiers compacts dans `src/data/` :
  traduction des notes en français, 8 axes olfactifs, familles, concentrations.
  Pour le régénérer : `npm run build:db -- chemin/vers/perfumes.jsonl`.
- Pyramide (tête, cœur, fond), sillage, tenue, saison et moment sont **estimés** à partir des notes :
  le jeu de données ne les fournit pas. L'app l'indique à chaque fois.
- Les descriptions sont en anglais (texte d'origine).
- Les flacons sont des **illustrations générées** (forme selon la maison, couleur selon les notes),
  pas des photos officielles, pour éviter tout problème de droits.

## Comment marchent les recommandations

Chaque parfum reçoit un vecteur sur 8 axes (agrumes, animales, boisées, épicées, florales, fruitées,
sucrées, vertes) calculé à partir de ses notes et de sa famille. Le score d'affinité combine :

- la proximité avec votre radar olfactif (corrigé au fil de vos swipes) ;
- vos notes favorites et à éviter, et les notes des cartes d'odeurs aimées ;
- la ressemblance (notes communes et profil) avec vos fétiches, vos « j'aime » et votre collection ;
- vos critères : type de parfum, saison, moment, tenue, « ne sentir comme personne ».

Le code est dans `src/lib/reco.ts`.

## Structure

```
src/app/           écrans (Expo Router)
  (tabs)/          Bibliothèque, Rechercher, Découvrir, Sélection, Profil
  parfum/[id].tsx  fiche parfum
  marque/[id].tsx  page maison
  onboarding.tsx   questionnaire d'accueil
  preferences.tsx  préférences
  notes.tsx        choix des notes
  ajouter.tsx      ajout à la bibliothèque
src/components/    radar, flacon, cartes à swiper, illustrations d'odeurs, interface
src/lib/           base de parfums, moteur de recommandation, stockage
scripts/           construction de la base, génération de l'icône
```

## Pistes pour la suite

- Comptes utilisateurs et synchronisation entre appareils (par exemple avec Supabase).
- Photos de flacons (le jeu de données en fournit, à héberger soi-même).
- Ajout manuel d'un parfum absent de la base.
- Prix et disponibilité (nécessite une source de données marchande).
