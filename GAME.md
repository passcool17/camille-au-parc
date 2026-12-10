# GAME.md — Camille au parc

Version **1.1.0** (2026-12-10, « profondeur »). Moteur : Phaser 3.90.0 (Arcade Physics), sans build.

## Concept

Camille traverse le parc et doit cueillir **tous** les melons d'eau de chaque niveau pour ouvrir l'arrivée.
On saute sur les oies, les écureuils, les grenouilles et les abeilles pour les éliminer ; les hérissons piquent (on ne peut pas les écraser).
Balançoire, bascule, rampe et tremplin servent à atteindre les melons perchés. Un fantôme rejoue ton meilleur temps.

## Profondeur (v1.1)

**Deux chemins.** Le chemin du devant (herbe) et le chemin du fond (gravier pâle). Camille passe de l'un à l'autre avec le bouton **Allée** (ou E / `/` / manette B ou X) ; le saut d'un chemin à l'autre dure 0,16 s.
- Au fond, tout est dessiné plus haut, plus petit (×0,88) et plus pâle (brume bleutée).
- Seul ce qui est sur **ton** chemin te touche : melons, oies, hérissons, abeilles. En solo, ce qui est sur l'autre chemin s'estompe un peu.
- Le sol, les planches (elles ont un dessus profond), les plateformes mobiles et les manèges sont partagés. Utiliser la balançoire, la bascule, la rampe ou le tremplin ramène Camille devant.
- Chaque niveau a des melons au fond (2 ou 3) et des endroits où le fond évite un hérisson ; quelques bêtes vivent au fond.
- Le fantôme rejoue aussi les changements de chemin (format v2 ; les fantômes de la v1.0 sont ignorés).

**Pourquoi un bouton à part ?** Sur le pad, haut = sauter et bas = descendre d'une planche. Mettre le chemin sur haut/bas aurait mélangé deux gestes. Le pad garde ses 4 directions, identiques sur les deux chemins, et le bouton Allée (76 px, à gauche du Saut) montre en vert le chemin où tu es. Le module partagé `touch-controls` n'a pas changé.

**Décor.**
- Avant-plan (clôture, buissons bas, fleurs) qui défile à ×1,3, sous la ligne du chemin du devant, semi-transparent en haut : il ne cache jamais Camille, les bêtes ni les melons. Il est dessiné par une 3e caméra.
- Perspective atmosphérique : plus une couche est loin, plus elle reçoit la brume du ciel (plus pâle, plus bleue, moins contrastée).
- Skate : la caméra recule d'environ 5 % en douceur, et les couches lointaines réagissent moins (nuages 10 %, collines 20-35 %, arbres 55 %, buissons 80 %, avant-plan 100 %), puis revient quand le pouvoir finit.
- Qualité légère : l'avant-plan, les nuages et les collines proches sont retirés (avec la résolution plus basse).

## Contrôles

| Action | Téléphone | Clavier J1 | Clavier J2 (duo) | Manette |
|---|---|---|---|---|
| Courir | pad gauche ← → | A / D | ← / → | stick / croix |
| Sauter | bouton Saut (ou pad vers le haut) | Espace / W | ↑ | A (bouton 0) |
| Descendre d'une planche | pad vers le bas | S | ↓ | bas |
| Changer de chemin | bouton Allée | E | / | B ou X |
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

1. Le sentier — matin (11 melons, dont 2 au fond)
2. La clairière — midi, balançoire (17)
3. L'aire de jeux — après-midi, bascule et rampe (18)
4. La colline des érables — automne, tremplin, plateformes mobiles (19)
5. Le pique-nique — coucher de soleil, tout réuni (21)

Finir un niveau ouvre le suivant. Étoiles selon le temps.

## État (v1.1.0)

Fonctionne (testé en Chrome sans tête, 412x915 et 915x412) : les 5 niveaux, pad 4 directions dans le bon sens (sur les deux chemins), bouton Saut, bouton Allée, clavier (E), écrasement d'oie, hérisson qui blesse seulement sur son chemin, melons du fond, balançoire, bascule, rampe en skate, tremplin, double saut, recul de caméra en skate, fantôme avec changements de chemin, duo (chaque joueur a son chemin), pause, sauvegarde, rotation de l'écran, console propre.

Faible : en rendu logiciel (sans GPU) la v1.1 est environ 5-10 % plus lente que la v1.0 (avant-plan plein écran en plus) ; la qualité auto le retire si besoin. Une Camille au fond qui passe sous une planche est en partie cachée par le bord de la planche (voulu, mais à juger).

Pas testé : vrai Galaxy S20 FE, son à l'oreille, mode hors ligne, installation PWA, manette réelle.

Qualité auto : si le jeu tombe sous 45 fps deux fois 4 s de suite, il réduit la résolution puis enlève des couches de décor (réglage gardé). Réglages → Graphismes : Auto / Élevés / Légers.

## Ressources et licences

| Ressource | Fichier | Source | Licence |
|---|---|---|---|
| Sprites (Camille, oie, hérisson, écureuil, grenouille, abeille, chats, chien, pouvoirs, melons) | `assets/img/atlas.webp` (+ `camille-hero.webp`, `melon-hero.webp`, `slice-ui.webp`, icônes) | Repris du projet Grok de Pascal (fleet-cliff-rapid-glow.grok.me), recadrés et regroupés par `scripts/build_atlas.py` | Ressources du projet de Pascal (créées avec le créateur d'apps Grok) |
| Musique « Eyes of the Lynx (Arcade Mix) » | `assets/audio/eyes-of-the-lynx.mp3` | Morceau Suno de passcool17 (id f950b1ed…, créé 2026-09-04), repris du jeu d'origine, réencodé 96 kbps | Selon le forfait Suno de Pascal au moment de la création (forfait payant : usage commercial permis ; gratuit : non commercial) |
| Décor (ciel, collines, arbres, sol, chemin du fond, dessus des planches, avant-plan clôture/fleurs, balançoire, bascule, rampe, panneaux, etc.) | `src/textures.js` | Dessiné en code pour ce jeu | Comme le dépôt |
| Effets sonores | `src/audio.js` | Synthétisés en Web Audio pour ce jeu | Comme le dépôt |
| Phaser 3.90.0 | `vendor/phaser.min.js` | phaser.io | MIT (`vendor/PHASER-LICENSE.md`) |
| Police Nunito | `fonts/nunito-latin-wght-normal.woff2` | Google Fonts / Fontsource | SIL OFL 1.1 (`fonts/OFL-Nunito.txt`) |
| Pad tactile | `vendor/touch-controls/` | Module partagé des jeux PassCool (`/workspace/shared/touch-controls/` v1.0.2) | Comme le dépôt |

Corriger le pad seulement dans le module partagé, puis recopier.

## Prochaines idées

- Un 3e chemin (tout au fond) pour le niveau 5
- Classement des fantômes entre amis (lien partageable)
- Niveau d'hiver (neige, glissade)
- Duo sur téléphone (deux pads, écran paysage)
- Voix de Camille (bot Voix), musique par niveau
- Cache de la musique pour le hors-ligne (option)
