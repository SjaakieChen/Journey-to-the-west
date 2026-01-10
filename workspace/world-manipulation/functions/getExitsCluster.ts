import { Grid } from '../Grid';
import { Cell } from '../Cell';
import { TerrainType } from '../types';
import { SettlementCluster } from './types';

/**
 * Gets all cells in a settlement cluster that border a road (isRoad === true).
 * These cells represent exits/entrances to the settlement.
 * 
 * @param grid - The grid containing the cells
 * @param clusterUid - The unique identifier of the settlement cluster
 * @param clusters - Array of all settlement clusters to search
 * @returns Array of cells that border roads, or empty array if cluster not found or has no exits
 */
export function getExitsCluster(
  grid: Grid,
  clusterUid: string,
  clusters: SettlementCluster[]
): Cell[] {
  // Find the cluster with matching UID
  const cluster = clusters.find(c => c.uid === clusterUid);

  // Return empty array if cluster not found
  if (!cluster) {
    return [];
  }

  const exits: Cell[] = [];

  // Check each cell in the cluster
  for (const cell of cluster.cells) {
    // Get neighbors of this cell
    const neighbors = grid.getNeighbors(cell.position.x, cell.position.y);

    // Check if any neighbor is a road
    const hasRoadNeighbor = neighbors.some(
      neighbor => neighbor.isRoad === true
    );

    // If this cell borders a road, it's an exit
    if (hasRoadNeighbor) {
      exits.push(cell);
    }
  }

  return exits;
}
