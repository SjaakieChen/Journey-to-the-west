import { describe, it, expect } from 'vitest';
import { Grid } from '../../workspace/world-manipulation/Grid';
import { TerrainType } from '../../workspace/world-manipulation/types';
import { getRoads, getSettlementClusters } from '../../workspace/world-manipulation/functions';
import {
  createTestGrid,
  getCellPositions,
} from './test-helpers';

describe('getRoads', () => {
  it('should return empty array when there are no roads', () => {
    const grid = createTestGrid(10, 10);
    const roads = getRoads(grid);
    expect(roads).toEqual([]);
  });

  it('should find a single road connecting two settlements', () => {
    const grid = createTestGrid(20, 20);
    
    // Create first settlement (3x3 at left)
    for (let y = 3; y < 6; y++) {
      for (let x = 3; x < 6; x++) {
        const cell = grid.getCell(x, y)!;
        cell.terrain = TerrainType.BUILDING;
        cell.settlementName = 'TownA';
        cell.isSettlement = true;
      }
    }
    
    // Create second settlement (3x3 at right)
    for (let y = 3; y < 6; y++) {
      for (let x = 15; x < 18; x++) {
        const cell = grid.getCell(x, y)!;
        cell.terrain = TerrainType.BUILDING;
        cell.settlementName = 'TownB';
        cell.isSettlement = true;
      }
    }
    
    // Create connecting road (horizontal path)
    for (let x = 6; x < 15; x++) {
      grid.getCell(x, 4)!.isRoad = true;
    }
    
    // Add exit cells: settlement cells that border the road
    grid.getCell(5, 4)!.isSettlement = true; // Exit from TownA
    grid.getCell(15, 4)!.isSettlement = true; // Exit from TownB
    
    const roads = getRoads(grid);
    
    expect(roads.length).toBe(1);
    expect(roads[0].uid).toBe('road-1');
    expect(roads[0].cells.length).toBe(9); // 9 road cells (x: 6-14, y: 4)
    expect(roads[0].exitCells.length).toBeGreaterThanOrEqual(2);
    
    // Verify exit cells are settlement cells (not roads)
    roads[0].exitCells.forEach(exit => {
      expect(exit.isRoad).not.toBe(true); // Should be false or undefined
      expect(exit.isSettlement).toBe(true);
    });
  });

  it('should find multiple disconnected roads', () => {
    const grid = createTestGrid(20, 20);
    
    // First settlement pair
    for (let y = 2; y < 5; y++) {
      for (let x = 2; x < 5; x++) {
        grid.getCell(x, y)!.terrain = TerrainType.BUILDING;
        grid.getCell(x, y)!.isSettlement = true;
      }
    }
    
    // Second settlement pair
    for (let y = 15; y < 18; y++) {
      for (let x = 15; x < 18; x++) {
        grid.getCell(x, y)!.terrain = TerrainType.BUILDING;
        grid.getCell(x, y)!.isSettlement = true;
      }
    }
    
    // First road (horizontal)
    for (let x = 6; x < 12; x++) {
      grid.getCell(x, 3)!.isRoad = true;
    }
    
    // Second road (vertical)
    for (let y = 7; y < 14; y++) {
      grid.getCell(16, y)!.isRoad = true;
    }
    
    const roads = getRoads(grid);
    
    expect(roads.length).toBe(2);
    expect(roads[0].uid).toBe('road-1');
    expect(roads[1].uid).toBe('road-2');
    
    // Verify each road has its own cells
    const road1Positions = getCellPositions(roads[0].cells);
    const road2Positions = getCellPositions(roads[1].cells);
    
    // Roads should not share any cells
    road1Positions.forEach(pos => {
      expect(road2Positions).not.toContain(pos);
    });
  });

  it('should assign unique UIDs to each road', () => {
    const grid = createTestGrid(30, 30);
    
    // Create three separate roads
    for (let x = 5; x < 10; x++) {
      grid.getCell(x, 5)!.isRoad = true;
    }
    
    for (let x = 15; x < 20; x++) {
      grid.getCell(x, 10)!.isRoad = true;
    }
    
    for (let x = 25; x < 30; x++) {
      grid.getCell(x, 15)!.isRoad = true;
    }
    
    const roads = getRoads(grid);
    
    expect(roads.length).toBe(3);
    const uids = roads.map(r => r.uid);
    expect(uids).toContain('road-1');
    expect(uids).toContain('road-2');
    expect(uids).toContain('road-3');
    
    // Verify all UIDs are unique
    expect(new Set(uids).size).toBe(3);
  });

  it('should find exit cells that border the road', () => {
    const grid = createTestGrid(20, 20);
    
    // Create settlement at left
    for (let y = 4; y < 7; y++) {
      for (let x = 4; x < 7; x++) {
        const cell = grid.getCell(x, y)!;
        cell.terrain = TerrainType.BUILDING;
        cell.isSettlement = true;
      }
    }
    
    // Create settlement at right
    for (let y = 4; y < 7; y++) {
      for (let x = 14; x < 17; x++) {
        const cell = grid.getCell(x, y)!;
        cell.terrain = TerrainType.BUILDING;
        cell.isSettlement = true;
      }
    }
    
    // Create road between them
    for (let x = 7; x < 14; x++) {
      grid.getCell(x, 5)!.isRoad = true;
    }
    
    const roads = getRoads(grid);
    
    expect(roads.length).toBe(1);
    expect(roads[0].exitCells.length).toBeGreaterThanOrEqual(2);
    
    // Verify exit cells are actually neighbors of road cells
    const roadPositions = getCellPositions(roads[0].cells);
    const exitPositions = getCellPositions(roads[0].exitCells);
    
    // Each exit cell should be adjacent to at least one road cell
    for (const exit of roads[0].exitCells) {
      const neighbors = grid.getNeighbors(exit.position.x, exit.position.y);
      const neighborPositions = getCellPositions(neighbors);
      
      // At least one neighbor should be a road cell
      const hasRoadNeighbor = neighborPositions.some(pos => roadPositions.includes(pos));
      expect(hasRoadNeighbor).toBe(true);
    }
  });

  it('should handle road with no exit cells (dead-end or isolated road)', () => {
    const grid = createTestGrid(10, 10);
    
    // Create isolated road segment
    for (let x = 3; x < 7; x++) {
      grid.getCell(x, 5)!.isRoad = true;
    }
    
    const roads = getRoads(grid);
    
    expect(roads.length).toBe(1);
    expect(roads[0].cells.length).toBe(4);
    // Road may have 0 exit cells if no settlements border it
    expect(roads[0].exitCells.length).toBeGreaterThanOrEqual(0);
  });

  it('should handle L-shaped or curved roads', () => {
    const grid = createTestGrid(15, 15);
    
    // Create L-shaped road
    for (let x = 5; x < 10; x++) {
      grid.getCell(x, 5)!.isRoad = true;
    }
    for (let y = 5; y < 10; y++) {
      grid.getCell(9, y)!.isRoad = true;
    }
    
    // Create settlement at one end
    for (let y = 3; y < 6; y++) {
      for (let x = 3; x < 6; x++) {
        grid.getCell(x, y)!.terrain = TerrainType.BUILDING;
        grid.getCell(x, y)!.isSettlement = true;
      }
    }
    
    // Create settlement at other end
    for (let y = 9; y < 12; y++) {
      for (let x = 9; x < 12; x++) {
        grid.getCell(x, y)!.terrain = TerrainType.BUILDING;
        grid.getCell(x, y)!.isSettlement = true;
      }
    }
    
    const roads = getRoads(grid);
    
    expect(roads.length).toBe(1);
    // L-shaped road should be one connected cluster
    expect(roads[0].cells.length).toBe(9); // 5 horizontal + 5 vertical - 1 duplicate at corner
    expect(roads[0].exitCells.length).toBeGreaterThanOrEqual(2);
  });

  it('should only include cells where isRoad === true in road cells', () => {
    const grid = createTestGrid(10, 10);
    
    // Create road cells
    grid.getCell(5, 5)!.isRoad = true;
    grid.getCell(6, 5)!.isRoad = true;
    grid.getCell(7, 5)!.isRoad = true;
    
    // Create adjacent non-road cell
    grid.getCell(8, 5)!.terrain = TerrainType.GRASS;
    grid.getCell(8, 5)!.isRoad = false;
    
    const roads = getRoads(grid);
    
    expect(roads.length).toBe(1);
    expect(roads[0].cells.length).toBe(3);
    
    // Verify all cells are actually roads
    roads[0].cells.forEach(cell => {
      expect(cell.isRoad).toBe(true);
    });
  });

  it('should not include road cells in exitCells (only settlement cells)', () => {
    const grid = createTestGrid(15, 15);
    
    // Create settlement
    for (let y = 3; y < 6; y++) {
      for (let x = 3; x < 6; x++) {
        const cell = grid.getCell(x, y)!;
        cell.terrain = TerrainType.BUILDING;
        cell.isSettlement = true;
        cell.isRoad = false; // Explicitly not a road
      }
    }
    
    // Create road
    for (let x = 6; x < 10; x++) {
      grid.getCell(x, 4)!.isRoad = true;
    }
    
    const roads = getRoads(grid);
    
    expect(roads.length).toBe(1);
    
    // Verify exit cells are not roads
    roads[0].exitCells.forEach(exit => {
      expect(exit.isRoad).not.toBe(true); // Should be false or undefined
      expect(exit.isSettlement).toBe(true);
    });
    
    // Verify road cells are not in exitCells
    const roadPositions = getCellPositions(roads[0].cells);
    const exitPositions = getCellPositions(roads[0].exitCells);
    
    roadPositions.forEach(roadPos => {
      expect(exitPositions).not.toContain(roadPos);
    });
  });

  it('should handle roads that connect to same settlement at multiple points', () => {
    const grid = createTestGrid(15, 15);
    
    // Create large settlement
    for (let y = 2; y < 8; y++) {
      for (let x = 2; x < 8; x++) {
        const cell = grid.getCell(x, y)!;
        cell.terrain = TerrainType.BUILDING;
        cell.isSettlement = true;
      }
    }
    
    // Create road that wraps around settlement (connects at multiple points)
    for (let x = 1; x < 9; x++) {
      grid.getCell(x, 1)!.isRoad = true; // Top
      grid.getCell(x, 8)!.isRoad = true; // Bottom
    }
    for (let y = 1; y < 9; y++) {
      grid.getCell(1, y)!.isRoad = true; // Left
      grid.getCell(8, y)!.isRoad = true; // Right
    }
    
    const roads = getRoads(grid);
    
    expect(roads.length).toBe(1); // All roads should be connected
    // Should have multiple exit cells from the same settlement
    expect(roads[0].exitCells.length).toBeGreaterThan(2);
  });

  it('should handle complex road network with multiple intersections', () => {
    const grid = createTestGrid(20, 20);
    
    // Create horizontal road
    for (let x = 5; x < 15; x++) {
      grid.getCell(x, 10)!.isRoad = true;
    }
    
    // Create vertical road intersecting
    for (let y = 5; y < 15; y++) {
      grid.getCell(10, y)!.isRoad = true;
    }
    
    // Create settlements at four ends
    grid.getCell(4, 10)!.terrain = TerrainType.BUILDING;
    grid.getCell(4, 10)!.isSettlement = true; // West
    
    grid.getCell(15, 10)!.terrain = TerrainType.BUILDING;
    grid.getCell(15, 10)!.isSettlement = true; // East
    
    grid.getCell(10, 4)!.terrain = TerrainType.BUILDING;
    grid.getCell(10, 4)!.isSettlement = true; // North
    
    grid.getCell(10, 15)!.terrain = TerrainType.BUILDING;
    grid.getCell(10, 15)!.isSettlement = true; // South
    
    const roads = getRoads(grid);
    
    // Should be one connected road network
    expect(roads.length).toBe(1);
    expect(roads[0].exitCells.length).toBeGreaterThanOrEqual(4);
  });
});
