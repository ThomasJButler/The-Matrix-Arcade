```
││││││││││││││││││││││││││││││││││││││││││││││││││

████████╗██╗  ██╗███████╗
╚══██╔══╝██║  ██║██╔════╝
   ██║   ███████║█████╗  
   ██║   ██╔══██║██╔══╝  
   ██║   ██║  ██║███████╗
   ╚═╝   ╚═╝  ╚═╝╚══════╝

███╗   ███╗ █████╗ ████████╗██████╗ ██╗██╗  ██╗
████╗ ████║██╔══██╗╚══██╔══╝██╔══██╗██║╚██╗██╔╝
██╔████╔██║███████║   ██║   ██████╔╝██║ ╚███╔╝ 
██║╚██╔╝██║██╔══██║   ██║   ██╔══██╗██║ ██╔██╗ 
██║ ╚═╝ ██║██║  ██║   ██║   ██║  ██║██║██╔╝ ██╗
╚═╝     ╚═╝╚═╝  ╚═╝   ╚═╝   ╚═╝  ╚═╝╚═╝╚═╝  ╚═╝

 █████╗ ██████╗  ██████╗ █████╗ ██████╗ ███████╗
██╔══██╗██╔══██╗██╔════╝██╔══██╗██╔══██╗██╔════╝
███████║██████╔╝██║     ███████║██║  ██║█████╗  
██╔══██║██╔══██╗██║     ██╔══██║██║  ██║██╔══╝  
██║  ██║██║  ██║╚██████╗██║  ██║██████╔╝███████╗
╚═╝  ╚═╝╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝╚═════╝ ╚══════╝

┌────────────────────────────┐
│ 010101 010010 010101 010010│
│ 010010 010101 010010 010101│
│ 010101 010010 010101 010010│
└────────────────────────────┘

││││││││││││││││││││││││││││││││││││││││││││││││││
```


Collection of Matrix-themed arcade games built with React and TypeScript.

Live: [https://the-matrix-arcade.vercel.app/](https://the-matrix-arcade.vercel.app/)

![The Matrix Arcade Screenshot](https://github.com/user-attachments/assets/4467f9e2-4de2-4709-aa5b-71b0add63927)

## Installation

```bash
bun install
bun run dev
```

## Games

- **CTRL-S | The World** - Interactive text adventure with 5-chapter narrative
- **Snake Classic** - Traditional snake with Matrix theme
- **Vortex Pong** - Pong with power-ups and AI opponent
- **Matrix Cloud** - Flappy Bird-style with power-ups and levels
- **Matrix Invaders** - Space Invaders clone with wave progression
- **Metris** - Matrix-themed Tetris with bullet time mode

## Tech Stack

React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Vitest, PWA (vite-plugin-pwa), Web Audio API

## Development

```bash
bun run dev           # Start dev server
bun run build         # Production build
bun run preview       # Preview build
bun run lint          # Run ESLint
bun run test          # Run tests
bun run test:ui       # Vitest UI
bun run test:coverage # Coverage report
bun run test:visual   # Playwright visual test
```

## Features

- Procedural audio synthesis using Web Audio API
- Achievement system with persistent save data
- Progressive Web App with offline support
- Canvas-based rendering for performance
- Matrix rain animations with Japanese characters
- Mobile detection and optimised touch controls

## Architecture

Component-based with custom React hooks for game logic isolation. Each game is self-contained and integrates via a consistent interface. No global state library - uses React Context for CTRL-S game state and localStorage for persistence.

