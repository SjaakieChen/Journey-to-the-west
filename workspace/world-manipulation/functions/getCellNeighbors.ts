import { Grid } from '../Grid';
import { Cell } from '../Cell';
import { TerrainType } from '../types';

/**
 * Gets neighboring cells for a given cell.
 * Wrapper around grid.getNeighbors() for convenience.
 * 
 * @param grid - The grid containing the cell
 * @param cell - The cell to get neighbors for
 * @returns Array of neighboring cells (4-directional), or empty array if cell is null
 */
export function getCellNeighbors(grid: Grid, cell: Cell | null): Cell[] {
  if (!cell) {
    return [];
  }

  return grid.getNeighbors(cell.position.x, cell.position.y);
}

/**
 * Finds neighboring cells at specific coordinates.
 * Wrapper around grid.getNeighbors().
 * 
 * @param grid - The grid to search
 * @param x - X coordinate
 * @param y - Y coordinate
 * @returns Array of neighboring cells (4-directional)
 */
export function findNeighborsAt(grid: Grid, x: number, y: number): Cell[] {
  return grid.getNeighbors(x, y);
}

/**
 * Finds neighbors of a cell that match a specific terrain type.
 * 
 * @param grid - The grid containing the cell
 * @param cell - The cell to find neighbors for
 * @param terrainType - The terrain type to filter by
 * @returns Array of neighboring cells with the specified terrain type
 */
export function findNeighborsByTerrain(
  grid: Grid,
  cell: Cell | null,
  terrainType: TerrainType
): Cell[] {
  if (!cell) {
    return [];
  }

  const neighbors = grid.getNeighbors(cell.position.x, cell.position.y);
  return neighbors.filter(neighbor => neighbor.terrain === terrainType);
}
