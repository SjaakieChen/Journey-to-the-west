import { Cell } from '../Cell';
import { Position, CellData } from '../types';

/**
 * Represents a cluster of connected settlement cells
 */
export interface SettlementCluster {
  /** Unique identifier for the cluster (e.g., "cluster-1", "cluster-2") */
  uid: string;
  /** Array of cells that belong to this cluster */
  cells: Cell[];
  /** Optional settlement name (extracted from cell.settlementName) */
  name?: string;
  /** Additional optional fields for future use */
  metadata?: Record<string, any>;
}

/**
 * Complete information about a cell within a cluster, including position and all cell data.
 * This includes all current CellData fields and is extensible for future optional fields.
 */
export interface ClusterCellInfo extends CellData {
  /** Position of the cell in the grid */
  position: Position;
}

/**
 * Represents a connected road segment with exit cells at settlement boundaries
 */
export interface Road {
  /** Unique identifier for the road (e.g., "road-1", "road-2") */
  uid: string;
  /** Array of road cells (where isRoad === true) */
  cells: Cell[];
  /** Array of settlement exit cells (where isRoad === false but border the road) */
  exitCells: Cell[];
}
