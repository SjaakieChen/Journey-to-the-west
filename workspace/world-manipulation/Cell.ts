import { TerrainType, CellData, Position } from './types';

export class Cell {
  public readonly position: Position;
  public terrain: TerrainType;
  public walkable: boolean;
  public elevation: number;
  public landmark?: string;
  public transportationType?: string;
  public settlementName?: string;
  public isSettlement?: boolean;
  public isRoad?: boolean;

  constructor(x: number, y: number, data?: Partial<CellData>) {
    this.position = { x, y };
    this.terrain = data?.terrain ?? TerrainType.GRASS;
    this.walkable = data?.walkable ?? true;
    this.elevation = data?.elevation ?? 0;
    this.landmark = data?.landmark;
    this.transportationType = data?.transportationType;
    this.settlementName = data?.settlementName;
    this.isSettlement = data?.isSettlement;
    this.isRoad = data?.isRoad;
  }

  setTerrain(terrain: TerrainType): void {
    this.terrain = terrain;
    // Update walkability based on terrain
    this.walkable = ![
      TerrainType.WATER,
      TerrainType.MOUNTAIN,
      TerrainType.VOID,
    ].includes(terrain);
  }

  toData(): CellData {
    return {
      terrain: this.terrain,
      walkable: this.walkable,
      elevation: this.elevation,
      landmark: this.landmark,
      transportationType: this.transportationType,
      settlementName: this.settlementName,
      isSettlement: this.isSettlement,
      isRoad: this.isRoad,
    };
  }
}
