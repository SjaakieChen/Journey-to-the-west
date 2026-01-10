import { describe, it, expect } from 'vitest';
import { Grid } from '../../workspace/world-manipulation/Grid';
import { TerrainType } from '../../workspace/world-manipulation/types';
import {
  getSettlementClusters,
  getExitsCluster,
  getClusterCells,
  getCellNeighbors,
} from '../../workspace/world-manipulation/functions';

describe('Integration: World Generation → Settlement Detection → Exit Analysis', () => {
  describe('Simple Settlement with Roads workflow', () => {
    it('should complete full pipeline: generate → detect → find exits → extract data', () => {
      // Step 1: Generate World/Terrain
      const grid = new Grid(15, 15);
      
      // Fill with base terrain
      grid.forEach((cell) => {
        cell.setTerrain(TerrainType.GRASS);
      });
      
      // Step 2: Mark Settlements
      // Create a 3x3 settlement in the center
      for (let y = 6; y < 9; y++) {
        for (let x = 6; x < 9; x++) {
          const cell = grid.getCell(x, y)!;
          cell.terrain = TerrainType.BUILDING;
          cell.settlementName = 'CentralTown';
          cell.isSettlement = true;
        }
      }
      
      // Step 3: Add Roads
      // Add roads connecting to the settlement
      for (let x = 5; x < 10; x++) {
        grid.getCell(x, 5)!.isRoad = true; // north road
        grid.getCell(x, 9)!.isRoad = true; // south road
      }
      for (let y = 6; y < 9; y++) {
        grid.getCell(5, y)!.isRoad = true; // west road
        grid.getCell(9, y)!.isRoad = true; // east road
      }
      
      // Step 4: Detect Clusters
      const clusters = getSettlementClusters(grid, (cell) => cell.isSettlement === true);
      
      expect(clusters.length).toBe(1);
      expect(clusters[0].cells.length).toBe(9); // 3x3 = 9 cells
      expect(clusters[0].name).toBe('CentralTown');
      expect(clusters[0].uid).toBe('cluster-1');
      
      // Step 5: Find Exits
      const exits = getExitsCluster(grid, clusters[0].uid, clusters);
      
      expect(exits.length).toBeGreaterThan(0);
      // All 8 border cells of the 3x3 should be exits
      expect(exits.length).toBe(8);
      
      // Verify exits are actually cluster cells that border roads
      exits.forEach(exit => {
        expect(clusters[0].cells).toContain(exit);
        
        // Verify this exit cell has at least one road neighbor
        const neighbors = getCellNeighbors(grid, exit);
        const hasRoadNeighbor = neighbors.some(n => n.isRoad === true);
        expect(hasRoadNeighbor).toBe(true);
      });
      
      // Step 6: Extract Cluster Data
      const clusterCells = getClusterCells(grid, clusters[0].uid, clusters);
      
      expect(clusterCells.length).toBe(9);
      expect(clusterCells[0].position).toBeDefined();
      expect(clusterCells[0].terrain).toBe(TerrainType.BUILDING);
      expect(clusterCells[0].settlementName).toBe('CentralTown');
      expect(clusterCells[0].isSettlement).toBe(true);
    });
  });

  describe('Multiple Settlements workflow', () => {
    it('should handle multiple disconnected settlements with road network', () => {
      // Step 1: Generate World
      const grid = new Grid(25, 25);
      grid.forEach((cell) => {
        cell.setTerrain(TerrainType.GRASS);
      });
      
      // Step 2: Mark Multiple Settlements
      // First settlement (top-left)
      for (let y = 3; y < 6; y++) {
        for (let x = 3; x < 6; x++) {
          const cell = grid.getCell(x, y)!;
          cell.terrain = TerrainType.BUILDING;
          cell.settlementName = 'TownA';
          cell.isSettlement = true;
        }
      }
      
      // Second settlement (bottom-right)
      for (let y = 18; y < 21; y++) {
        for (let x = 18; x < 21; x++) {
          const cell = grid.getCell(x, y)!;
          cell.terrain = TerrainType.BUILDING;
          cell.settlementName = 'TownB';
          cell.isSettlement = true;
        }
      }
      
      // Step 3: Add Road Network
      // Roads around first settlement
      for (let x = 2; x < 7; x++) {
        grid.getCell(x, 2)!.isRoad = true;
        grid.getCell(x, 6)!.isRoad = true;
      }
      for (let y = 3; y < 6; y++) {
        grid.getCell(2, y)!.isRoad = true;
        grid.getCell(6, y)!.isRoad = true;
      }
      
      // Roads around second settlement
      for (let x = 17; x < 22; x++) {
        grid.getCell(x, 17)!.isRoad = true;
        grid.getCell(x, 21)!.isRoad = true;
      }
      for (let y = 18; y < 21; y++) {
        grid.getCell(17, y)!.isRoad = true;
        grid.getCell(21, y)!.isRoad = true;
      }
      
      // Connecting road (horizontal path)
      for (let x = 7; x < 17; x++) {
        grid.getCell(x, 12)!.isRoad = true;
      }
      
      // Step 4: Detect All Clusters
      const clusters = getSettlementClusters(grid, (cell) => cell.isSettlement === true);
      
      expect(clusters.length).toBe(2);
      expect(clusters[0].cells.length).toBe(9);
      expect(clusters[1].cells.length).toBe(9);
      expect(clusters[0].name).toBe('TownA');
      expect(clusters[1].name).toBe('TownB');
      
      // Step 5: Find Exits for Each Cluster
      const exitsA = getExitsCluster(grid, clusters[0].uid, clusters);
      const exitsB = getExitsCluster(grid, clusters[1].uid, clusters);
      
      expect(exitsA.length).toBeGreaterThan(0);
      expect(exitsB.length).toBeGreaterThan(0);
      
      // Verify exits belong to correct clusters
      exitsA.forEach(exit => {
        expect(clusters[0].cells).toContain(exit);
        expect(clusters[1].cells).not.toContain(exit);
      });
      
      exitsB.forEach(exit => {
        expect(clusters[1].cells).toContain(exit);
        expect(clusters[0].cells).not.toContain(exit);
      });
      
      // Step 6: Extract Data for All Clusters
      const clusterACells = getClusterCells(grid, clusters[0].uid, clusters);
      const clusterBCells = getClusterCells(grid, clusters[1].uid, clusters);
      
      expect(clusterACells.length).toBe(9);
      expect(clusterBCells.length).toBe(9);
      expect(clusterACells[0].settlementName).toBe('TownA');
      expect(clusterBCells[0].settlementName).toBe('TownB');
    });
  });

  describe('Complex Settlement Layout workflow', () => {
    it('should handle L-shaped settlement and verify all exit points', () => {
      // Step 1: Generate World
      const grid = new Grid(12, 12);
      grid.forEach((cell) => {
        cell.setTerrain(TerrainType.GRASS);
      });
      
      // Step 2: Mark L-shaped Settlement
      // Vertical line: (4,3) to (4,7)
      for (let y = 3; y <= 7; y++) {
        const cell = grid.getCell(4, y)!;
        cell.terrain = TerrainType.BUILDING;
        cell.settlementName = 'LTown';
        cell.isSettlement = true;
      }
      
      // Horizontal line: (5,7) to (8,7)
      for (let x = 5; x <= 8; x++) {
        const cell = grid.getCell(x, 7)!;
        cell.terrain = TerrainType.BUILDING;
        cell.settlementName = 'LTown';
        cell.isSettlement = true;
      }
      
      // Step 3: Add Roads
      // Surround the L-shape with roads
      // North of vertical line
      grid.getCell(3, 2)!.isRoad = true;
      grid.getCell(4, 2)!.isRoad = true;
      grid.getCell(5, 2)!.isRoad = true;
      
      // East of horizontal line
      grid.getCell(9, 6)!.isRoad = true;
      grid.getCell(9, 7)!.isRoad = true;
      grid.getCell(9, 8)!.isRoad = true;
      
      // South of horizontal line
      grid.getCell(5, 8)!.isRoad = true;
      grid.getCell(6, 8)!.isRoad = true;
      grid.getCell(7, 8)!.isRoad = true;
      grid.getCell(8, 8)!.isRoad = true;
      
      // West of vertical line
      grid.getCell(3, 3)!.isRoad = true;
      grid.getCell(3, 4)!.isRoad = true;
      grid.getCell(3, 5)!.isRoad = true;
      grid.getCell(3, 6)!.isRoad = true;
      
      // Step 4: Detect Cluster (should be single cluster due to connectivity)
      const clusters = getSettlementClusters(grid, (cell) => cell.isSettlement === true);
      
      expect(clusters.length).toBe(1);
      // L-shape: 5 vertical (y=3-7 at x=4) + 4 horizontal (x=5-8 at y=7) = 9 cells total
      // Note: (4,7) is the corner connecting both lines
      expect(clusters[0].cells.length).toBe(9);
      expect(clusters[0].name).toBe('LTown');
      
      // Step 5: Find All Exits
      const exits = getExitsCluster(grid, clusters[0].uid, clusters);
      
      // Should have multiple exit points around the L-shape
      expect(exits.length).toBeGreaterThan(0);
      
      // Verify each exit has a road neighbor
      exits.forEach(exit => {
        const neighbors = getCellNeighbors(grid, exit);
        const hasRoad = neighbors.some(n => n.isRoad === true);
        expect(hasRoad).toBe(true);
      });
      
      // Step 6: Extract Cluster Data
      const clusterCells = getClusterCells(grid, clusters[0].uid, clusters);
      expect(clusterCells.length).toBe(9);
      
      // Verify all cells have correct properties
      clusterCells.forEach(cellInfo => {
        expect(cellInfo.terrain).toBe(TerrainType.BUILDING);
        expect(cellInfo.settlementName).toBe('LTown');
        expect(cellInfo.isSettlement).toBe(true);
      });
    });
  });

  describe('World Generation Pipeline with Realistic Scenarios', () => {
    it('should handle complete pipeline with mixed terrain and settlements', () => {
      // Step 1: Generate World with Mixed Terrain
      const grid = new Grid(20, 20);
      
      // Create varied terrain
      grid.forEach((cell, x, y) => {
        if (x < 7 && y < 7) {
          cell.setTerrain(TerrainType.WATER);
        } else if (x > 13 && y > 13) {
          cell.setTerrain(TerrainType.MOUNTAIN);
        } else {
          cell.setTerrain(TerrainType.GRASS);
        }
      });
      
      // Step 2: Mark Settlements in suitable locations (not water/mountain)
      // Settlement 1: Near water
      for (let y = 8; y < 11; y++) {
        for (let x = 8; x < 11; x++) {
          const cell = grid.getCell(x, y)!;
          if (cell.terrain !== TerrainType.WATER && cell.terrain !== TerrainType.MOUNTAIN) {
            cell.terrain = TerrainType.BUILDING;
            cell.settlementName = 'CoastalTown';
            cell.isSettlement = true;
          }
        }
      }
      
      // Settlement 2: In grass area
      for (let y = 12; y < 15; y++) {
        for (let x = 3; x < 6; x++) {
          const cell = grid.getCell(x, y)!;
          cell.terrain = TerrainType.BUILDING;
          cell.settlementName = 'PlainsTown';
          cell.isSettlement = true;
        }
      }
      
      // Step 3: Add Roads connecting settlements
      // Horizontal road connecting settlements
      for (let x = 6; x < 11; x++) {
        const cell = grid.getCell(x, 10);
        if (cell && cell.terrain !== TerrainType.WATER && cell.terrain !== TerrainType.MOUNTAIN) {
          cell.isRoad = true;
        }
      }
      
      // Roads around settlements
      for (let x = 7; x < 12; x++) {
        if (grid.getCell(x, 7)?.terrain !== TerrainType.WATER) {
          grid.getCell(x, 7)!.isRoad = true;
        }
        if (grid.getCell(x, 11)?.terrain !== TerrainType.WATER) {
          grid.getCell(x, 11)!.isRoad = true;
        }
      }
      
      // Step 4: Detect All Clusters
      const clusters = getSettlementClusters(grid, (cell) => cell.isSettlement === true);
      
      expect(clusters.length).toBe(2);
      expect(clusters.some(c => c.name === 'CoastalTown')).toBe(true);
      expect(clusters.some(c => c.name === 'PlainsTown')).toBe(true);
      
      // Step 5: Find Exits for All Clusters
      clusters.forEach(cluster => {
        const exits = getExitsCluster(grid, cluster.uid, clusters);
        expect(exits.length).toBeGreaterThanOrEqual(0);
        
        // Verify exits are valid
        exits.forEach(exit => {
          expect(cluster.cells).toContain(exit);
          const neighbors = getCellNeighbors(grid, exit);
          const hasRoad = neighbors.some(n => n.isRoad === true);
          expect(hasRoad).toBe(true);
        });
      });
      
      // Step 6: Extract Complete Data
      clusters.forEach(cluster => {
        const clusterCells = getClusterCells(grid, cluster.uid, clusters);
        expect(clusterCells.length).toBeGreaterThan(0);
        expect(clusterCells[0].position).toBeDefined();
        expect(clusterCells[0].settlementName).toBeDefined();
      });
    });
  });
});
