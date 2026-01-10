import { describe, it, expect } from 'vitest';
import { Grid } from '../../workspace/world-manipulation/Grid';
import { findNeighborsAt } from '../../workspace/world-manipulation/functions/getCellNeighbors';
import { createTestGrid, getCellPositions } from './test-helpers';

describe('findNeighborsAt', () => {
  it('should return 4 neighbors for valid interior coordinates', () => {
    const grid = createTestGrid(10, 10);
    const neighbors = findNeighborsAt(grid, 5, 5);
    
    expect(neighbors.length).toBe(4);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['4,5', '5,4', '5,6', '6,5']);
  });

  it('should return 2 neighbors for corner coordinates (0,0)', () => {
    const grid = createTestGrid(10, 10);
    const neighbors = findNeighborsAt(grid, 0, 0);
    
    expect(neighbors.length).toBe(2);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['0,1', '1,0']);
  });

  it('should return 2 neighbors for corner coordinates (max, max)', () => {
    const grid = createTestGrid(10, 10);
    const neighbors = findNeighborsAt(grid, 9, 9);
    
    expect(neighbors.length).toBe(2);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['8,9', '9,8']);
  });

  it('should return 3 neighbors for edge coordinates (top edge)', () => {
    const grid = createTestGrid(10, 10);
    const neighbors = findNeighborsAt(grid, 5, 0);
    
    expect(neighbors.length).toBe(3);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['4,0', '5,1', '6,0']);
  });

  it('should return 3 neighbors for edge coordinates (right edge)', () => {
    const grid = createTestGrid(10, 10);
    const neighbors = findNeighborsAt(grid, 9, 5);
    
    expect(neighbors.length).toBe(3);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['8,5', '9,4', '9,6']);
  });

  it('should return 3 neighbors for edge coordinates (bottom edge)', () => {
    const grid = createTestGrid(10, 10);
    const neighbors = findNeighborsAt(grid, 5, 9);
    
    expect(neighbors.length).toBe(3);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['4,9', '5,8', '6,9']);
  });

  it('should return 3 neighbors for edge coordinates (left edge)', () => {
    const grid = createTestGrid(10, 10);
    const neighbors = findNeighborsAt(grid, 0, 5);
    
    expect(neighbors.length).toBe(3);
    const positions = getCellPositions(neighbors);
    expect(positions).toEqual(['0,4', '0,6', '1,5']);
  });

  it('should handle out-of-bounds coordinates gracefully (via grid.getNeighbors)', () => {
    const grid = createTestGrid(10, 10);
    // Grid.getNeighbors should handle out of bounds by returning empty array
    // But findNeighborsAt directly calls grid.getNeighbors which checks bounds
    const neighbors = findNeighborsAt(grid, 100, 100);
    expect(neighbors.length).toBe(0);
  });

  it('should return neighbors in 4-directional pattern only', () => {
    const grid = createTestGrid(5, 5);
    const neighbors = findNeighborsAt(grid, 2, 2);
    
    const positions = getCellPositions(neighbors);
    expect(positions.length).toBe(4);
    // Should only contain orthogonal neighbors, not diagonals
    expect(positions).toContain('2,1'); // north
    expect(positions).toContain('2,3'); // south
    expect(positions).toContain('3,2'); // east
    expect(positions).toContain('1,2'); // west
  });

  it('should work with single-cell grid (corner case)', () => {
    const grid = createTestGrid(1, 1);
    const neighbors = findNeighborsAt(grid, 0, 0);
    
    expect(neighbors.length).toBe(0); // No neighbors for single cell
  });
});
