# Journey to the West

A game and visualization project featuring procedural world terrain generation and 2.5D visualization with background images and 3D voxels.

## Completed Features

### World Terrain Generation

Procedural terrain generation with multiple algorithms ([src/world-manipulation/TerrainGenerator.ts](src/world-manipulation/TerrainGenerator.ts)):

- **Noise-based terrain**: Elevation-driven placement of water, mountains, forests, and grass using simplex noise
- **Cellular automata**: Organic cave-like or natural landscape shapes
- **Dungeon generation**: Rooms, corridors, and settlements via rot-js
- **Hybrid mode**: Combines noise-based terrain with dungeon structures
- **Terrain types**: GRASS, WATER, MOUNTAIN, SAND, FOREST, ROAD, SETTLEMENT
- **Seed-based reproducibility** for deterministic output

Interactive testing dashboard: `src/world-manipulation/testing-dashboard.html`

### 2.5D Visualization

A Three.js-based 2.5D viewer ([src/landscapeDisplay/LandscapeScene.ts](src/landscapeDisplay/LandscapeScene.ts)):

- **Background images**: Configurable panoramic images (21:9 aspect ratio), dynamic swapping via `setBackgroundImage()`, loaded as a cylindrical mesh for parallax
- **3D voxels**: `createVoxelMesh()` from [VoxelBuilder.ts](src/landscapeDisplay/VoxelBuilder.ts) builds meshes from voxel data; objects placed with `placeObject(mesh, xOffset, depth, elevation)`
- **Cylindrical "hamster wheel"** background for realistic parallax scrolling
- **Head look system**: Yaw and pitch controls with smooth bounce-back at limits
- **Shadow mapping** for directional light on placed objects

Art assets (landscapes, temples, etc.) in `artAssets/`. See [src/landscapeDisplay/ARCHITECTURE.md](src/landscapeDisplay/ARCHITECTURE.md) for API details.

## Work In Progress

- **3D voxel system**: Active development on 3D voxel rendering, placement, and integration with the terrain and visualization pipeline.

## Quick Start

```bash
pnpm install
pnpm dev
```

- **Build**: `pnpm build`
- **Test**: `pnpm test`

## Project Structure

| Directory | Description |
|-----------|-------------|
| `src/world-manipulation/` | Terrain generation, Grid, Cell, dungeon logic |
| `src/landscapeDisplay/` | 2.5D scene, voxel builder, background rendering |
| `artAssets/` | Background images and art |
| `tests/` | Unit and integration tests |
