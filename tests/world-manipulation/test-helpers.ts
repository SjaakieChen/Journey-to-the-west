import { expect } from 'vitest';
import { Grid } from '../../src/world-manipulation/Grid';
import { Cell } from '../../src/world-manipulation/Cell';
import { TerrainType } from '../../src/world-manipulation/types';

/**
 * Creates a test grid with specified dimensions
 */
export function createTestGrid(width: number, height: number): Grid {
  return new Grid(width, height);
}

/**
 * Creates a grid with a simple settlement cluster pattern for testing
 * Creates a 3x3 settlement in the center (at positions 3-5) with roads around it
 */
export function createSettlementTestGrid(): Grid {
  const grid = new Grid(10, 10);
  
  // Create a 3x3 settlement in the center
  for (let y = 3; y < 6; y++) {
    for (let x = 3; x < 6; x++) {
      const cell = grid.getCell(x, y)!;
      cell.terrain = TerrainType.BUILDING;
      cell.settlementName = 'TestTown';
      cell.isSettlement = true;
    }
  }
  
  // Add roads around it (north, south, east, west borders)
  for (let x = 2; x < 7; x++) {
    const northCell = grid.getCell(x, 2);
    const southCell = grid.getCell(x, 6);
    if (northCell) northCell.isRoad = true;
    if (southCell) southCell.isRoad = true;
  }
  for (let y = 3; y < 6; y++) {
    const eastCell = grid.getCell(6, y);
    const westCell = grid.getCell(2, y);
    if (eastCell) eastCell.isRoad = true;
    if (westCell) westCell.isRoad = true;
  }
  
  return grid;
}

/**
 * Creates a grid with multiple disconnected settlement clusters
 */
export function createMultiSettlementGrid(): Grid {
  const grid = new Grid(20, 20);
  
  // First settlement cluster (3x3 at top-left)
  for (let y = 2; y < 5; y++) {
    for (let x = 2; x < 5; x++) {
      const cell = grid.getCell(x, y)!;
      cell.terrain = TerrainType.BUILDING;
      cell.settlementName = 'TownA';
      cell.isSettlement = true;
    }
  }
  
  // Add roads around first settlement
  for (let x = 1; x < 6; x++) {
    grid.getCell(x, 1)!.isRoad = true;
    grid.getCell(x, 5)!.isRoad = true;
  }
  for (let y = 2; y < 5; y++) {
    grid.getCell(1, y)!.isRoad = true;
    grid.getCell(5, y)!.isRoad = true;
  }
  
  // Second settlement cluster (2x2 at bottom-right)
  for (let y = 15; y < 17; y++) {
    for (let x = 15; x < 17; x++) {
      const cell = grid.getCell(x, y)!;
      cell.terrain = TerrainType.BUILDING;
      cell.settlementName = 'TownB';
      cell.isSettlement = true;
    }
  }
  
  // Add roads around second settlement
  for (let x = 14; x < 18; x++) {
    grid.getCell(x, 14)!.isRoad = true;
    grid.getCell(x, 17)!.isRoad = true;
  }
  for (let y = 15; y < 17; y++) {
    grid.getCell(14, y)!.isRoad = true;
    grid.getCell(17, y)!.isRoad = true;
  }
  
  return grid;
}

/**
 * Creates an L-shaped settlement cluster to test connectivity
 */
export function createLShapedSettlementGrid(): Grid {
  const grid = new Grid(10, 10);
  
  // Create L-shape: vertical line + horizontal line
  // Vertical line: (3,2) to (3,5)
  for (let y = 2; y <= 5; y++) {
    const cell = grid.getCell(3, y)!;
    cell.terrain = TerrainType.BUILDING;
    cell.isSettlement = true;
  }
  
  // Horizontal line: (4,5) to (6,5)
  for (let x = 4; x <= 6; x++) {
    const cell = grid.getCell(x, 5)!;
    cell.terrain = TerrainType.BUILDING;
    cell.isSettlement = true;
  }
  
  // Add roads around the L-shape
  // North of vertical line
  grid.getCell(3, 1)!.isRoad = true;
  grid.getCell(2, 1)!.isRoad = true;
  grid.getCell(4, 1)!.isRoad = true;
  
  // East of horizontal line
  grid.getCell(7, 5)!.isRoad = true;
  grid.getCell(7, 4)!.isRoad = true;
  grid.getCell(7, 6)!.isRoad = true;
  
  // South of horizontal line
  grid.getCell(4, 6)!.isRoad = true;
  grid.getCell(5, 6)!.isRoad = true;
  grid.getCell(6, 6)!.isRoad = true;
  
  return grid;
}

/**
 * Creates a grid with a settlement that has no roads (isolated)
 */
export function createIsolatedSettlementGrid(): Grid {
  const grid = new Grid(10, 10);
  
  // Create a 2x2 settlement in the center
  for (let y = 4; y < 6; y++) {
    for (let x = 4; x < 6; x++) {
      const cell = grid.getCell(x, y)!;
      cell.terrain = TerrainType.BUILDING;
      cell.settlementName = 'IsolatedTown';
      cell.isSettlement = true;
    }
  }
  
  // No roads added - settlement is isolated
  
  return grid;
}

/**
 * Creates a grid with mixed terrain types for testing neighbor filtering
 */
export function createMixedTerrainGrid(): Grid {
  const grid = new Grid(10, 10);
  
  // Center cell (5,5) with different terrain neighbors
  const center = grid.getCell(5, 5)!;
  center.terrain = TerrainType.GRASS;
  
  // North neighbor - WATER
  grid.getCell(5, 4)!.terrain = TerrainType.WATER;
  
  // East neighbor - FOREST
  grid.getCell(6, 5)!.terrain = TerrainType.FOREST;
  
  // South neighbor - MOUNTAIN
  grid.getCell(5, 6)!.terrain = TerrainType.MOUNTAIN;
  
  // West neighbor - GRASS (same as center)
  grid.getCell(4, 5)!.terrain = TerrainType.GRASS;
  
  return grid;
}

/**
 * Helper to verify that two cells are at the expected positions
 */
export function expectCellAt(cell: Cell | null, expectedX: number, expectedY: number): void {
  expect(cell).not.toBeNull();
  expect(cell!.position.x).toBe(expectedX);
  expect(cell!.position.y).toBe(expectedY);
}

/**
 * Helper to get all cell positions as strings for easy comparison
 */
export function getCellPositions(cells: Cell[]): string[] {
  return cells.map(cell => `${cell.position.x},${cell.position.y}`).sort();
}
