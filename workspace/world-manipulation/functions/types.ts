import { Cell } from '../Cell';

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
