import { Grid } from '../Grid';
import { Cell } from '../Cell';
import { Road } from './types';

/**
 * Gets all road segments in the grid using flood-fill algorithm.
 * Each road is a connected cluster of road cells (isRoad === true) that connects one or two settlements.
 * 
 * @param grid - The grid to scan for road segments
 * @returns Array of Road objects, each with a unique UID, road cells, and exit cells
 */
export function getRoads(grid: Grid): Road[] {
  const roads: Road[] = [];
  const visited = new Set<string>();
  let uidCounter = 1;

  /**
   * Helper function to create a unique key for a cell position
   */
  function getKey(x: number, y: number): string {
    return `${x},${y}`;
  }

  /**
   * Flood-fill algorithm to find all connected road cells in a cluster
   */
  function floodFillRoadCluster(startX: number, startY: number): Cell[] {
    const roadCells: Cell[] = [];
    const stack: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];

    while (stack.length > 0) {
      const { x, y } = stack.pop()!;
      const key = getKey(x, y);

      // Skip if already visited or out of bounds
      if (visited.has(key)) continue;

      const cell = grid.getCell(x, y);
      if (!cell || cell.isRoad !== true) continue;

      // Mark as visited and add to cluster
      visited.add(key);
      roadCells.push(cell);

      // Add neighbors to stack
      const neighbors = grid.getNeighbors(x, y);
      for (const neighbor of neighbors) {
        const neighborKey = getKey(neighbor.position.x, neighbor.position.y);
        if (!visited.has(neighborKey) && neighbor.isRoad === true) {
          stack.push({ x: neighbor.position.x, y: neighbor.position.y });
        }
      }
    }

    return roadCells;
  }

  /**
   * Finds all settlement exit cells that border a road cluster
   */
  function findExitCells(roadCells: Cell[]): Cell[] {
    const exitCells = new Set<Cell>();

    for (const roadCell of roadCells) {
      // Get neighbors of this road cell
      const neighbors = grid.getNeighbors(roadCell.position.x, roadCell.position.y);

      // Check if neighbor is a settlement cell that borders the road
      // Exit cells are where isRoad is not true (false or undefined) and isSettlement is true
      for (const neighbor of neighbors) {
        if (neighbor.isRoad !== true && neighbor.isSettlement === true) {
          exitCells.add(neighbor);
        }
      }
    }

    return Array.from(exitCells);
  }

  // Iterate through all cells in the grid
  grid.forEach((cell, x, y) => {
    const key = getKey(x, y);

    // Skip if already visited or not a road
    if (visited.has(key) || cell.isRoad !== true) return;

    // Start flood-fill from this cell
    const roadCells = floodFillRoadCluster(x, y);

    // Only create road if we found cells
    if (roadCells.length > 0) {
      const exitCells = findExitCells(roadCells);

      // Create road with unique UID
      const road: Road = {
        uid: `road-${uidCounter++}`,
        cells: roadCells,
        exitCells: exitCells,
      };

      roads.push(road);
    }
  });

  return roads;
}
