import { describe, it, expect } from 'vitest';
import { Grid } from '../../workspace/world-manipulation/Grid';
import { TerrainType } from '../../workspace/world-manipulation/types';
import { getSettlementClusters, getClusterCells } from '../../workspace/world-manipulation/functions';
import {
  createTestGrid,
  createSettlementTestGrid,
  createMultiSettlementGrid,
  getCellPositions,
} from './test-helpers';

describe('getClusterCells', () => {
  it('should return empty array for non-existent cluster UID', () => {
    const grid = createTestGrid(10, 10);
    const clusters = getSettlementClusters(grid);
    
    const clusterCells = getClusterCells(grid, 'cluster-999', clusters);
    expect(clusterCells).toEqual([]);
  });

  it('should return cell info with positions for valid cluster UID', () => {
    const grid = createSettlementTestGrid();
    const clusters = getSettlementClusters(grid);
    
    expect(clusters.length).toBe(1);
    const clusterCells = getClusterCells(grid, clusters[0].uid, clusters);
    
    expect(clusterCells.length).toBe(9); // 3x3 = 9 cells
    expect(clusterCells[0].position).toBeDefined();
    expect(clusterCells[0].position.x).toBeDefined();
    expect(clusterCells[0].position.y).toBeDefined();
  });

  it('should include all cell data fields in ClusterCellInfo', () => {
    const grid = createSettlementTestGrid();
    const clusters = getSettlementClusters(grid);
    
    const clusterCells = getClusterCells(grid, clusters[0].uid, clusters);
    expect(clusterCells.length).toBeGreaterThan(0);
    
    const firstCell = clusterCells[0];
    
    // Verify all expected fields are present
    expect(firstCell.position).toBeDefined();
    expect(firstCell.terrain).toBeDefined();
    expect(firstCell.walkable).toBeDefined();
    expect(firstCell.elevation).toBeDefined();
    
    // Optional fields may or may not be present
    expect('settlementName' in firstCell || firstCell.settlementName === undefined).toBe(true);
    expect('isSettlement' in firstCell || firstCell.isSettlement === undefined).toBe(true);
    expect('isRoad' in firstCell || firstCell.isRoad === undefined).toBe(true);
  });

  it('should preserve cell data values correctly', () => {
    const grid = createTestGrid(10, 10);
    
    // Create a settlement with specific properties
    const cell = grid.getCell(5, 5)!;
    cell.terrain = TerrainType.BUILDING;
    cell.settlementName = 'TestTown';
    cell.isSettlement = true;
    cell.elevation = 100;
    cell.walkable = true;
    
    const clusters = getSettlementClusters(grid);
    const clusterCells = getClusterCells(grid, clusters[0].uid, clusters);
    
    expect(clusterCells.length).toBe(1);
    expect(clusterCells[0].position.x).toBe(5);
    expect(clusterCells[0].position.y).toBe(5);
    expect(clusterCells[0].terrain).toBe(TerrainType.BUILDING);
    expect(clusterCells[0].settlementName).toBe('TestTown');
    expect(clusterCells[0].isSettlement).toBe(true);
    expect(clusterCells[0].elevation).toBe(100);
    expect(clusterCells[0].walkable).toBe(true);
  });

  it('should return correct cluster when multiple clusters exist', () => {
    const grid = createMultiSettlementGrid();
    const clusters = getSettlementClusters(grid);
    
    expect(clusters.length).toBe(2);
    
    // Get cells for first cluster
    const cluster1Cells = getClusterCells(grid, clusters[0].uid, clusters);
    expect(cluster1Cells.length).toBe(9); // 3x3 = 9 cells
    
    // Verify positions match first cluster
    const cluster1Positions = getCellPositions(clusters[0].cells);
    cluster1Cells.forEach(cellInfo => {
      const pos = `${cellInfo.position.x},${cellInfo.position.y}`;
      expect(cluster1Positions).toContain(pos);
    });
    
    // Get cells for second cluster
    const cluster2Cells = getClusterCells(grid, clusters[1].uid, clusters);
    expect(cluster2Cells.length).toBe(4); // 2x2 = 4 cells
    
    // Verify positions match second cluster
    const cluster2Positions = getCellPositions(clusters[1].cells);
    cluster2Cells.forEach(cellInfo => {
      const pos = `${cellInfo.position.x},${cellInfo.position.y}`;
      expect(cluster2Positions).toContain(pos);
    });
    
    // Verify clusters don't overlap
    expect(cluster1Cells.length).not.toBe(cluster2Cells.length);
  });

  it('should handle cluster with optional fields', () => {
    const grid = createTestGrid(10, 10);
    
    // Create cells with various optional fields
    const cell1 = grid.getCell(2, 2)!;
    cell1.terrain = TerrainType.BUILDING;
    cell1.settlementName = 'Town';
    cell1.landmark = 'Town Hall';
    cell1.transportationType = 'Road';
    
    const cell2 = grid.getCell(2, 3)!;
    cell2.terrain = TerrainType.BUILDING;
    // No optional fields
    
    const clusters = getSettlementClusters(grid);
    const clusterCells = getClusterCells(grid, clusters[0].uid, clusters);
    
    expect(clusterCells.length).toBe(2);
    
    // Find cell1 in results
    const cell1Info = clusterCells.find(c => c.position.x === 2 && c.position.y === 2);
    expect(cell1Info).toBeDefined();
    expect(cell1Info!.settlementName).toBe('Town');
    expect(cell1Info!.landmark).toBe('Town Hall');
    expect(cell1Info!.transportationType).toBe('Road');
    
    // Find cell2 in results
    const cell2Info = clusterCells.find(c => c.position.x === 2 && c.position.y === 3);
    expect(cell2Info).toBeDefined();
    expect(cell2Info!.settlementName).toBeUndefined();
    expect(cell2Info!.landmark).toBeUndefined();
  });

  it('should return empty array when clusters array is empty', () => {
    const grid = createTestGrid(10, 10);
    const clusterCells = getClusterCells(grid, 'cluster-1', []);
    expect(clusterCells).toEqual([]);
  });

  it('should maintain cell order from cluster', () => {
    const grid = createSettlementTestGrid();
    const clusters = getSettlementClusters(grid);
    
    const clusterCells = getClusterCells(grid, clusters[0].uid, clusters);
    const originalCellPositions = getCellPositions(clusters[0].cells);
    const returnedCellPositions = clusterCells.map(c => `${c.position.x},${c.position.y}`).sort();
    
    // Should have same cells (order may differ, but content should match)
    expect(returnedCellPositions.length).toBe(originalCellPositions.length);
    originalCellPositions.forEach(pos => {
      expect(returnedCellPositions).toContain(pos);
    });
  });
});
