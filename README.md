# MONIS Studio

**Make room for good work.**

An interactive workspace rental configurator for digital nomads and startups in Bali, built for the Desent Solutions Front End Developer challenge. Inspired by [monis.rent](https://monis.rent), this independent concept lets customers design a room rather than browse a static furniture catalog.

## Approach

The experience starts with a warm, furnished night-time studio. Customers can choose furniture, see it in context, arrange their room, explore it from a first-person perspective, and review the cost before confirming a simulated rental. The design prioritizes immediate visual feedback, a clear rental estimate, and a responsive interface.

## Features

- 31 products across seven categories, including three desks, three chairs, and independently selectable keyboard, mouse, and monitors.
- Three curated starting configurations and a live 3D room with Design, Orbit, and Explore modes.
- Furniture movement and rotation, snap-to-grid, placement constraints, and undo/redo for room edits.
- Custom room size, wall and floor finishes, window views, lighting, and three graphics quality settings.
- Responsive catalog, expanded preview, loading states, and a floor-plan fallback when WebGL is unavailable.
- Monthly rental estimates, 1/3/6-month durations, delivery or pickup, booking confirmation, downloadable text receipt, and local booking history.
- Local persistence for setup and room settings; no account or external API required.

## Technology and engineering decisions

- **Next.js App Router, React, TypeScript, Tailwind CSS v4:** typed, component-oriented UI and a statically prerendered entry page suitable for Vercel.
- **Three.js:** interactive WebGL rendering with reusable local GLB models, camera navigation, lighting, and room editing. This avoids generating a separate image for every possible furniture combination.
- **Performance:** on-demand rendering, cached model loading, bounded pixel ratios, configurable shadows, and pausing rendering when the preview is offscreen or the document is hidden.
- **Architecture:** catalog, setup/pricing, rental calculations, scene geometry, rendering, and React components are separated so they can evolve independently.
- **Persistence:** browser local storage keeps the prototype self-contained while preserving configurations across visits.

AI-assisted development was used as permitted by the challenge brief. The project uses illustrative furniture assets and pricing rather than an official Monis inventory.

## Run locally

Prerequisites: Node.js 22 recommended, npm, and a WebGL-capable browser for the interactive preview.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. If the lockfile is not yet present in a development copy, run `npm install` first.

## Verification

```bash
npm test
npm run typecheck
npm run build
npm run start
```

The final local release check passed all 19 domain tests, TypeScript checking, and the Next.js production build. Responsive behavior was also checked manually on desktop and mobile-sized viewports. The tests cover asset availability, pricing, quantity limits, layout constraints, camera collision logic, rental dates, booking snapshots, and persisted defaults. Automated browser/WebGL regression tests and device-specific performance benchmarks are not included.

## Project structure

```text
app/                         Next.js entry page, layout, styles, and favicon
features/workspace/
  components/                Catalog, preview, editor controls, checkout
  hooks/                     Workspace state and room edit history
  lib/                       Setup, pricing, rental calculations
  scene/                     Rendering, camera, layout, and placement logic
  catalog.ts                 Product definitions and presets
  types.ts                   Shared domain types
public/brand/                SVG branding
public/workspace/models/     Local GLB models
public/workspace/products/   Product thumbnails
public/workspace/previews/   Preset thumbnails
scripts/                     Development-only asset generation
tests/                      Node test runner domain tests
```

The Python asset-generation scripts are retained for reproducibility; Python is not required to run or deploy the web application.

## Deployment

Import the GitHub repository into Vercel using the Next.js framework preset and the repository root. No environment variables or external services are required. Use the default install and build commands. The deployed site should be publicly accessible to challenge reviewers.

## What I would improve with more time

I would connect a verified product catalog and inventory service, introduce server-side booking and availability checks, and replace local-only booking history with an authenticated rental workflow. I would also add browser-level interaction tests, benchmark rendering on lower-end mobile devices, and improve placement constraints using more precise geometry.

## Demo scope

This is a coding-challenge prototype, not an official rental service. Prices and delivery fees are illustrative. Confirming a booking does not reserve equipment, collect payments, or schedule delivery. Furniture placement uses conservative bounding-box checks rather than a full physics simulation.
