import { Grid } from '../Grid';
import { SettlementCluster, ClusterCellInfo } from './types';

/**
 * Returns all cell information within a settlement cluster identified by its UID.
 * Includes position and all cell data fields (including future optional fields).
 * 
 * @param grid - The grid containing the cells
 * @param clusterUid - The unique identifier of the settlement cluster
 * @param clusters - Array of all settlement clusters to search
 * @returns Array of ClusterCellInfo objects containing complete cell information,
 *          or empty array if cluster not found
 */
export function getClusterCells(
  grid: Grid,
  clusterUid: string,
  clusters: SettlementCluster[]
): ClusterCellInfo[] {
  // Find the cluster with matching UID
  const cluster = clusters.find(c => c.uid === clusterUid);

  // Return empty array if cluster not found
  if (!cluster) {
    return [];
  }

  // Map each cell to ClusterCellInfo with position and all cell data
  return cluster.cells.map(cell => {
    const cellData = cell.toData();
    return {
      position: cell.position,
      ...cellData,
    };
  });
}
