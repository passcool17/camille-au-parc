# GAME.md — Camille au parc

Version **1.0.0** (2026-12-10). Moteur : Phaser 3.90.0 (Arcade Physics), sans build.

## Concept

Camille traverse le parc et doit cueillir **tous** les melons d'eau de chaque niveau pour ouvrir l'arrivée.
On saute sur les oies, les écureuils, les grenouilles et les abeilles pour les éliminer ; les hérissons piquent (on ne peut pas les écraser).
Balançoire, bascule, rampe et tremplin servent à atteindre les melons perchés. Un fantôme rejoue ton meilleur temps.

## Contrôles

| Action | Téléphone | Clavier J1 | Clavier J2 (duo) | Manette |
|---|---|---|---|---|
| Courir | pad gauche ← → | A / D | ← / → | stick / croix |
| Sauter | bouton Saut (ou pad vers le haut) | Espace / W | ↑ | A (bouton 0) |
| Descendre d'une planche | pad vers le bas | S | ↓ | bas |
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

## État (v1.0.0)

Fonctionne (testé en Chrome sans tête, 412x915 et 915x412) : les 5 niveaux, pad 4 directions dans le bon sens, bouton Saut, clavier, écrasement d'oie, hérisson qui blesse, balançoire, bascule, rampe en skate, tremplin, double saut, pause, sauvegarde, fantôme, rotation de l'écran, console propre.

Pas testé : vrai Galaxy S20 FE, son à l'oreille, mode hors ligne, installation PWA, manette réelle.

Qualité auto : si le jeu tombe sous 45 fps deux fois 4 s de suite, il réduit la résolution puis enlève des couches de décor (réglage gardé). Réglages → Graphismes : Auto / Élevés / Légers.

## Ressources et licences

| Ressource | Fichier | Source | Licence |
|---|---|---|---|
| Sprites (Camille, oie, hérisson, écureuil, grenouille, abeille, chats, chien, pouvoirs, melons) | `assets/img/atlas.webp` (+ `camille-hero.webp`, `melon-hero.webp`, `slice-ui.webp`, icônes) | Repris du projet Grok de Pascal (fleet-cliff-rapid-glow.grok.me), recadrés et regroupés par `scripts/build_atlas.py` | Ressources du projet de Pascal (créées avec le créateur d'apps Grok) |
| Musique « Eyes of the Lynx (Arcade Mix) » | `assets/audio/eyes-of-the-lynx.mp3` | Morceau Suno de passcool17 (id f950b1ed…, créé 2026-09-04), repris du jeu d'origine, réencodé 96 kbps | Selon le forfait Suno de Pascal au moment de la création (forfait payant : usage commercial permis ; gratuit : non commercial) |
| Décor (ciel, collines, arbres, sol, balançoire, bascule, rampe, panneaux, etc.) | `src/textures.js` | Dessiné en code pour ce jeu | Comme le dépôt |
| Effets sonores | `src/audio.js` | Synthétisés en Web Audio pour ce jeu | Comme le dépôt |
| Phaser 3.90.0 | `vendor/phaser.min.js` | phaser.io | MIT (`vendor/PHASER-LICENSE.md`) |
| Police Nunito | `fonts/nunito-latin-wght-normal.woff2` | Google Fonts / Fontsource | SIL OFL 1.1 (`fonts/OFL-Nunito.txt`) |
| Pad tactile | `vendor/touch-controls/` | Module partagé des jeux PassCool (`/workspace/shared/touch-controls/` v1.0.2) | Comme le dépôt |

Corriger le pad seulement dans le module partagé, puis recopier.

## Prochaines idées

- Classement des fantômes entre amis (lien partageable)
- Niveau d'hiver (neige, glissade)
- Duo sur téléphone (deux pads, écran paysage)
- Voix de Camille (bot Voix), musique par niveau
- Cache de la musique pour le hors-ligne (option)
