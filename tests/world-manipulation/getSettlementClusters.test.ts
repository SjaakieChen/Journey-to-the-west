import { describe, it, expect } from 'vitest';
import { Grid } from '../../workspace/world-manipulation/Grid';
import { TerrainType } from '../../workspace/world-manipulation/types';
import { getSettlementClusters } from '../../workspace/world-manipulation/functions/getSettlementClusters';
import {
  createTestGrid,
  createSettlementTestGrid,
  createMultiSettlementGrid,
  createLShapedSettlementGrid,
  createIsolatedSettlementGrid,
  getCellPositions,
} from './test-helpers';

describe('getSettlementClusters', () => {
  it('should return empty array for empty grid with no settlements', () => {
    const grid = createTestGrid(10, 10);
    const clusters = getSettlementClusters(grid);
    expect(clusters.length).toBe(0);
  });

  it('should detect single isolated settlement cell', () => {
    const grid = createTestGrid(10, 10);
    const cell = grid.getCell(5, 5)!;
    cell.terrain = TerrainType.BUILDING;
    
    const clusters = getSettlementClusters(grid);
    expect(clusters.length).toBe(1);
    expect(clusters[0].cells.length).toBe(1);
    expect(clusters[0].cells[0]).toBe(cell);
    expect(clusters[0].uid).toBe('cluster-1');
  });

  it('should detect single connected cluster (3x3 block)', () => {
    const grid = createSettlementTestGrid();
    const clusters = getSettlementClusters(grid);
    
    expect(clusters.length).toBe(1);
    expect(clusters[0].cells.length).toBe(9); // 3x3 = 9 cells
    expect(clusters[0].name).toBe('TestTown');
    expect(clusters[0].uid).toBe('cluster-1');
  });

  it('should detect multiple disconnected clusters', () => {
    const grid = createMultiSettlementGrid();
    const clusters = getSettlementClusters(grid);
    
    expect(clusters.length).toBe(2);
    
    // First cluster should have 9 cells (3x3)
    expect(clusters[0].cells.length).toBe(9);
    expect(clusters[0].name).toBe('TownA');
    
    // Second cluster should have 4 cells (2x2)
    expect(clusters[1].cells.length).toBe(4);
    expect(clusters[1].name).toBe('TownB');
    
    // UIDs should be unique
    expect(clusters[0].uid).not.toBe(clusters[1].uid);
  });

  it('should detect L-shaped cluster as single connected cluster', () => {
    const grid = createLShapedSettlementGrid();
    const clusters = getSettlementClusters(grid);
    
    expect(clusters.length).toBe(1);
    // L-shape: 4 vertical + 3 horizontal - 1 overlap = 6 cells
    expect(clusters[0].cells.length).toBe(7); // Actually: (2,2-5) + (4-6,5) = 4 + 3 = 7
  });

  it('should extract settlement name from cluster cells', () => {
    const grid = createTestGrid(10, 10);
    
    // Create cluster with settlement name
    for (let y = 2; y < 5; y++) {
      for (let x = 2; x < 5; x++) {
        const cell = grid.getCell(x, y)!;
        cell.terrain = TerrainType.BUILDING;
        cell.settlementName = 'NamedTown';
        cell.isSettlement = true;
      }
    }
    
    const clusters = getSettlementClusters(grid);
    expect(clusters.length).toBe(1);
    expect(clusters[0].name).toBe('NamedTown');
  });

  it('should handle cluster without settlement name', () => {
    const grid = createTestGrid(10, 10);
    
    // Create cluster without settlement name (only BUILDING terrain)
    for (let y = 2; y < 5; y++) {
      for (let x = 2; x < 5; x++) {
        const cell = grid.getCell(x, y)!;
        cell.terrain = TerrainType.BUILDING;
        // No settlementName set
      }
    }
    
    const clusters = getSettlementClusters(grid);
    expect(clusters.length).toBe(1);
    expect(clusters[0].name).toBeUndefined();
  });

  it('should use default predicate (BUILDING terrain or settlementName)', () => {
    const grid = createTestGrid(10, 10);
    
    // Create cluster with BUILDING terrain
    const cell1 = grid.getCell(2, 2)!;
    cell1.terrain = TerrainType.BUILDING;
    
    // Create cluster with settlementName but different terrain
    const cell2 = grid.getCell(5, 5)!;
    cell2.terrain = TerrainType.GRASS;
    cell2.settlementName = 'GrassTown';
    
    // Create non-settlement cell
    const cell3 = grid.getCell(8, 8)!;
    cell3.terrain = TerrainType.GRASS;
    
    const clusters = getSettlementClusters(grid);
    expect(clusters.length).toBe(2); // Both BUILDING and settlementName should be detected
  });

  it('should use custom predicate function', () => {
    const grid = createTestGrid(10, 10);
    
    // Create cells with isSettlement flag
    const cell1 = grid.getCell(2, 2)!;
    cell1.isSettlement = true;
    cell1.terrain = TerrainType.GRASS;
    
    const cell2 = grid.getCell(2, 3)!;
    cell2.isSettlement = true;
    cell2.terrain = TerrainType.GRASS;
    
    // Create BUILDING cell that should NOT be included with custom predicate
    const cell3 = grid.getCell(5, 5)!;
    cell3.terrain = TerrainType.BUILDING;
    cell3.isSettlement = false;
    
    const clusters = getSettlementClusters(grid, (cell) => cell.isSettlement === true);
    
    expect(clusters.length).toBe(1);
    expect(clusters[0].cells.length).toBe(2);
    expect(clusters[0].cells).toContain(cell1);
    expect(clusters[0].cells).toContain(cell2);
  });

  it('should handle cluster spanning grid edges', () => {
    const grid = createTestGrid(5, 5);
    
    // Create cluster at top-left corner
    grid.getCell(0, 0)!.terrain = TerrainType.BUILDING;
    grid.getCell(0, 1)!.terrain = TerrainType.BUILDING;
    grid.getCell(1, 0)!.terrain = TerrainType.BUILDING;
    
    // Create cluster at bottom-right corner
    grid.getCell(4, 4)!.terrain = TerrainType.BUILDING;
    grid.getCell(4, 3)!.terrain = TerrainType.BUILDING;
    grid.getCell(3, 4)!.terrain = TerrainType.BUILDING;
    
    const clusters = getSettlementClusters(grid);
    expect(clusters.length).toBe(2);
    expect(clusters[0].cells.length).toBe(3);
    expect(clusters[1].cells.length).toBe(3);
  });

  it('should assign unique UIDs to each cluster', () => {
    const grid = createMultiSettlementGrid();
    const clusters = getSettlementClusters(grid);
    
    expect(clusters.length).toBeGreaterThan(1);
    const uids = clusters.map(c => c.uid);
    const uniqueUids = new Set(uids);
    expect(uniqueUids.size).toBe(uids.length); // All UIDs should be unique
    expect(uids[0]).toBe('cluster-1');
    expect(uids[1]).toBe('cluster-2');
  });

  it('should handle isolated settlement with no roads', () => {
    const grid = createIsolatedSettlementGrid();
    const clusters = getSettlementClusters(grid);
    
    expect(clusters.length).toBe(1);
    expect(clusters[0].cells.length).toBe(4); // 2x2 = 4 cells
    expect(clusters[0].name).toBe('IsolatedTown');
  });

  it('should not include disconnected cells in same cluster', () => {
    const grid = createTestGrid(10, 10);
    
    // Create two separate 2x2 blocks
    for (let y = 2; y < 4; y++) {
      for (let x = 2; x < 4; x++) {
        grid.getCell(x, y)!.terrain = TerrainType.BUILDING;
      }
    }
    
    for (let y = 6; y < 8; y++) {
      for (let x = 6; x < 8; x++) {
        grid.getCell(x, y)!.terrain = TerrainType.BUILDING;
      }
    }
    
    const clusters = getSettlementClusters(grid);
    expect(clusters.length).toBe(2);
    expect(clusters[0].cells.length).toBe(4);
    expect(clusters[1].cells.length).toBe(4);
  });

  it('should handle diagonal non-connectivity (only 4-directional)', () => {
    const grid = createTestGrid(5, 5);
    
    // Create diagonal cells that should NOT be connected
    grid.getCell(2, 2)!.terrain = TerrainType.BUILDING;
    grid.getCell(3, 3)!.terrain = TerrainType.BUILDING;
    // These are diagonally adjacent, not orthogonally connected
    
    const clusters = getSettlementClusters(grid);
    expect(clusters.length).toBe(2); // Should be two separate clusters
  });
});
