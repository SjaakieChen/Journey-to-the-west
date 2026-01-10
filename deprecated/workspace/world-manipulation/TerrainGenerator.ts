import { Map as RotMap, RNG } from 'rot-js';
import { createNoise2D, NoiseFunction2D } from 'simplex-noise';
import { Grid } from './Grid';
import { TerrainType } from './types';

export interface TerrainTheme {
  name: string;
  seed?: number;
  // Terrain distribution weights (0-1)
  terrainWeights: {
    [TerrainType.GRASS]?: number;
    [TerrainType.WATER]?: number;
    [TerrainType.MOUNTAIN]?: number;
    [TerrainType.SAND]?: number;
    [TerrainType.FOREST]?: number;
    [TerrainType.ROAD]?: number;
  };
  // Generation parameters
  waterLevel?: number;      // Below this elevation = water
  mountainLevel?: number;   // Above this elevation = mountain
  forestDensity?: number;   // 0-1, chance of forest on grass
}

export const DEFAULT_THEME: TerrainTheme = {
  name: 'default',
  terrainWeights: {
    [TerrainType.GRASS]: 0.5,
    [TerrainType.FOREST]: 0.2,
    [TerrainType.WATER]: 0.1,
    [TerrainType.MOUNTAIN]: 0.1,
    [TerrainType.SAND]: 0.1,
  },
  waterLevel: 0.3,
  mountainLevel: 0.7,
  forestDensity: 0.3,
};

// Parameter interfaces for each generation mode
export interface NoiseParams {
  scale: number;           // 0.02-0.3, default 0.1
  waterLevel: number;      // 0-1, default 0.3
  mountainLevel: number;   // 0-1, default 0.7
  forestDensity: number;   // 0-1, default 0.3
}

export interface CellularParams {
  iterations: number;      // 1-10, default 4
  initialDensity: number;  // 0-1, default 0.5
  born: number[];          // neighbors needed to birth, default [5,6,7,8]
  survive: number[];       // neighbors needed to survive, default [4,5,6,7,8]
}

export interface DungeonParams {
  roomWidthMin: number;    // 1-40, default 3
  roomWidthMax: number;    // 1-40, default 9
  roomHeightMin: number;   // 1-40, default 3
  roomHeightMax: number;   // 1-40, default 5
  corridorLengthMin: number; // 1-40, default 3
  corridorLengthMax: number; // 1-40, default 10
  dugPercentage: number;   // 0-1, default 0.2
}

export interface RogueParams {
  cellWidth: number;       // 2-6, default 3
  cellHeight: number;      // 2-6, default 3
}

export interface IslandParams {
  iterations: number;      // 1-10, default 6
  initialDensity: number;  // 0-1, default 0.45
  beachLevel: number;      // 0-1, default 0.3
  forestLevel: number;     // 0-1, default 0.6
  mountainLevel: number;   // 0-1, default 0.8
}

export interface HybridParams extends DungeonParams {
  terrainScale: number;    // 0.05-0.5, default 0.2
  waterLevel: number;      // 0-1, default 0.25
  grassLevel: number;      // 0-1, default 0.5
  forestLevel: number;     // 0-1, default 0.75
}

// Default parameter values
export const DEFAULT_NOISE_PARAMS: NoiseParams = {
  scale: 0.02,
  waterLevel: 0.3,
  mountainLevel: 0.7,
  forestDensity: 0.3,
};

export const DEFAULT_CELLULAR_PARAMS: CellularParams = {
  iterations: 4,
  initialDensity: 0.5,
  born: [5, 6, 7, 8],
  survive: [4, 5, 6, 7, 8],
};

export const DEFAULT_DUNGEON_PARAMS: DungeonParams = {
  roomWidthMin: 1,
  roomWidthMax: 2,
  roomHeightMin: 1,
  roomHeightMax: 2,
  corridorLengthMin: 3,
  corridorLengthMax: 10,
  dugPercentage: 0.2,
};

export const DEFAULT_ROGUE_PARAMS: RogueParams = {
  cellWidth: 3,
  cellHeight: 3,
};

export const DEFAULT_ISLAND_PARAMS: IslandParams = {
  iterations: 6,
  initialDensity: 0.45,
  beachLevel: 0.3,
  forestLevel: 0.6,
  mountainLevel: 0.8,
};

export const DEFAULT_HYBRID_PARAMS: HybridParams = {
  ...DEFAULT_DUNGEON_PARAMS,
  roomWidthMin: 5,
  roomWidthMax: 12,
  roomHeightMin: 5,
  roomHeightMax: 8,
  corridorLengthMin: 2,
  corridorLengthMax: 6,
  terrainScale: 0.2,
  waterLevel: 0.25,
  grassLevel: 0.5,
  forestLevel: 0.75,
};

export class TerrainGenerator {
  private noise: NoiseFunction2D;
  private theme: TerrainTheme;

  constructor(theme: TerrainTheme = DEFAULT_THEME) {
    this.theme = theme;

    // Set seed for reproducibility
    if (theme.seed !== undefined) {
      RNG.setSeed(theme.seed);
    }

    // Create noise function
    this.noise = createNoise2D(() => RNG.getUniform());
  }

  // Generate terrain using cellular automata (good for caves/organic shapes)
  generateCellular(grid: Grid, params: Partial<CellularParams> = {}): void {
    const p = { ...DEFAULT_CELLULAR_PARAMS, ...params };

    const map = new RotMap.Cellular(grid.width, grid.height, {
      born: p.born,
      survive: p.survive,
    });

    // Randomize and smooth
    map.randomize(p.initialDensity);
    for (let i = 0; i < p.iterations; i++) {
      map.create();
    }

    // Apply to grid
    map.create((x, y, value) => {
      const cell = grid.getCell(x, y);
      if (cell) {
        if (value === 1) {
          cell.setTerrain(TerrainType.GRASS);
        } else {
          cell.setTerrain(TerrainType.WATER);
        }
      }
    });

    // Add elevation-based terrain
    this.applyElevation(grid);
  }

  // Generate terrain using noise for natural landscapes
  generateNoise(grid: Grid, params: Partial<NoiseParams> = {}): void {
    const p = { ...DEFAULT_NOISE_PARAMS, ...params };

    grid.forEach((cell, x, y) => {
      // Get noise value (0-1)
      const elevation = (this.noise(x * p.scale, y * p.scale) + 1) / 2;
      cell.elevation = elevation;

      // Determine terrain based on elevation
      if (elevation < p.waterLevel) {
        cell.setTerrain(TerrainType.WATER);
      } else if (elevation > p.mountainLevel) {
        cell.setTerrain(TerrainType.MOUNTAIN);
      } else {
        // Use secondary noise for forest placement
        const forestNoise = (this.noise(x * p.scale * 2, y * p.scale * 2) + 1) / 2;
        if (forestNoise < p.forestDensity) {
          cell.setTerrain(TerrainType.FOREST);
        } else {
          cell.setTerrain(TerrainType.GRASS);
        }
      }
    });
  }

  // Generate dungeon-style layout (rooms and corridors)
  generateDungeon(grid: Grid, params: Partial<DungeonParams> = {}): void {
    const p = { ...DEFAULT_DUNGEON_PARAMS, ...params };

    const map = new RotMap.Digger(grid.width, grid.height, {
      roomWidth: [p.roomWidthMin, p.roomWidthMax],
      roomHeight: [p.roomHeightMin, p.roomHeightMax],
      corridorLength: [p.corridorLengthMin, p.corridorLengthMax],
      dugPercentage: p.dugPercentage,
    });

    // Fill with void first
    grid.forEach((cell) => {
      cell.setTerrain(TerrainType.VOID);
    });

    // Create the dungeon structure FIRST (must happen before getRooms)
    map.create((x, y, value) => {
      const cell = grid.getCell(x, y);
      if (cell && value === 0) {
        cell.setTerrain(TerrainType.ROAD); // Temporarily set all to ROAD
      }
    });

    // NOW get rooms (after create() has been called)
    const rooms = map.getRooms();
    
    // Track which cells are inside rooms
    const isRoom = new Set<string>();
    rooms.forEach((room) => {
      for (let x = room.getLeft(); x <= room.getRight(); x++) {
        for (let y = room.getTop(); y <= room.getBottom(); y++) {
          isRoom.add(`${x},${y}`);
        }
      }
    });

    // Update room cells to different terrain (green for rooms)
    grid.forEach((cell, x, y) => {
      if (cell.terrain === TerrainType.ROAD && isRoom.has(`${x},${y}`)) {
        cell.setTerrain(TerrainType.GRASS); // Rooms = green
      }
      // Corridors stay as ROAD (tan/brown)
    });

    // Get room data for landmark placement
    rooms.forEach((room, index) => {
      const centerX = Math.floor((room.getLeft() + room.getRight()) / 2);
      const centerY = Math.floor((room.getTop() + room.getBottom()) / 2);
      const cell = grid.getCell(centerX, centerY);
      if (cell) {
        cell.landmark = `Room ${index + 1}`;
      }
    });
  }

  // Generate classic rogue-style dungeon (more irregular)
  generateRogue(grid: Grid, params: Partial<RogueParams> = {}): void {
    const p = { ...DEFAULT_ROGUE_PARAMS, ...params };

    const map = new RotMap.Rogue(grid.width, grid.height, {
      cellWidth: p.cellWidth,
      cellHeight: p.cellHeight,
    });

    grid.forEach((cell) => {
      cell.setTerrain(TerrainType.VOID);
    });

    map.create((x, y, value) => {
      const cell = grid.getCell(x, y);
      if (cell && value === 0) {
        cell.setTerrain(TerrainType.ROAD);
      }
    });
  }

  // Generate maze
  generateMaze(grid: Grid): void {
    const map = new RotMap.DividedMaze(grid.width, grid.height);

    grid.forEach((cell) => {
      cell.setTerrain(TerrainType.VOID);
    });

    map.create((x, y, value) => {
      const cell = grid.getCell(x, y);
      if (cell && value === 0) {
        cell.setTerrain(TerrainType.ROAD);
      }
    });
  }

  // Generate arena (open room with walls)
  generateArena(grid: Grid): void {
    const map = new RotMap.Arena(grid.width, grid.height);

    map.create((x, y, value) => {
      const cell = grid.getCell(x, y);
      if (cell) {
        if (value === 0) {
          cell.setTerrain(TerrainType.GRASS);
        } else {
          cell.setTerrain(TerrainType.MOUNTAIN);
        }
      }
    });
  }

  // Hybrid: Dungeon structure with terrain variation inside rooms
  generateHybrid(grid: Grid, params: Partial<HybridParams> = {}): void {
    const p = { ...DEFAULT_HYBRID_PARAMS, ...params };

    // First generate dungeon structure
    const map = new RotMap.Digger(grid.width, grid.height, {
      roomWidth: [p.roomWidthMin, p.roomWidthMax],
      roomHeight: [p.roomHeightMin, p.roomHeightMax],
      corridorLength: [p.corridorLengthMin, p.corridorLengthMax],
      dugPercentage: p.dugPercentage,
    });

    // Fill with void first
    grid.forEach((cell) => {
      cell.setTerrain(TerrainType.VOID);
    });

    // Create the dungeon structure FIRST (must happen before getRooms)
    map.create((x, y, value) => {
      const cell = grid.getCell(x, y);
      if (cell && value === 0) {
        cell.setTerrain(TerrainType.ROAD); // Mark as passable initially
      }
    });

    // NOW get rooms (after create() has been called)
    const rooms = map.getRooms();

    // Track which cells are inside rooms
    const isRoom = new Set<string>();
    rooms.forEach((room) => {
      for (let x = room.getLeft(); x <= room.getRight(); x++) {
        for (let y = room.getTop(); y <= room.getBottom(); y++) {
          isRoom.add(`${x},${y}`);
        }
      }
    });

    // Apply terrain variation inside rooms
    grid.forEach((cell, x, y) => {
      if (cell.terrain === TerrainType.ROAD && isRoom.has(`${x},${y}`)) {
        const elevation = (this.noise(x * p.terrainScale, y * p.terrainScale) + 1) / 2;
        cell.elevation = elevation;

        if (elevation < p.waterLevel) {
          cell.setTerrain(TerrainType.WATER);
        } else if (elevation < p.grassLevel) {
          cell.setTerrain(TerrainType.GRASS);
        } else if (elevation < p.forestLevel) {
          cell.setTerrain(TerrainType.FOREST);
        } else {
          cell.setTerrain(TerrainType.SAND);
        }
      }
      // Corridors stay as ROAD
    });

    // Mark room centers
    rooms.forEach((room, index) => {
      const centerX = Math.floor((room.getLeft() + room.getRight()) / 2);
      const centerY = Math.floor((room.getTop() + room.getBottom()) / 2);
      const cell = grid.getCell(centerX, centerY);
      if (cell) {
        cell.landmark = `Area ${index + 1}`;
        cell.setTerrain(TerrainType.ROAD); // Ensure center is walkable
      }
    });
  }

  // Island: Cellular automata that creates land surrounded by water
  generateIsland(grid: Grid, params: Partial<IslandParams> = {}): void {
    const p = { ...DEFAULT_ISLAND_PARAMS, ...params };

    const map = new RotMap.Cellular(grid.width, grid.height, {
      born: [5, 6, 7, 8],
      survive: [4, 5, 6, 7, 8],
    });

    // Start with higher density in center
    map.randomize(p.initialDensity);

    // Multiple iterations for smoother result
    for (let i = 0; i < p.iterations; i++) {
      map.create();
    }

    // Apply to grid with terrain variation
    map.create((x, y, value) => {
      const cell = grid.getCell(x, y);
      if (cell) {
        if (value === 1) {
          // Land - use noise for variation
          const elevation = (this.noise(x * 0.12, y * 0.12) + 1) / 2;
          cell.elevation = elevation;

          if (elevation < p.beachLevel) {
            cell.setTerrain(TerrainType.SAND); // Beach
          } else if (elevation < p.forestLevel) {
            cell.setTerrain(TerrainType.GRASS);
          } else if (elevation < p.mountainLevel) {
            cell.setTerrain(TerrainType.FOREST);
          } else {
            cell.setTerrain(TerrainType.MOUNTAIN);
          }
        } else {
          cell.setTerrain(TerrainType.WATER);
        }
      }
    });
  }

  // Apply elevation to existing terrain
  private applyElevation(grid: Grid, scale: number = 0.08): void {
    grid.forEach((cell, x, y) => {
      const elevation = (this.noise(x * scale, y * scale) + 1) / 2;
      cell.elevation = elevation;
    });
  }

  // Ensure connectivity using flood fill
  ensureConnectivity(grid: Grid, startX: number, startY: number): boolean {
    const visited = new Set<string>();
    const walkableCells: Array<{ x: number; y: number }> = [];

    // Find all walkable cells
    grid.forEach((cell, x, y) => {
      if (cell.walkable) {
        walkableCells.push({ x, y });
      }
    });

    if (walkableCells.length === 0) return true;

    // Flood fill from start position
    const stack = [{ x: startX, y: startY }];
    while (stack.length > 0) {
      const { x, y } = stack.pop()!;
      const key = `${x},${y}`;

      if (visited.has(key)) continue;
      if (!grid.isWalkable(x, y)) continue;

      visited.add(key);

      // Add neighbors
      const neighbors = grid.getNeighbors(x, y);
      for (const neighbor of neighbors) {
        if (neighbor.walkable) {
          stack.push(neighbor.position);
        }
      }
    }

    // Check if all walkable cells were visited
    return walkableCells.every(({ x, y }) => visited.has(`${x},${y}`));
  }
}
