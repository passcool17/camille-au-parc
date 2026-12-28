# GAME.md — Camille au parc

Version **1.3.3** (2026-12-27, `jump3` remplacé par « Wouah, trop hot ! »). Version précédente : 1.3.2 (2026-12-27, voix de Camille Essai 1 « Camille Jeune QC », naturelle, sans pitch-shift ; mix de voix plus doux). Version précédente : 1.3.1 (2026-12-27, voix de Camille Candidate B : +3,5 demi-tons, rubberband). Version précédente : 1.3.0 (2026-12-27, voix de Camille : 12 répliques ElevenLabs, correctif Camille bloquée). Version précédente : 1.2.2 (2026-12-10, correctifs du test QA de la v1.2.1 : tremplin, qualité auto, panneaux courts, troncs, cadrage). Moteur : Phaser 3.90.0 (Arcade Physics), sans build.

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
| petits nuages (dérivent) | 0,03 | 3 % | — | palier 1 |
| montagnes enneigées | 0,15 | 5 % | forte, bleu-gris | palier 2 |
| banc de nuages (dérive) | 0,18 | 8 % | légère | palier 1 |
| pics rocheux | 0,26 | 15 % | moyenne | palier 4 |
| forêt lointaine de sapins | 0,4 | 30 % | sarcelle | — |
| collines + arbres seuls | 0,6 | 45 % | légère sarcelle | — |
| grands arbres ronds | 0,8 | 65 % | très légère | — |
| buissons fleuris | 0,88 | 80 % | aucune | — |
| sol + jeu | 1 | 100 % | — | — |
| herbe d'avant-plan (courte, sous les pieds) | 1,2 | 110 % | — | palier 4 |
| lianes du haut | 1,5 | 130 % | — | palier 4 |
| troncs pleine hauteur (~30 % de la largeur en portrait) | 2,0 | 150 % | — | jamais |

- **Pixel art** : chaque plan est dessiné petit (1 texel = 2 px du monde), bords nets, filtrage NEAREST.
- **Raccords invisibles** : profils périodiques et formes répétées de part et d'autre du bord ; vérifié par `tests/proof-v12.cjs` (l'écart entre la dernière et la première colonne reste dans la plage des écarts normaux entre colonnes voisines (≤ 99e centile)).
- **Recyclage des morceaux** (`src/chunks.js`) : troncs et lianes sont posés sur une ligne sans fin (positions et variantes tirées d'une graine) ; seulement 3 troncs et 7 lianes existent et sont réutilisés dans les deux sens. Le nombre d'objets ne change jamais ; mémoire mesurée sur une longue course (voir État).
- **Avant-plan qui ne gêne pas** : un tronc passe environ toutes les 2,5 s quand Camille court et reste ~1 s à l'écran. S'il passe devant Camille, une bête, un melon, un pouvoir ou la crème glacée, seule la bande du tronc à cette hauteur devient transparente (20 %, bords adoucis) en ~0,15 s ; les lianes font pareil si un de ces objets est sous elles. L'herbe d'avant-plan reste sous la ligne des pieds.
- **Zoom parallaxe** — déclencheur choisi : *intro du niveau* (départ serré à ×1,45, recul doux jusqu'à ×1 pendant 2,2 s), *Camille immobile plus de 0,8 s* (gros plan ×1,15, seulement une fois l'intro finie), *skate* (recul ×0,92). Comme dans la vidéo, le ciel et les montagnes bougent à peine et les troncs changent le plus.
- **Passe d'art v1.2.1** (même périmètre, aucune fonction nouvelle) :
  - feuillage dense : chaque touffe a une silhouette bosselée puis des centaines de petites feuilles de 1-2 px éclairées d'en haut à gauche (grands arbres, buissons, arbres des collines) ;
  - sapins à étages en deux rangées ;
  - montagnes en volume : deux chaînes de pics dentelés, face gauche éclairée, face droite ombrée, neige avec ravines ;
  - falaise rocheuse comme à gauche dans la vidéo (paroi raide, aiguilles, fissures, corniches herbeuses), une par ~2 écrans ;
  - verts plus chauds (jaune-vert), comme la vidéo ;
  - troncs : seule la bande qui couvre Camille, une bête ou un melon devient transparente (20 %, bords adoucis) ; le reste du tronc reste une silhouette sombre et pleine ;
  - tout est dessiné une seule fois dans des textures au début du niveau (~45 ms de plus au chargement du niveau sur la box), donc pas plus lent en jeu.
- **Paysage** : les plans du fond rétrécissent un peu pour garder l'empilement montagnes → collines → arbres de la vidéo quand il y a moins de ciel.
- **Qualité auto** (v1.2.2, `src/quality.js`) : 6 paliers, un à la fois, le décor reste le plus longtemps possible. Mesure : 1 s de répit, puis fenêtres de 1,2 s ; deux fenêtres de suite sous 45 fps = un palier de plus (premier palier après ~3,4 s, puis un tous les ~3,4 s). Paliers : 0 tout (résolution ≤ 2) ; 1 sans petits nuages ni banc de nuages ; 2 sans montagnes lointaines ; 3 résolution ≤ 1,5 ; 4 sans pics rocheux, herbe d'avant-plan ni lianes ; 5 résolution 1. Les troncs restent à tous les paliers. « Légers » = palier 5.
- **Tremplin** (v1.2.2) : plusieurs pas de physique tournent dans la même image à bas fps ; le corps peut déjà être posé (vitesse 0) quand le tremplin regarde. Le test regarde maintenant le trajet des pieds (`fellOnto` : descente de plus de 2 px depuis l'image précédente ou vitesse ≥ 60), pas seulement la vitesse. Preuve : `tests/proof-spring.cjs` (navigateur, 15/20/30/60 fps réglés) et `tests/v122.test.mjs`.
- **Cadrage** (v1.2.2) : on montre ~340 px de monde en largeur (500 avant) et 460 en hauteur (560 avant) ; Camille passe de ~10 % à ~14,5 % de la hauteur de l'écran en portrait et ~19 % en paysage ; la bande de commandes est plus mince (portrait 150–195 px au lieu de 170–250) et le sol n'est qu'à 30 px du bord des commandes (70 avant) : la terre en bas est environ 25 % plus basse. La vidéo montre ~23 %.
- **Panneaux en paysage court** (v1.2.2) : sous 440 px de haut, le Titre passe en 2 colonnes et les Réglages se resserrent ; rien ne défile jusqu'à 360 px de haut.

## Voix de Camille (v1.3.0)

12 répliques d'ElevenLabs, voix « Camille Jeune QC » (identifiant 45z95wv0Dv73XyT9A3RL, Voice Design Essai 1, naturelle, sans pitch-shift), mono 44,1 kHz, 96 kbps, normalisées à -16 LUFS, dans `assets/voices/` (+ `manifest.json` de Voix : texte, durée, niveau). Un seul canal de voix (`src/audio.js`) : une seule réplique à la fois.

| Réplique | Texte | Déclencheur | Délai minimum | Chance | Priorité |
|---|---|---|---|---|---|
| `title_parc` | Camille au parc ! C'est parti ! | premier départ de niveau (Jouer, liste des niveaux, Rejouer, Suivant…), une seule fois par chargement de page, après le premier geste | — | 100 % | 3 |
| `jump1`, `jump2` | Hop ! / Youhou ! | saut normal (sans répéter la même deux fois de suite) | 2,5 s (commun avec jump3) | 40 % | 1 |
| `jump3` | Wouah, trop hot ! | double saut (plume), tremplin, bascule | 2,5 s (commun avec jump) | 75 % | 1 |
| `collect1`, `collect2` | Miam ! / Super ! | melon ramassé | 3,0 s | 50 % | 1 |
| `pet` | Coucou ! Trop mignon ! | Camille caresse un chat ou un chien du parc (événement « pet » existant) | 4,0 s | 100 % | 2 |
| `powerup` | On y va ! | planche à roulettes, gland, trèfle ou plume ramassé | 2,0 s | 100 % | 3 |
| `hurt1`, `hurt2` | Aïe ! / Oups ! | touchée par un ennemi (hérisson…) ou chute dans un trou | 1,8 s | 100 % | 4 |
| `win1`, `win2` | Oui ! Victoire ! / Génial ! On a réussi ! | niveau réussi | — | 100 % | 5 |

- Priorités : une réplique ne coupe que celle qui a une priorité plus basse ; sinon elle est sautée. Donc « touchée » coupe saut, melon et caresse ; « victoire » coupe tout.
- Rien avant le premier geste (pointerdown, touchstart ou touche) : le contexte audio est créé et débloqué là, puis les 12 fichiers sont décodés. Si la réplique du titre arrive avant la fin du décodage, elle attend et part ensuite.
- Son coupé (bouton Son ou Réglages) : aucune voix ne part, et la réplique en cours s'arrête tout de suite. Onglet caché : la voix s'arrête.
- Volume de la voix 0,9 ; la musique baisse à 0,16 pendant une réplique puis revient à 0,4.
- Les répliques sont en français, même si le jeu est en anglais.
- Service worker `cap-1.3.3` (v1.3.2 : `cap-1.3.2`)  : les 12 MP3 (~210 Ko) sont mis en cache à l'installation et servis depuis le cache (la musique reste hors cache).
- Preuve : `tests/proof-voices.cjs <url>`.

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

## État (v1.3.3)

v1.3.3 : `jump3.mp3` est remplacé par `/workspace/voix/super-camille/jump3_trop_hot.mp3` (« Wouah, trop hot ! », 2,22 s, 27002 octets). Le manifeste est mis à jour. Les 11 autres répliques ne changent pas.

## État (v1.3.2)

v1.3.2 : les 12 répliques sont remplacées par Essai 1 « Camille Jeune QC » (45z95wv0Dv73XyT9A3RL), naturelle, sans pitch-shift. Mix : gain de voix 0,58 (était 0,9), aucun filtre sur le bus voix, musique baissée en fondu à 0,26 en 180 ms pendant une réplique puis remontée en 450 ms (était 0,16 instantané).

## État (v1.3.1)

v1.3.1 : les 12 répliques sont remplacées par Candidate B (+3,5 demi-tons, rubberband), fichiers identiques à `/workspace/camille-au-parc-voices/`. Aucun changement de code de jeu.

## État (v1.3.0)

- Voix de Camille (Claudia – Quebec French) : en local, `tests/proof-voices.cjs` 24/24 (12 MP3 en HTTP 200, rien avant le premier geste, `title_parc` une fois au premier départ, délais et priorités respectés, jamais deux voix en même temps, la sourdine coupe et bloque la voix, console propre).
- Camille bloquée (signalé par Pascal) : cause trouvée. Un tremplin, une bascule, une rampe, un écrasement, un coup ou un saut de balançoire pose `launchLock = t + délai` (`src/world/player.js`, `launch()`), ce qui bloque le contrôle horizontal pendant ce court délai. Après une chute dans un trou, `checkFalls` rappelle `p.reset()` (`src/game.js`), qui remettait l'horloge `t` de Camille à 0 sans effacer `launchLock`. Le contrôle restait donc bloqué jusqu'à ce que `t` rattrape l'ancienne valeur, soit à peu près le temps joué depuis le début du niveau. Camille restait immobile au point de contrôle (fanion vert). Correctif : `reset()` remet `launchLock = 0` et libère la balançoire si Camille y était. Preuve : `tests/proof-stuck.cjs`, échec sans le correctif (Camille ne bouge pas, moved=0, en portrait, paysage et ordinateur), réussite avec (4 scénarios sur 4).
- Non-régression locale : unitaires 47/47 ; e2e 81/82 puis 80/82, pad 4 directions OK en portrait et paysage ; les échecs sont le contrôle du zoom d'intro, qui attend le gros plan immobile (`still` 0,55–0,65 s au lieu de 0,8 s) sur une box très chargée (charge ~33), sans lien avec ce changement.
- Pas encore testé : vrai Galaxy S20 FE, voix à l'oreille.

## État (v1.2.2, historique)

Fonctionne (testé en Chrome sans tête, 412x915 et 915x412) : 8 plans + ciel, troncs, lianes et herbe d'avant-plan sur une 3e caméra, fondu des troncs sur Camille, recyclage (nombre d'objets constant), zoom d'intro / immobile / skate, les 5 niveaux, pad 4 directions dans le bon sens, bouton Saut, clavier, écrasement d'oie, melons, fin de niveau, fantôme (format v3 ; anciennes clés v1/v2 effacées au démarrage), panneaux de fin et de réglages entiers en paysage, icône melon collée à son nombre, espaces fines en français, bouton plein écran, rotation, console propre.

Corrigé : le tremplin se déclenche aussi quand le corps s'est déjà posé dans l'image (10/10 à 15, 20, 30 et 60 fps dans le navigateur ; 2/10, 2/10, 7/10, 9/10 avant) ; le melon du ressort du niveau 4 se ramasse à 15 fps. Qualité auto : premier palier en ~3,4 s, six paliers. Intro du zoom terminée avant le gros plan immobile. Lignes d'1 px sur le ciel et les montagnes à résolution 1 (rangées de bord des plans laissées vides). Troncs plus sombres et moins saturés, fondu en 3 marches de chaque côté. Panneaux sans défilement jusqu'à 360 px de haut. Espaces fines dans index.html.

Preuves v1.2.2 (sur la version en ligne) : tremplin 20/20 à 15, 20, 30 et 60 fps et melon du ressort du niveau 4 ramassé 10/10 à 15 fps (`tests/proof-spring.cjs`) ; qualité auto : premier palier à ~3,5 s, puis un tous les ~3,5 s (`tests/proof-quality.cjs`) ; e2e 82/82 ; raccords et mémoire (`tests/proof-v12.cjs`).

Faible : Camille fait ~14,5 % (portrait) et ~19 % (paysage) de la hauteur contre ~23 % dans la vidéo ; la fenêtre de transparence du tronc se voit encore un peu ; l'art est dessiné en code ; plus proche de la vidéo depuis la v1.2.1, mais les nuages et les collines restent plus simples que l'art fait main de la vidéo. Rendu logiciel sans GPU sur la box chargée : ~19–20 fps, même vitesse que la v1.2.0 et environ 25 % plus lent que la v1.0 (pas un téléphone).

Pas testé : vrai Galaxy S20 FE (fps réels), son à l'oreille, mode hors ligne, installation PWA, manette réelle, plein écran réel sur Android.

Qualité auto : Réglages → Graphismes : Auto / Élevés / Légers.

## Ressources et licences

| Ressource | Fichier | Source | Licence |
|---|---|---|---|
| Sprites (Camille, oie, hérisson, écureuil, grenouille, abeille, chats, chien, pouvoirs, melons) | `assets/img/atlas.webp` (+ `camille-hero.webp`, `melon-hero.webp`, `slice-ui.webp`, icônes) | Repris du projet Grok de Pascal (fleet-cliff-rapid-glow.grok.me), recadrés et regroupés par `scripts/build_atlas.py` | Ressources du projet de Pascal (créées avec le créateur d'apps Grok) |
| Musique « Eyes of the Lynx (Arcade Mix) » | `assets/audio/eyes-of-the-lynx.mp3` | Morceau Suno de passcool17 (id f950b1ed…, créé 2026-09-04), repris du jeu d'origine, réencodé 96 kbps | Selon le forfait Suno de Pascal au moment de la création (forfait payant : usage commercial permis ; gratuit : non commercial) |
| Décor pixel art (ciel, nuages, montagnes, pics, sapins, collines, arbres, buissons, sol, herbe, troncs, lianes, balançoire, bascule, rampe, panneaux, etc.) | `src/textures.js` | Dessiné en code pour ce jeu, d'après la vidéo d'asynkimo (référence de style seulement, aucune image copiée) | Comme le dépôt |
| Effets sonores | `src/audio.js` | Synthétisés en Web Audio pour ce jeu | Comme le dépôt |
| Voix de Camille (12 répliques, v1.3.0) | `assets/voices/*.mp3` | Générées par le bot Voix avec ElevenLabs : v1.3.0–1.3.1 « Claudia – Quebec French » (WW0JfNPk5DgcQdM0d6X6, Candidate B en v1.3.1) ; v1.3.2 « Camille Jeune QC » (45z95wv0Dv73XyT9A3RL, Essai 1, naturelle, sans pitch-shift) | Selon le forfait ElevenLabs de Pascal |
| Phaser 3.90.0 | `vendor/phaser.min.js` | phaser.io | MIT (`vendor/PHASER-LICENSE.md`) |
| Police Nunito | `fonts/nunito-latin-wght-normal.woff2` | Google Fonts / Fontsource | SIL OFL 1.1 (`fonts/OFL-Nunito.txt`) |
| Pad tactile | `vendor/touch-controls/` | Module partagé des jeux PassCool (`/workspace/shared/touch-controls/` v1.0.2) | Comme le dépôt |

Corriger le pad seulement dans le module partagé, puis recopier.

## Prochaines idées

- Feuillage et nuages dessinés à la main (Atelier assets) pour se rapprocher encore de la vidéo
- Classement des fantômes entre amis (lien partageable)
- Niveau d'hiver (neige, glissade)
- Duo sur téléphone (deux pads, écran paysage)
- Musique par niveau
- Cache de la musique pour le hors-ligne (option)
