# GAME.md — Camille au parc

Version **1.2.1** (2026-12-10, « profondeur comme la vidéo », passe d'art). Moteur : Phaser 3.90.0 (Arcade Physics), sans build.

## Concept

Camille traverse le parc et doit cueillir **tous** les melons d'eau de chaque niveau pour ouvrir l'arrivée.
On saute sur les oies, les écureuils, les grenouilles et les abeilles pour les éliminer ; les hérissons piquent (on ne peut pas les écraser).
Balançoire, bascule, rampe et tremplin servent à atteindre les melons perchés. Un fantôme rejoue ton meilleur temps.

## Ce que montre la vidéo source (écrit avant de coder)

Source de la demande de Pascal : le post X d'asynkimo (https://x.com/asynkimo/status/2129651748625424400, « Parallax… Scroll factor, Foreground layers, Seamless tiling, Chunk recycling, Zoom parallax, Atmospheric perspective ») et sa vidéo `/workspace/refs/asynkimo-parallax.mp4` (16 s, 1080x1080). Images extraites : `/workspace/games/camille-au-parc-ref/` (r01–r17 = vue de jeu, 1 image/s). Analyse croisée avec `/workspace/refs/asynkimo-parallax-analyse.md` (Chef de cabinet).

- Écran coupé en deux : à gauche l'éditeur 3D (plans sur l'axe Z, boîtes de morceaux recyclés), à droite la vue de jeu.
- Tout en pixel art net, sans flou.
- Environ 7–8 plans, du fond vers l'avant : ciel bleu profond en dégradé (×0) ; petits nuages ; grandes montagnes enneigées bleu pâle (×~0,15) avec des bancs de nuages blancs à leur pied ; pic rocheux brun-gris ; forêt lointaine teintée sarcelle (×~0,4) ; collines vertes avec des arbres seuls (×~0,6) ; grands arbres ronds et buissons très verts (×~0,8) ; sol (herbe vive, terre brune avec cailloux et racines, ×1) ; avant-plan (×1,5–2).
- Avant-plan : troncs bruns foncés pleine hauteur, environ 30 % de la largeur, un toutes les 2–3 s, qui passent vite ; lianes et feuillage en haut (15–20 % de l'écran).
- Perspective atmosphérique : plus c'est loin, plus c'est pâle, bleu-gris ou sarcelle, avec moins de contraste ; la brume est peinte dans l'art (nuages autour des montagnes), pas un effet.
- Zoom : vers 8–11 s la caméra recule puis revient ; Camille passerait de ~20 % à ~15 % de la hauteur. Les montagnes et le ciel bougent à peine, l'avant-plan rétrécit le plus.
- Caméra : suit le personnage vers la droite à hauteur fixe ; personnage en bas au centre. Aucun texte dans l'image.

## Profondeur (v1.2) — comment le jeu reproduit la vidéo

La v1.1 (2 chemins, bouton Allée) est retirée : le jeu revient au gameplay de la v1.0 et la profondeur vient du décor, comme dans la vidéo.

| Plan (fond → avant) | Défilement | Réaction au zoom | Brume | Retiré en qualité |
|---|---|---|---|---|
| ciel en dégradé | 0 | — | — | — |
| petits nuages (dérivent) | 0,03 | 3 % | — | 1 |
| montagnes enneigées | 0,15 | 5 % | forte, bleu-gris | 2 |
| banc de nuages (dérive) | 0,18 | 8 % | légère | 1 |
| pics rocheux | 0,26 | 15 % | moyenne | 2 |
| forêt lointaine de sapins | 0,4 | 30 % | sarcelle | — |
| collines + arbres seuls | 0,6 | 45 % | légère sarcelle | — |
| grands arbres ronds | 0,8 | 65 % | très légère | — |
| buissons fleuris | 0,88 | 80 % | aucune | — |
| sol + jeu | 1 | 100 % | — | — |
| herbe d'avant-plan (courte, sous les pieds) | 1,2 | 110 % | — | 1 |
| lianes du haut | 1,5 | 130 % | — | 1 |
| troncs pleine hauteur (~30 % de la largeur en portrait) | 2,0 | 150 % | — | jamais |

- **Pixel art** : chaque plan est dessiné petit (1 texel = 2 px du monde), bords nets, filtrage NEAREST.
- **Raccords invisibles** : profils périodiques et formes répétées de part et d'autre du bord ; vérifié par `tests/proof-v12.cjs` (l'écart entre la dernière et la première colonne reste dans la plage des écarts normaux entre colonnes voisines (≤ 99e centile)).
- **Recyclage des morceaux** (`src/chunks.js`) : troncs et lianes sont posés sur une ligne sans fin (positions et variantes tirées d'une graine) ; seulement 3 troncs et 7 lianes existent et sont réutilisés dans les deux sens. Le nombre d'objets ne change jamais ; mémoire mesurée sur une longue course (voir État).
- **Avant-plan qui ne gêne pas** : un tronc passe environ toutes les 2,5 s quand Camille court et reste ~1 s à l'écran. S'il passe devant Camille, une bête, un melon, un pouvoir ou la crème glacée, seule la bande du tronc à cette hauteur devient transparente (20 %, bords adoucis) en ~0,15 s ; les lianes font pareil si un de ces objets est sous elles. L'herbe d'avant-plan reste sous la ligne des pieds.
- **Zoom parallaxe** — déclencheur choisi : *intro du niveau* (départ serré à ×1,45, recul doux jusqu'à ×1 en ~2,5 s), *Camille immobile plus de 0,8 s* (gros plan ×1,15), *skate* (recul ×0,92). Comme dans la vidéo, le ciel et les montagnes bougent à peine et les troncs changent le plus.
- **Passe d'art v1.2.1** (même périmètre, aucune fonction nouvelle) :
  - feuillage dense : chaque touffe a une silhouette bosselée puis des centaines de petites feuilles de 1-2 px éclairées d'en haut à gauche (grands arbres, buissons, arbres des collines) ;
  - sapins à étages en deux rangées ;
  - montagnes en volume : deux chaînes de pics dentelés, face gauche éclairée, face droite ombrée, neige avec ravines ;
  - falaise rocheuse comme à gauche dans la vidéo (paroi raide, aiguilles, fissures, corniches herbeuses), une par ~2 écrans ;
  - verts plus chauds (jaune-vert), comme la vidéo ;
  - troncs : seule la bande qui couvre Camille, une bête ou un melon devient transparente (20 %, bords adoucis) ; le reste du tronc reste une silhouette sombre et pleine ;
  - tout est dessiné une seule fois dans des textures au début du niveau (~45 ms de plus au chargement du niveau sur la box), donc pas plus lent en jeu.
- **Paysage** : les plans du fond rétrécissent un peu pour garder l'empilement montagnes → collines → arbres de la vidéo quand il y a moins de ciel.
- **Qualité auto** : sous 45 fps deux fois 4 s de suite, la résolution baisse et les plans les plus lourds partent d'abord (nuages, banc de nuages, lianes, herbe d'avant-plan, puis montagnes et pics).

## Contrôles

| Action | Téléphone | Clavier J1 | Clavier J2 (duo) | Manette |
|---|---|---|---|---|
| Courir | pad gauche ← → | A / D | ← / → | stick / croix |
| Sauter | bouton Saut (ou pad vers le haut) | Espace / W | ↑ | A (bouton 0) |
| Descendre d'une planche | pad vers le bas | S | ↓ | bas |
| Plein écran | bouton ⛶ (en haut) | | | |
| Pause | bouton ❚❚ | Échap / P | | |

En solo, les deux jeux de touches marchent. Le saut est plus haut si on le tient (et plus court si on le lâche).
Le duo est désactivé sur un appareil seulement tactile.

## Difficultés

| | Vies | Ennemis | Coyote time | Temps « 3 étoiles » |
|---|---|---|---|---|
| Facile | 5 | plus lents | 0,16 s | ×1,25 |
| Normal | 3 | normaux | 0,12 s | ×1 |
| Défi | 2 | plus rapides, ennemis en plus, abeilles qui chassent | 0,09 s | ×0,85 |

## Pouvoirs (sprites et durées du jeu d'origine)

- **Skate** (planche éclair) : 8 s, vitesse ×1,55, grosse envolée sur la rampe avec figure
- **Super saut** (gland) : 8 s, saut ×1,3
- **Bouclier** (trèfle) : 14 s, absorbe un coup
- **Double saut** (plume) : 12 s, un saut de plus en l'air

Un pouvoir ramassé réapparaît après 12 s.

## Niveaux

1. Le sentier — matin (9 melons)
2. La clairière — midi, balançoire (15)
3. L'aire de jeux — après-midi, bascule et rampe (16)
4. La colline des érables — automne, tremplin, plateformes mobiles (17)
5. Le pique-nique — coucher de soleil, tout réuni (18)

Finir un niveau ouvre le suivant. Étoiles selon le temps.

## État (v1.2.1)

Fonctionne (testé en Chrome sans tête, 412x915 et 915x412) : 8 plans + ciel, troncs, lianes et herbe d'avant-plan sur une 3e caméra, fondu des troncs sur Camille, recyclage (nombre d'objets constant), zoom d'intro / immobile / skate, les 5 niveaux, pad 4 directions dans le bon sens, bouton Saut, clavier, écrasement d'oie, melons, fin de niveau, fantôme (format v3 ; anciennes clés v1/v2 effacées au démarrage), panneaux de fin et de réglages entiers en paysage, icône melon collée à son nombre, espaces fines en français, bouton plein écran, rotation, console propre.

Corrigé : le tremplin et la bascule testent maintenant tout le trajet des pieds entre deux images (plus de tremplin raté à 14–30 fps) ; zone de la bascule élargie (±66 px, bande de 76 px au lieu de 56).

Faible : l'art est dessiné en code ; plus proche de la vidéo depuis la v1.2.1, mais les nuages et les collines restent plus simples que l'art fait main de la vidéo. Rendu logiciel sans GPU sur la box chargée : ~19–20 fps, même vitesse que la v1.2.0 et environ 25 % plus lent que la v1.0 (pas un téléphone).

Pas testé : vrai Galaxy S20 FE (fps réels), son à l'oreille, mode hors ligne, installation PWA, manette réelle, plein écran réel sur Android.

Qualité auto : Réglages → Graphismes : Auto / Élevés / Légers.

## Ressources et licences

| Ressource | Fichier | Source | Licence |
|---|---|---|---|
| Sprites (Camille, oie, hérisson, écureuil, grenouille, abeille, chats, chien, pouvoirs, melons) | `assets/img/atlas.webp` (+ `camille-hero.webp`, `melon-hero.webp`, `slice-ui.webp`, icônes) | Repris du projet Grok de Pascal (fleet-cliff-rapid-glow.grok.me), recadrés et regroupés par `scripts/build_atlas.py` | Ressources du projet de Pascal (créées avec le créateur d'apps Grok) |
| Musique « Eyes of the Lynx (Arcade Mix) » | `assets/audio/eyes-of-the-lynx.mp3` | Morceau Suno de passcool17 (id f950b1ed…, créé 2026-09-04), repris du jeu d'origine, réencodé 96 kbps | Selon le forfait Suno de Pascal au moment de la création (forfait payant : usage commercial permis ; gratuit : non commercial) |
| Décor pixel art (ciel, nuages, montagnes, pics, sapins, collines, arbres, buissons, sol, herbe, troncs, lianes, balançoire, bascule, rampe, panneaux, etc.) | `src/textures.js` | Dessiné en code pour ce jeu, d'après la vidéo d'asynkimo (référence de style seulement, aucune image copiée) | Comme le dépôt |
| Effets sonores | `src/audio.js` | Synthétisés en Web Audio pour ce jeu | Comme le dépôt |
| Phaser 3.90.0 | `vendor/phaser.min.js` | phaser.io | MIT (`vendor/PHASER-LICENSE.md`) |
| Police Nunito | `fonts/nunito-latin-wght-normal.woff2` | Google Fonts / Fontsource | SIL OFL 1.1 (`fonts/OFL-Nunito.txt`) |
| Pad tactile | `vendor/touch-controls/` | Module partagé des jeux PassCool (`/workspace/shared/touch-controls/` v1.0.2) | Comme le dépôt |

Corriger le pad seulement dans le module partagé, puis recopier.

## Prochaines idées

- Feuillage et nuages dessinés à la main (Atelier assets) pour se rapprocher encore de la vidéo
- Classement des fantômes entre amis (lien partageable)
- Niveau d'hiver (neige, glissade)
- Duo sur téléphone (deux pads, écran paysage)
- Voix de Camille (bot Voix), musique par niveau
- Cache de la musique pour le hors-ligne (option)
