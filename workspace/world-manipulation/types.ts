// Position on the grid
export interface Position {
  x: number;
  y: number;
}

// Terrain types for cells
export enum TerrainType {
  GRASS = 'grass',
  WATER = 'water',
  MOUNTAIN = 'mountain',
  SAND = 'sand',
  FOREST = 'forest',
  ROAD = 'road',
  BUILDING = 'building',
  VOID = 'void',
}

// Cell properties
export interface CellData {
  terrain: TerrainType;
  walkable: boolean;
  elevation: number;
  landmark?: string;
  transportationType?: string;
  settlementName?: string;
  isSettlement?: boolean;
  isRoad?: boolean;
}
