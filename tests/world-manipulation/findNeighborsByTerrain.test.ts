import { describe, it, expect } from 'vitest';
import { Grid } from '../../workspace/world-manipulation/Grid';
import { TerrainType } from '../../workspace/world-manipulation/types';
import { findNeighborsByTerrain } from '../../workspace/world-manipulation/functions/getCellNeighbors';
import { createMixedTerrainGrid, createTestGrid, getCellPositions } from './test-helpers';

describe('findNeighborsByTerrain', () => {
  it('should return empty array when cell is null', () => {
    const grid = createTestGrid(10, 10);
    expect(findNeighborsByTerrain(grid, null, TerrainType.GRASS)).toEqual([]);
  });

  it('should filter neighbors by terrain type correctly', () => {
    const grid = createMixedTerrainGrid();
    // Center cell at (5,5) has neighbors: WATER (north), FOREST (east), MOUNTAIN (south), GRASS (west)
    const center = grid.getCell(5, 5)!;
    
    const waterNeighbors = findNeighborsByTerrain(grid, center, TerrainType.WATER);
    expect(waterNeighbors.length).toBe(1);
    expect(waterNeighbors[0].position.x).toBe(5);
    expect(waterNeighbors[0].position.y).toBe(4);
    
    const forestNeighbors = findNeighborsByTerrain(grid, center, TerrainType.FOREST);
    expect(forestNeighbors.length).toBe(1);
    expect(forestNeighbors[0].position.x).toBe(6);
    expect(forestNeighbors[0].position.y).toBe(5);
    
    const mountainNeighbors = findNeighborsByTerrain(grid, center, TerrainType.MOUNTAIN);
    expect(mountainNeighbors.length).toBe(1);
    expect(mountainNeighbors[0].position.x).toBe(5);
    expect(mountainNeighbors[0].position.y).toBe(6);
    
    const grassNeighbors = findNeighborsByTerrain(grid, center, TerrainType.GRASS);
    expect(grassNeighbors.length).toBe(1);
    expect(grassNeighbors[0].position.x).toBe(4);
    expect(grassNeighbors[0].position.y).toBe(5);
  });

  it('should return empty array when no neighbors match terrain type', () => {
    const grid = createMixedTerrainGrid();
    const center = grid.getCell(5, 5)!;
    
    // No neighbors are BUILDING terrain
    const buildingNeighbors = findNeighborsByTerrain(grid, center, TerrainType.BUILDING);
    expect(buildingNeighbors.length).toBe(0);
  });

  it('should return all neighbors when all match terrain type', () => {
    const grid = createTestGrid(10, 10);
    
    // Set center cell and all its neighbors to GRASS
    const center = grid.getCell(5, 5)!;
    center.terrain = TerrainType.GRASS;
    grid.getCell(5, 4)!.terrain = TerrainType.GRASS; // north
    grid.getCell(6, 5)!.terrain = TerrainType.GRASS; // east
    grid.getCell(5, 6)!.terrain = TerrainType.GRASS; // south
    grid.getCell(4, 5)!.terrain = TerrainType.GRASS; // west
    
    const grassNeighbors = findNeighborsByTerrain(grid, center, TerrainType.GRASS);
    expect(grassNeighbors.length).toBe(4);
  });

  it('should handle multiple neighbors with same terrain type', () => {
    const grid = createTestGrid(10, 10);
    const center = grid.getCell(5, 5)!;
    
    // Set multiple neighbors to FOREST
    grid.getCell(5, 4)!.terrain = TerrainType.FOREST; // north
    grid.getCell(6, 5)!.terrain = TerrainType.FOREST; // east
    grid.getCell(4, 5)!.terrain = TerrainType.FOREST; // west
    grid.getCell(5, 6)!.terrain = TerrainType.GRASS; // south (different)
    
    const forestNeighbors = findNeighborsByTerrain(grid, center, TerrainType.FOREST);
    expect(forestNeighbors.length).toBe(3);
    const positions = getCellPositions(forestNeighbors);
    expect(positions).toEqual(['4,5', '5,4', '6,5']);
  });

  it('should work correctly with edge cells', () => {
    const grid = createTestGrid(10, 10);
    const edgeCell = grid.getCell(0, 5)!; // left edge (has 3 neighbors)
    
    // Set neighbors to different terrains
    grid.getCell(0, 4)!.terrain = TerrainType.WATER; // north
    grid.getCell(0, 6)!.terrain = TerrainType.WATER; // south
    grid.getCell(1, 5)!.terrain = TerrainType.FOREST; // east
    
    const waterNeighbors = findNeighborsByTerrain(grid, edgeCell, TerrainType.WATER);
    expect(waterNeighbors.length).toBe(2);
    
    const forestNeighbors = findNeighborsByTerrain(grid, edgeCell, TerrainType.FOREST);
    expect(forestNeighbors.length).toBe(1);
  });

  it('should work correctly with corner cells', () => {
    const grid = createTestGrid(10, 10);
    const cornerCell = grid.getCell(0, 0)!; // top-left corner (has 2 neighbors)
    
    grid.getCell(0, 1)!.terrain = TerrainType.MOUNTAIN; // south
    grid.getCell(1, 0)!.terrain = TerrainType.MOUNTAIN; // east
    
    const mountainNeighbors = findNeighborsByTerrain(grid, cornerCell, TerrainType.MOUNTAIN);
    expect(mountainNeighbors.length).toBe(2);
  });

  it('should handle all terrain types correctly', () => {
    const grid = createTestGrid(5, 5);
    const center = grid.getCell(2, 2)!;
    
    const terrains = [
      TerrainType.GRASS,
      TerrainType.WATER,
      TerrainType.MOUNTAIN,
      TerrainType.SAND,
      TerrainType.FOREST,
      TerrainType.ROAD,
      TerrainType.BUILDING,
    ];
    
    // Set each neighbor to a different terrain
    grid.getCell(2, 1)!.terrain = terrains[0]; // north
    grid.getCell(3, 2)!.terrain = terrains[1]; // east
    grid.getCell(2, 3)!.terrain = terrains[2]; // south
    grid.getCell(1, 2)!.terrain = terrains[3]; // west
    
    // Test each terrain type
    for (let i = 0; i < Math.min(4, terrains.length); i++) {
      const neighbors = findNeighborsByTerrain(grid, center, terrains[i]);
      expect(neighbors.length).toBe(1);
    }
  });
});
