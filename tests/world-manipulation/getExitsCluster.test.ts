import { describe, it, expect } from 'vitest';
import { Grid } from '../../workspace/world-manipulation/Grid';
import { TerrainType } from '../../workspace/world-manipulation/types';
import { getSettlementClusters, getExitsCluster } from '../../workspace/world-manipulation/functions';
import {
  createTestGrid,
  createSettlementTestGrid,
  createIsolatedSettlementGrid,
  createMultiSettlementGrid,
  getCellPositions,
} from './test-helpers';

describe('getExitsCluster', () => {
  it('should return empty array for non-existent cluster UID', () => {
    const grid = createTestGrid(10, 10);
    const clusters = getSettlementClusters(grid);
    
    const exits = getExitsCluster(grid, 'cluster-999', clusters);
    expect(exits).toEqual([]);
  });

  it('should return exits for cluster with multiple exit points', () => {
    const grid = createSettlementTestGrid();
    const clusters = getSettlementClusters(grid);
    
    expect(clusters.length).toBe(1);
    const exits = getExitsCluster(grid, clusters[0].uid, clusters);
    
    // The 3x3 settlement has roads on all four sides
    // All 8 border cells (outer ring of 3x3) should be exits
    // Actually, it's a 3x3, so only the outer cells border roads
    // Top row: (3,3), (4,3), (5,3) - all border north road
    // Bottom row: (3,5), (4,5), (5,5) - all border south road
    // Left column: (3,3), (3,4), (3,5) - all border west road
    // Right column: (5,3), (5,4), (5,5) - all border east road
    // But we count each cell only once, so all 8 border cells are exits
    expect(exits.length).toBeGreaterThan(0);
    
    // Verify all exits are cells from the cluster
    const clusterCellPositions = getCellPositions(clusters[0].cells);
    exits.forEach(exit => {
      const exitPos = `${exit.position.x},${exit.position.y}`;
      expect(clusterCellPositions).toContain(exitPos);
    });
  });

  it('should return empty array for cluster with no exits (isolated)', () => {
    const grid = createIsolatedSettlementGrid();
    const clusters = getSettlementClusters(grid);
    
    expect(clusters.length).toBe(1);
    const exits = getExitsCluster(grid, clusters[0].uid, clusters);
    
    expect(exits.length).toBe(0); // No roads, so no exits
  });

  it('should return single exit point correctly', () => {
    const grid = createTestGrid(10, 10);
    
    // Create a single-cell settlement
    const settlementCell = grid.getCell(5, 5)!;
    settlementCell.terrain = TerrainType.BUILDING;
    settlementCell.isSettlement = true;
    
    // Add road only to the north
    grid.getCell(5, 4)!.isRoad = true;
    
    const clusters = getSettlementClusters(grid);
    expect(clusters.length).toBe(1);
    
    const exits = getExitsCluster(grid, clusters[0].uid, clusters);
    expect(exits.length).toBe(1);
    expect(exits[0]).toBe(settlementCell);
  });

  it('should return exits where all border cells are exits', () => {
    const grid = createTestGrid(10, 10);
    
    // Create a 2x2 settlement
    for (let y = 4; y < 6; y++) {
      for (let x = 4; x < 6; x++) {
        const cell = grid.getCell(x, y)!;
        cell.terrain = TerrainType.BUILDING;
        cell.isSettlement = true;
      }
    }
    
    // Surround it with roads on all sides
    for (let x = 3; x < 7; x++) {
      grid.getCell(x, 3)!.isRoad = true; // north
      grid.getCell(x, 6)!.isRoad = true; // south
    }
    for (let y = 4; y < 6; y++) {
      grid.getCell(3, y)!.isRoad = true; // west
      grid.getCell(6, y)!.isRoad = true; // east
    }
    
    const clusters = getSettlementClusters(grid);
    const exits = getExitsCluster(grid, clusters[0].uid, clusters);
    
    // All 4 cells of the 2x2 should be exits (they all border roads)
    expect(exits.length).toBe(4);
  });

  it('should only return cluster cells that border roads', () => {
    const grid = createTestGrid(10, 10);
    
    // Create a 3x3 settlement
    for (let y = 3; y < 6; y++) {
      for (let x = 3; x < 6; x++) {
        const cell = grid.getCell(x, y)!;
        cell.terrain = TerrainType.BUILDING;
        cell.isSettlement = true;
      }
    }
    
    // Add road only on the east side
    for (let y = 3; y < 6; y++) {
      grid.getCell(6, y)!.isRoad = true;
    }
    
    const clusters = getSettlementClusters(grid);
    const exits = getExitsCluster(grid, clusters[0].uid, clusters);
    
    // Only the 3 cells on the east edge should be exits
    expect(exits.length).toBe(3);
    const exitPositions = getCellPositions(exits);
    expect(exitPositions).toContain('5,3');
    expect(exitPositions).toContain('5,4');
    expect(exitPositions).toContain('5,5');
    
    // Center cell should NOT be an exit
    expect(exitPositions).not.toContain('4,4');
  });

  it('should work with multiple clusters', () => {
    const grid = createMultiSettlementGrid();
    const clusters = getSettlementClusters(grid);
    
    expect(clusters.length).toBe(2);
    
    // Get exits for first cluster
    const exits1 = getExitsCluster(grid, clusters[0].uid, clusters);
    expect(exits1.length).toBeGreaterThan(0);
    
    // Get exits for second cluster
    const exits2 = getExitsCluster(grid, clusters[1].uid, clusters);
    expect(exits2.length).toBeGreaterThan(0);
    
    // Verify exits belong to correct clusters
    const cluster1Positions = getCellPositions(clusters[0].cells);
    exits1.forEach(exit => {
      expect(cluster1Positions).toContain(`${exit.position.x},${exit.position.y}`);
    });
    
    const cluster2Positions = getCellPositions(clusters[1].cells);
    exits2.forEach(exit => {
      expect(cluster2Positions).toContain(`${exit.position.x},${exit.position.y}`);
    });
  });

  it('should handle cluster with roads on diagonal (not counted)', () => {
    const grid = createTestGrid(10, 10);
    
    // Create a single settlement cell
    const settlementCell = grid.getCell(5, 5)!;
    settlementCell.terrain = TerrainType.BUILDING;
    settlementCell.isSettlement = true;
    
    // Add road diagonally (should NOT count as exit)
    grid.getCell(6, 6)!.isRoad = true;
    
    // Add road orthogonally (should count as exit)
    grid.getCell(5, 4)!.isRoad = true;
    
    const clusters = getSettlementClusters(grid);
    const exits = getExitsCluster(grid, clusters[0].uid, clusters);
    
    // Should only have one exit (orthogonal road)
    expect(exits.length).toBe(1);
    expect(exits[0]).toBe(settlementCell);
  });

  it('should return empty array when clusters array is empty', () => {
    const grid = createTestGrid(10, 10);
    const exits = getExitsCluster(grid, 'cluster-1', []);
    expect(exits).toEqual([]);
  });
});
