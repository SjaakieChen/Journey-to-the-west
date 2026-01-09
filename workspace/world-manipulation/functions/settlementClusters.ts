import { Grid } from '../Grid';
import { Cell } from '../Cell';
import { TerrainType } from '../types';
import { SettlementCluster } from './types';

/**
 * Default predicate for determining if a cell is part of a settlement
 */
function defaultSettlementPredicate(cell: Cell): boolean {
  return cell.settlementName !== undefined || cell.terrain === TerrainType.BUILDING;
}

/**
 * Determines all settlement clusters in the grid using flood-fill algorithm.
 * 
 * @param grid - The grid to scan for settlement clusters
 * @param predicate - Optional function to determine if a cell belongs to a settlement.
 *                    Defaults to checking for settlementName or BUILDING terrain
 * @returns Array of SettlementCluster objects, each with a unique UID
 */
export function determineSettlementClusters(
  grid: Grid,
  predicate?: (cell: Cell) => boolean
): SettlementCluster[] {
  const clusters: SettlementCluster[] = [];
  const visited = new Set<string>();
  const isSettlement = predicate ?? defaultSettlementPredicate;
  let uidCounter = 1;

  /**
   * Helper function to create a unique key for a cell position
   */
  function getKey(x: number, y: number): string {
    return `${x},${y}`;
  }

  /**
   * Flood-fill algorithm to find all connected cells in a cluster
   */
  function floodFill(startX: number, startY: number): Cell[] {
    const clusterCells: Cell[] = [];
    const stack: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];

    while (stack.length > 0) {
      const { x, y } = stack.pop()!;
      const key = getKey(x, y);

      // Skip if already visited or out of bounds
      if (visited.has(key)) continue;

      const cell = grid.getCell(x, y);
      if (!cell || !isSettlement(cell)) continue;

      // Mark as visited and add to cluster
      visited.add(key);
      clusterCells.push(cell);

      // Add neighbors to stack
      const neighbors = grid.getNeighbors(x, y);
      for (const neighbor of neighbors) {
        const neighborKey = getKey(neighbor.position.x, neighbor.position.y);
        if (!visited.has(neighborKey) && isSettlement(neighbor)) {
          stack.push({ x: neighbor.position.x, y: neighbor.position.y });
        }
      }
    }

    return clusterCells;
  }

  // Iterate through all cells in the grid
  grid.forEach((cell, x, y) => {
    const key = getKey(x, y);

    // Skip if already visited or doesn't match predicate
    if (visited.has(key) || !isSettlement(cell)) return;

    // Start flood-fill from this cell
    const clusterCells = floodFill(x, y);

    // Only create cluster if we found cells
    if (clusterCells.length > 0) {
      // Extract settlement name from first cell with settlementName
      let clusterName: string | undefined;
      for (const clusterCell of clusterCells) {
        if (clusterCell.settlementName) {
          clusterName = clusterCell.settlementName;
          break;
        }
      }

      // Create cluster with unique UID
      const cluster: SettlementCluster = {
        uid: `cluster-${uidCounter++}`,
        cells: clusterCells,
        name: clusterName,
      };

      clusters.push(cluster);
    }
  });

  return clusters;
}
