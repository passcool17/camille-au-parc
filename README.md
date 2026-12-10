# Camille au parc

Jeu de plateformes 2D pour téléphone (Phaser 3) : aide Camille à cueillir tous les melons d'eau du parc.
Remake propre de la version Grok (https://fleet-cliff-rapid-glow.grok.me).

**Jouer :** https://passcool17.github.io/camille-au-parc/

- 5 niveaux, 3 difficultés (Facile / Normal / Défi), course contre ton fantôme
- Profondeur (v1.1) : 2 chemins (devant / fond) avec le bouton Allée, avant-plan qui défile plus vite, perspective atmosphérique, recul de caméra en skate
- Solo, ou duo sur le même clavier
- Pad tactile + gros bouton Saut, clavier, manette
- Installable (PWA), progrès sauvegardé dans le navigateur
- Français par défaut, anglais dans Réglages

## Lancer en local

Aucun build. Sers le dossier avec un serveur statique :

```bash
python3 -m http.server 8765
# puis http://localhost:8765/
```

## Tests

```bash
node --test tests/*.test.mjs          # niveaux atteignables, chemins, sauvegarde, fantôme, pad, parallaxe, textes
node tests/e2e.cjs <url> [--shots dossier]   # Playwright : 412x915 et 915x412 (playwright-core + Chrome)
```

## Structure

- `index.html`, `src/app.css` : coquille, menus, HUD (DOM)
- `src/main.js` : démarrage, taille du canevas, qualité auto
- `src/game.js` : la scène de jeu
- `src/levels.js` : les 5 niveaux (données)
- `src/world/` : joueuse, ennemis, balançoire / bascule / rampe / tremplin
- `src/textures.js` : décor dessiné en code (brume selon la distance, chemin du fond, avant-plan)
- `src/background.js` : parallaxe (5 couches derrière + avant-plan à ×1,3 sur une 3e caméra)
- `src/input.js` : clavier, manette, pad partagé (`vendor/touch-controls/`)
- `sw.js` : service worker (cache versionné)

Détails du jeu, ressources et licences : voir [GAME.md](GAME.md).
