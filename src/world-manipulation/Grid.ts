import { Cell } from './Cell';
import { Position, TerrainType, CellData } from './types';

export class Grid {
  public readonly width: number;
  public readonly height: number;
  private cells: Cell[][];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.cells = [];

    // Initialize grid with empty cells
    for (let y = 0; y < height; y++) {
      this.cells[y] = [];
      for (let x = 0; x < width; x++) {
        this.cells[y][x] = new Cell(x, y);
      }
    }
  }

  // Get cell at position
  getCell(x: number, y: number): Cell | null {
    if (!this.isInBounds(x, y)) return null;
    return this.cells[y][x];
  }

  // Get cell at position object
  getCellAt(pos: Position): Cell | null {
    return this.getCell(pos.x, pos.y);
  }

  // Check if position is within grid bounds
  isInBounds(x: number, y: number): boolean {
    return x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  // Check if position is walkable
  isWalkable(x: number, y: number): boolean {
    const cell = this.getCell(x, y);
    return cell?.walkable ?? false;
  }

  // Set terrain at position
  setTerrain(x: number, y: number, terrain: TerrainType): void {
    const cell = this.getCell(x, y);
    if (cell) {
      cell.setTerrain(terrain);
    }
  }

  // Get all cells as flat array
  getAllCells(): Cell[] {
    return this.cells.flat();
  }

  // Get neighboring cells (4-directional)
  getNeighbors(x: number, y: number): Cell[] {
    const neighbors: Cell[] = [];
    const directions = [
      { dx: 0, dy: -1 }, // North
      { dx: 0, dy: 1 },  // South
      { dx: 1, dy: 0 },  // East
      { dx: -1, dy: 0 }, // West
    ];

    for (const { dx, dy } of directions) {
      const cell = this.getCell(x + dx, y + dy);
      if (cell) neighbors.push(cell);
    }

    return neighbors;
  }

  // Extract a subsection of the grid (for combat board)
  extractSubgrid(startX: number, startY: number, width: number, height: number): Grid {
    const subgrid = new Grid(width, height);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const sourceCell = this.getCell(startX + x, startY + y);
        if (sourceCell) {
          const targetCell = subgrid.getCell(x, y);
          if (targetCell) {
            targetCell.setTerrain(sourceCell.terrain);
            targetCell.elevation = sourceCell.elevation;
            targetCell.landmark = sourceCell.landmark;
          }
        }
      }
    }

    return subgrid;
  }

  // Iterate over all cells
  forEach(callback: (cell: Cell, x: number, y: number) => void): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        callback(this.cells[y][x], x, y);
      }
    }
  }

  // Convert to serializable data
  toData(): CellData[][] {
    return this.cells.map(row => row.map(cell => cell.toData()));
  }
}
