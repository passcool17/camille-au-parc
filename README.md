# Camille au parc

Jeu de plateformes 2D pour téléphone (Phaser 3) : aide Camille à cueillir tous les melons d'eau du parc.
Remake propre de la version Grok (https://fleet-cliff-rapid-glow.grok.me).

**Jouer :** https://passcool17.github.io/camille-au-parc/

- 5 niveaux, 3 difficultés (Facile / Normal / Défi), course contre ton fantôme
- Profondeur (v1.2, d'après la vidéo d'asynkimo) : 8 plans pixel art + ciel, troncs et lianes d'avant-plan recyclés, raccords invisibles, zoom parallaxe, perspective atmosphérique
- Solo, ou duo sur le même clavier
- Pad tactile + gros bouton Saut, clavier, manette
- Installable (PWA), progrès sauvegardé dans le navigateur
- Français par défaut, anglais dans Réglages
- Voix de Camille (v1.3.3) : 12 répliques ElevenLabs « Camille Jeune QC » (45z95wv0Dv73XyT9A3RL, Essai 1, naturelle, sans pitch-shift), une à la fois, avec délais pour ne pas répéter. Mix plus doux : voix à 0,58 (au lieu de 0,9), musique baissée en douceur à 0,26 pendant une réplique (au lieu de 0,16 d'un coup), sans filtre sur la voix. v1.3.3 : `jump3` dit « Wouah, trop hot ! »

## Lancer en local

Aucun build. Sers le dossier avec un serveur statique :

```bash
python3 -m http.server 8765
# puis http://localhost:8765/
```

## Tests

```bash
node --test tests/*.test.mjs          # niveaux, sauvegarde, fantôme, pad, plans, recyclage, zoom, tremplin, textes
node tests/e2e.cjs <url> [--shots dossier]   # Playwright : 412x915 et 915x412 (playwright-core + Chrome)
node tests/proof-v12.cjs <url> [secondes]    # raccords des textures + mémoire sur une longue course
node tests/proof-voices.cjs <url>            # v1.3.x : voix de Camille (déclencheurs, délais, sourdine, déblocage audio)
```

## Structure

- `index.html`, `src/app.css` : coquille, menus, HUD (DOM)
- `src/main.js` : démarrage, taille du canevas, qualité auto
- `src/game.js` : la scène de jeu
- `src/levels.js` : les 5 niveaux (données)
- `src/world/` : joueuse, ennemis, balançoire / bascule / rampe / tremplin
- `src/textures.js` : décor pixel art dessiné en code (brume selon la distance)
- `src/background.js` : parallaxe (8 plans derrière, avant-plan sur une 3e caméra, fondu près du jeu)
- `src/chunks.js` : recyclage des troncs et lianes ; `src/quality.js` : qualité auto en 6 paliers ; `src/zoom.js` : zoom parallaxe ; `src/world/sweep.js` : test de passage des pieds
- `src/input.js` : clavier, manette, pad partagé (`vendor/touch-controls/`)
- `sw.js` : service worker (cache versionné)

Détails du jeu, ressources et licences : voir [GAME.md](GAME.md).
