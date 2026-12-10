# Camille au parc

Jeu de plateformes 2D pour téléphone (Phaser 3) : aide Camille à cueillir tous les melons d'eau du parc.
Remake propre de la version Grok (https://fleet-cliff-rapid-glow.grok.me).

**Jouer :** https://passcool17.github.io/camille-au-parc/

- 5 niveaux, 3 difficultés (Facile / Normal / Défi), course contre ton fantôme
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
node --test tests/*.test.mjs          # niveaux atteignables, sauvegarde, fantôme, pad, textes
node tests/e2e.cjs <url> [--shots dossier]   # Playwright : 412x915 et 915x412 (playwright-core + Chrome)
```

## Structure

- `index.html`, `src/app.css` : coquille, menus, HUD (DOM)
- `src/main.js` : démarrage, taille du canevas, qualité auto
- `src/game.js` : la scène de jeu
- `src/levels.js` : les 5 niveaux (données)
- `src/world/` : joueuse, ennemis, balançoire / bascule / rampe / tremplin
- `src/textures.js`, `src/background.js` : décor dessiné en code, parallaxe
- `src/input.js` : clavier, manette, pad partagé (`vendor/touch-controls/`)
- `sw.js` : service worker (cache versionné)

Détails du jeu, ressources et licences : voir [GAME.md](GAME.md).
