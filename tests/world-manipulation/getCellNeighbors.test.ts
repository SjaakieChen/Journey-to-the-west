import { describe, it, expect } from 'vitest';
import { Grid } from '../../workspace/world-manipulation/Grid';
import { getCellNeighbors } from '../../workspace/world-manipulation/functions/getCellNeighbors';
import { createTestGrid, getCellPositions } from './test-helpers';

describe('getCellNeighbors', () => {
  it('should return empty array when cell is null', () => {
    const grid = createTestGrid(10, 10);
    expect(getCellNeighbors(grid, null)).toEqual([]);
  });

  it('should return 4 neighbors for interior cell', () => {
    const grid = createTestGrid(10, 10);
    const cell = grid.getCell(5, 5)!;
    const neighbors = getCellNeighbors(grid, cell);
    
    expect(neighbors.length).toBe(4);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['4,5', '5,4', '5,6', '6,5']); // left, up, down, right
  });

  it('should return 2 neighbors for corner cell (top-left)', () => {
    const grid = createTestGrid(10, 10);
    const cell = grid.getCell(0, 0)!;
    const neighbors = getCellNeighbors(grid, cell);
    
    expect(neighbors.length).toBe(2);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['0,1', '1,0']); // down, right
  });

  it('should return 2 neighbors for corner cell (bottom-right)', () => {
    const grid = createTestGrid(10, 10);
    const cell = grid.getCell(9, 9)!;
    const neighbors = getCellNeighbors(grid, cell);
    
    expect(neighbors.length).toBe(2);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['8,9', '9,8']); // left, up
  });

  it('should return 3 neighbors for edge cell (top edge)', () => {
    const grid = createTestGrid(10, 10);
    const cell = grid.getCell(5, 0)!;
    const neighbors = getCellNeighbors(grid, cell);
    
    expect(neighbors.length).toBe(3);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['4,0', '5,1', '6,0']); // left, down, right
  });

  it('should return 3 neighbors for edge cell (right edge)', () => {
    const grid = createTestGrid(10, 10);
    const cell = grid.getCell(9, 5)!;
    const neighbors = getCellNeighbors(grid, cell);
    
    expect(neighbors.length).toBe(3);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['8,5', '9,4', '9,6']); // left, up, down
  });

  it('should return 3 neighbors for edge cell (bottom edge)', () => {
    const grid = createTestGrid(10, 10);
    const cell = grid.getCell(5, 9)!;
    const neighbors = getCellNeighbors(grid, cell);
    
    expect(neighbors.length).toBe(3);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['4,9', '5,8', '6,9']); // left, up, right
  });

  it('should return 3 neighbors for edge cell (left edge)', () => {
    const grid = createTestGrid(10, 10);
    const cell = grid.getCell(0, 5)!;
    const neighbors = getCellNeighbors(grid, cell);
    
    expect(neighbors.length).toBe(3);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['0,4', '0,6', '1,5']); // up, down, right
  });

  it('should return correct neighbor positions in 4-directional pattern', () => {
    const grid = createTestGrid(5, 5);
    const cell = grid.getCell(2, 2)!;
    const neighbors = getCellNeighbors(grid, cell);
    
    // Verify we get north, south, east, west neighbors only (no diagonals)
    const positions = getCellPositions(neighbors);
    expect(positions.length).toBe(4);
    expect(positions).toContain('2,1'); // north
    expect(positions).toContain('2,3'); // south
    expect(positions).toContain('3,2'); // east
    expect(positions).toContain('1,2'); // west
    expect(positions).not.toContain('1,1'); // diagonal (should not be included)
    expect(positions).not.toContain('3,3'); // diagonal (should not be included)
  });
});
