import { Application, Text, TextStyle, Graphics, Container } from 'pixi.js';
import { Grid } from './Grid';
import { Cell } from './Cell';
import { TerrainGenerator, TerrainTheme, NoiseParams, DungeonParams, DEFAULT_NOISE_PARAMS, DEFAULT_DUNGEON_PARAMS } from './TerrainGenerator';
import { TerrainType } from './types';
import { Map as RotMap } from 'rot-js';
import { getSettlementClusters, getExitsCluster, getRoads, SettlementCluster, Road } from './functions';

// Color mapping for terrain types (base colors)
const TERRAIN_COLORS: Record<TerrainType, number> = {
  [TerrainType.GRASS]: 0x4a7c23,
  [TerrainType.WATER]: 0x2b65ec,
  [TerrainType.MOUNTAIN]: 0x6b6b6b,
  [TerrainType.SAND]: 0xc2b280,
  [TerrainType.FOREST]: 0x228b22,
  [TerrainType.ROAD]: 0x8b7355,
  [TerrainType.BUILDING]: 0x8b4513,
  [TerrainType.VOID]: 0x1a1a2e,
};

// Parameter definitions - combined list
interface ParamDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  category: 'noise' | 'dungeon';
}

const ALL_PARAM_DEFS: ParamDef[] = [
  // Noise parameters
  { key: 'scale', label: 'Scale', min: 0.02, max: 0.3, step: 0.01, category: 'noise' },
  { key: 'waterLevel', label: 'Water Level', min: 0, max: 0.8, step: 0.05, category: 'noise' },
  { key: 'mountainLevel', label: 'Mountain Level', min: 0.2, max: 1, step: 0.05, category: 'noise' },
  { key: 'forestDensity', label: 'Forest Density', min: 0, max: 1, step: 0.1, category: 'noise' },
  // Dungeon parameters
  { key: 'roomWidthMin', label: 'Room Width Min', min: 1, max: 40, step: 1, category: 'dungeon' },
  { key: 'roomWidthMax', label: 'Room Width Max', min: 1, max: 40, step: 1, category: 'dungeon' },
  { key: 'roomHeightMin', label: 'Room Height Min', min: 1, max: 40, step: 1, category: 'dungeon' },
  { key: 'roomHeightMax', label: 'Room Height Max', min: 1, max: 40, step: 1, category: 'dungeon' },
  { key: 'corridorLengthMin', label: 'Corridor Min', min: 1, max: 40, step: 1, category: 'dungeon' },
  { key: 'corridorLengthMax', label: 'Corridor Max', min: 1, max: 40, step: 1, category: 'dungeon' },
  { key: 'dugPercentage', label: 'Dug %', min: 0, max: 1, step: 0.01, category: 'dungeon' },
];

// Map export/import interface
interface MapExport {
  width: number;
  height: number;
  cells: Array<{
    x: number;
    y: number;
    terrain: TerrainType;
    landmark?: string;
    isSettlement?: boolean;
    isRoad?: boolean;
    transportationType?: string;
    settlementName?: string;
  }>;
}

// Color blending functions
function hexToRgb(hex: number): { r: number; g: number; b: number } {
  return {
    r: (hex >> 16) & 0xff,
    g: (hex >> 8) & 0xff,
    b: hex & 0xff,
  };
}

function rgbToHex(r: number, g: number, b: number): number {
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

function blendColors(color1: number, color2: number, ratio: number): number {
  const rgb1 = hexToRgb(color1);
  const rgb2 = hexToRgb(color2);
  
  const r = rgb1.r * (1 - ratio) + rgb2.r * ratio;
  const g = rgb1.g * (1 - ratio) + rgb2.g * ratio;
  const b = rgb1.b * (1 - ratio) + rgb2.b * ratio;
  
  return rgbToHex(r, g, b);
}

// Blend base terrain color with grey for roads
function blendWithGrey(baseColor: number, ratio: number = 0.65): number {
  const grey = 0xa0a0a0;
  return blendColors(baseColor, grey, ratio);
}

// Blend base terrain color with orange for settlements
function blendWithOrange(baseColor: number, ratio: number = 0.7): number {
  const orange = 0xff8c00;
  return blendColors(baseColor, orange, ratio);
}

// Highlight colors
const HIGHLIGHT_ROAD_COLOR = 0xffff00; // Bright yellow
const HIGHLIGHT_CLUSTER_COLOR = 0x00ffff; // Bright cyan
const HIGHLIGHT_EXIT_COLOR = 0xff00ff; // Bright magenta

// Custom renderer for testing dashboard
class TestingDashboardRenderer {
  private container: Container;
  private cellSize: number;
  private graphics: Graphics;
  private highlightedRoadUid: string | null = null;
  private highlightedClusterUid: string | null = null;
  private roads: Road[] = [];
  private settlementClusters: SettlementCluster[] = [];

  constructor(cellSize: number = 16) {
    this.container = new Container();
    this.cellSize = cellSize;
    this.graphics = new Graphics();
    this.container.addChild(this.graphics);
  }

  setRoads(roads: Road[]): void {
    this.roads = roads;
  }

  setSettlementClusters(clusters: SettlementCluster[]): void {
    this.settlementClusters = clusters;
  }

  setHighlightedRoad(uid: string | null): void {
    this.highlightedRoadUid = uid;
  }

  setHighlightedCluster(uid: string | null): void {
    this.highlightedClusterUid = uid;
  }

  render(grid: Grid): void {
    this.graphics.clear();

    // Create sets for highlighted cells
    const highlightedRoadCells = new Set<string>();
    const highlightedRoadExits = new Set<string>();
    const highlightedClusterCells = new Set<string>();
    const highlightedClusterExits = new Set<string>();

    // Populate highlighted road cells
    if (this.highlightedRoadUid) {
      const road = this.roads.find(r => r.uid === this.highlightedRoadUid);
      if (road) {
        road.cells.forEach(cell => {
          highlightedRoadCells.add(`${cell.position.x},${cell.position.y}`);
        });
        road.exitCells.forEach(cell => {
          highlightedRoadExits.add(`${cell.position.x},${cell.position.y}`);
        });
      }
    }

    // Populate highlighted cluster cells
    if (this.highlightedClusterUid) {
      const cluster = this.settlementClusters.find(c => c.uid === this.highlightedClusterUid);
      if (cluster) {
        cluster.cells.forEach(cell => {
          highlightedClusterCells.add(`${cell.position.x},${cell.position.y}`);
        });
        // Get exit cells for the cluster
        const exits = getExitsCluster(grid, cluster.uid, this.settlementClusters);
        exits.forEach(cell => {
          highlightedClusterExits.add(`${cell.position.x},${cell.position.y}`);
        });
      }
    }

    grid.forEach((cell, x, y) => {
      const key = `${x},${y}`;
      const px = x * this.cellSize;
      const py = y * this.cellSize;

      let finalColor = TERRAIN_COLORS[cell.terrain];

      // Apply highlights (highest priority)
      // Check exit cells BEFORE cluster/road cells so exits override base colors
      if (highlightedRoadCells.has(key)) {
        finalColor = HIGHLIGHT_ROAD_COLOR;
      } else if (highlightedClusterCells.has(key) && !highlightedClusterExits.has(key)) {
        finalColor = HIGHLIGHT_CLUSTER_COLOR;
      } else if (highlightedRoadExits.has(key) || highlightedClusterExits.has(key)) {
        finalColor = HIGHLIGHT_EXIT_COLOR;
      } else {
        // Normal rendering with overlays
        if (cell.isRoad === true) {
          finalColor = blendWithGrey(finalColor, 0.65);
        } else if (cell.isSettlement === true) {
          finalColor = blendWithOrange(finalColor, 0.7);
        }
      }

      // Draw cell background
      this.graphics.rect(px, py, this.cellSize, this.cellSize).fill(finalColor);

      // Add borders for non-highlighted cells
      if (!highlightedRoadCells.has(key) && !highlightedClusterCells.has(key) && !highlightedRoadExits.has(key) && !highlightedClusterExits.has(key)) {
        if (cell.isRoad === true) {
          this.graphics.rect(px, py, this.cellSize, this.cellSize).stroke({ color: 0xd0d0d0, width: 1, alpha: 0.6 });
        } else if (cell.isSettlement === true) {
          this.graphics.rect(px, py, this.cellSize, this.cellSize).stroke({ color: 0xff8c00, width: 1, alpha: 0.7 });
        }
      } else {
        // Add bright border for highlighted cells
        this.graphics.rect(px, py, this.cellSize, this.cellSize).stroke({ color: 0xffffff, width: 2, alpha: 0.9 });
      }

      // Add elevation variation for non-highlighted, non-road/settlement cells
      if (cell.elevation > 0.5 && cell.isRoad !== true && cell.isSettlement !== true && 
          !highlightedRoadCells.has(key) && !highlightedClusterCells.has(key) && 
          !highlightedRoadExits.has(key) && !highlightedClusterExits.has(key)) {
        const alpha = (cell.elevation - 0.5) * 0.2;
        this.graphics.rect(px, py, this.cellSize, this.cellSize).fill({ color: 0xffffff, alpha });
      }
    });

    // Draw grid lines
    this.drawGridLines(grid);
  }

  private drawGridLines(grid: Grid): void {
    this.graphics.setStrokeStyle({ color: 0x000000, alpha: 0.15, width: 1 });

    // Vertical lines
    for (let x = 0; x <= grid.width; x++) {
      this.graphics.moveTo(x * this.cellSize, 0);
      this.graphics.lineTo(x * this.cellSize, grid.height * this.cellSize);
    }

    // Horizontal lines
    for (let y = 0; y <= grid.height; y++) {
      this.graphics.moveTo(0, y * this.cellSize);
      this.graphics.lineTo(grid.width * this.cellSize, y * this.cellSize);
    }

    this.graphics.stroke();
  }

  getContainer(): Container {
    return this.container;
  }

  setPosition(x: number, y: number): void {
    this.container.position.set(x, y);
  }

  setScale(scale: number): void {
    this.container.scale.set(scale);
  }

  getCellSize(): number {
    return this.cellSize;
  }

  screenToCell(screenX: number, screenY: number): { x: number; y: number } | null {
    const localX = screenX - this.container.x;
    const localY = screenY - this.container.y;

    const cellX = Math.floor(localX / (this.cellSize * this.container.scale.x));
    const cellY = Math.floor(localY / (this.cellSize * this.container.scale.y));

    return { x: cellX, y: cellY };
  }

  getCellScreenPosition(x: number, y: number): { x: number; y: number } {
    const cellSize = this.cellSize * this.container.scale.x;
    return {
      x: this.container.x + x * cellSize,
      y: this.container.y + y * cellSize,
    };
  }
}

async function main() {
  const container = document.getElementById('game-container');
  if (!container) {
    throw new Error('Game container not found');
  }

  // Initialize PixiJS app
  const app = new Application();
  await app.init({
    background: '#1a1a2e',
    resizeTo: container,
    antialias: true,
  });
  container.appendChild(app.canvas);

  // Create action buttons container
  const buttonContainer = document.createElement('div');
  buttonContainer.style.position = 'absolute';
  buttonContainer.style.top = '10px';
  buttonContainer.style.right = '10px';
  buttonContainer.style.display = 'flex';
  buttonContainer.style.flexDirection = 'column';
  buttonContainer.style.gap = '10px';
  buttonContainer.style.zIndex = '1000';

  // Get Clusters button
  const getClustersButton = document.createElement('button');
  getClustersButton.textContent = 'Get Clusters';
  getClustersButton.style.padding = '8px 16px';
  getClustersButton.style.fontSize = '14px';
  getClustersButton.style.cursor = 'pointer';
  getClustersButton.style.backgroundColor = '#4a7c23';
  getClustersButton.style.color = 'white';
  getClustersButton.style.border = 'none';
  getClustersButton.style.borderRadius = '4px';
  buttonContainer.appendChild(getClustersButton);

  // Get Roads button
  const getRoadsButton = document.createElement('button');
  getRoadsButton.textContent = 'Get Roads';
  getRoadsButton.style.padding = '8px 16px';
  getRoadsButton.style.fontSize = '14px';
  getRoadsButton.style.cursor = 'pointer';
  getRoadsButton.style.backgroundColor = '#2b65ec';
  getRoadsButton.style.color = 'white';
  getRoadsButton.style.border = 'none';
  getRoadsButton.style.borderRadius = '4px';
  buttonContainer.appendChild(getRoadsButton);

  // Export button
  const exportButton = document.createElement('button');
  exportButton.textContent = 'Export Map';
  exportButton.style.padding = '8px 16px';
  exportButton.style.fontSize = '14px';
  exportButton.style.cursor = 'pointer';
  exportButton.style.backgroundColor = '#8b4513';
  exportButton.style.color = 'white';
  exportButton.style.border = 'none';
  exportButton.style.borderRadius = '4px';
  buttonContainer.appendChild(exportButton);

  // Import button
  const importButton = document.createElement('button');
  importButton.textContent = 'Import Map';
  importButton.style.padding = '8px 16px';
  importButton.style.fontSize = '14px';
  importButton.style.cursor = 'pointer';
  importButton.style.backgroundColor = '#8b7355';
  importButton.style.color = 'white';
  importButton.style.border = 'none';
  importButton.style.borderRadius = '4px';
  buttonContainer.appendChild(importButton);

  container.appendChild(buttonContainer);

  // Grid settings
  let GRID_SIZE = 80;
  let seed = Math.floor(Math.random() * 100000);
  let selectedParamIndex = 0;

  // Parameters
  let noiseParams: NoiseParams = { ...DEFAULT_NOISE_PARAMS };
  let dungeonParams: DungeonParams = {
    ...DEFAULT_DUNGEON_PARAMS,
    roomWidthMin: 2,
    roomWidthMax: 8,
    roomHeightMin: 2,
    roomHeightMax: 8,
    corridorLengthMin: 7,
    corridorLengthMax: 20,
    dugPercentage: 0.1,
  };

  // Create grid and renderer
  let grid = new Grid(GRID_SIZE, GRID_SIZE);
  const renderer = new TestingDashboardRenderer(12);
  let zoomLevel = 0.65;
  let settlementClusters: SettlementCluster[] = [];
  let roads: Road[] = [];
  let highlightedRoadUid: string | null = null;
  let highlightedClusterUid: string | null = null;

  // Create info text
  const textStyle = new TextStyle({
    fontFamily: 'monospace',
    fontSize: 13,
    fill: 0xffffff,
    align: 'left',
  });
  const infoText = new Text({ text: '', style: textStyle });
  infoText.position.set(10, 10);
  app.stage.addChild(infoText);

  // Generation function
  function generateTerrain() {
    grid = new Grid(GRID_SIZE, GRID_SIZE);

    const theme: TerrainTheme = {
      name: 'dungeon-overlay',
      seed: seed,
      terrainWeights: {},
    };
    const generator = new TerrainGenerator(theme);

    // Step 1: Generate noise-based terrain
    generator.generateNoise(grid, noiseParams);

    // Step 2: Store base terrain types before dungeon generation
    const baseTerrain = new Map<string, TerrainType>();
    grid.forEach((cell, x, y) => {
      baseTerrain.set(`${x},${y}`, cell.terrain);
    });

    // Step 3: Generate dungeon structure
    const map = new RotMap.Digger(grid.width, grid.height, {
      roomWidth: [dungeonParams.roomWidthMin, dungeonParams.roomWidthMax],
      roomHeight: [dungeonParams.roomHeightMin, dungeonParams.roomHeightMax],
      corridorLength: [dungeonParams.corridorLengthMin, dungeonParams.corridorLengthMax],
      dugPercentage: dungeonParams.dugPercentage,
    });

    // Create the dungeon structure FIRST
    map.create((x, y, value) => {
      const cell = grid.getCell(x, y);
      if (cell && value === 0) {
        cell.isRoad = true;
      }
    });

    // NOW get rooms
    const rooms = map.getRooms();

    // Track which cells are in rooms
    const isRoomCell = new Set<string>();
    rooms.forEach((room) => {
      for (let x = room.getLeft(); x <= room.getRight(); x++) {
        for (let y = room.getTop(); y <= room.getBottom(); y++) {
          isRoomCell.add(`${x},${y}`);
        }
      }
    });

    // Mark cells as settlements if they're in rooms
    grid.forEach((cell, x, y) => {
      const key = `${x},${y}`;
      if (isRoomCell.has(key) && cell.isRoad === true) {
        cell.isRoad = false;
        cell.isSettlement = true;
      }
    });

    // Step 4: Restore base terrain for all cells
    grid.forEach((cell, x, y) => {
      const key = `${x},${y}`;
      const base = baseTerrain.get(key);
      if (base !== undefined) {
        cell.setTerrain(base);
      }
    });

    // Clear highlights when regenerating
    highlightedRoadUid = null;
    highlightedClusterUid = null;
    renderer.setHighlightedRoad(null);
    renderer.setHighlightedCluster(null);

    // Update renderer with empty arrays initially
    renderer.setRoads([]);
    renderer.setSettlementClusters([]);
    settlementClusters = [];
    roads = [];

    // Re-render
    renderer.render(grid);
    updateInfoText();
  }

  // Get Clusters function
  function runGetClusters() {
    settlementClusters = getSettlementClusters(grid, (cell) => cell.isSettlement === true);
    renderer.setSettlementClusters(settlementClusters);
    renderer.render(grid);
    updateInfoText();
    console.log(`Found ${settlementClusters.length} settlement clusters`);
  }

  // Get Roads function
  function runGetRoads() {
    roads = getRoads(grid);
    renderer.setRoads(roads);
    renderer.render(grid);
    updateInfoText();
    console.log(`Found ${roads.length} roads`);
  }

  // Button handlers
  getClustersButton.addEventListener('click', () => {
    runGetClusters();
  });

  getRoadsButton.addEventListener('click', () => {
    runGetRoads();
  });

  // Export map to JSON
  async function exportMap(): Promise<void> {
    try {
      const exportData: MapExport = {
        width: grid.width,
        height: grid.height,
        cells: [],
      };

      grid.forEach((cell, x, y) => {
        const cellData: MapExport['cells'][0] = {
          x,
          y,
          terrain: cell.terrain,
        };

        if (cell.isRoad) {
          cellData.isRoad = true;
        }
        if (cell.isSettlement) {
          cellData.isSettlement = true;
        }
        if (cell.landmark) {
          cellData.landmark = cell.landmark;
        }
        if (cell.transportationType) {
          cellData.transportationType = cell.transportationType;
        }
        if (cell.settlementName) {
          cellData.settlementName = cell.settlementName;
        }

        exportData.cells.push(cellData);
      });

      const jsonString = JSON.stringify(exportData, null, 2);
      await navigator.clipboard.writeText(jsonString);
      alert('Map exported to clipboard!');
    } catch (error) {
      console.error('Export failed:', error);
      alert('Failed to export map. Check console for details.');
    }
  }

  exportButton.addEventListener('click', () => exportMap());

  // Import map from JSON
  function importMap(jsonString: string): void {
    try {
      const importData: MapExport = JSON.parse(jsonString);

      if (!importData.width || !importData.height || !Array.isArray(importData.cells)) {
        throw new Error('Invalid map format: missing width, height, or cells array');
      }

      grid = new Grid(importData.width, importData.height);
      GRID_SIZE = Math.max(importData.width, importData.height);

      for (const cellData of importData.cells) {
        const cell = grid.getCell(cellData.x, cellData.y);
        if (!cell) continue;

        if (cellData.terrain === TerrainType.ROAD) {
          cell.setTerrain(TerrainType.GRASS);
          cell.isRoad = true;
        } else {
          cell.setTerrain(cellData.terrain);
        }

        if ('isRoad' in cellData && (cellData as any).isRoad) {
          cell.isRoad = true;
        }
        if ('isSettlementRegion' in cellData && (cellData as any).isSettlementRegion) {
          cell.isSettlement = true;
        }
        if (cellData.isRoad) {
          cell.isRoad = true;
        }
        if (cellData.isSettlement) {
          cell.isSettlement = true;
        }

        if (cellData.landmark) {
          cell.landmark = cellData.landmark;
        }
        if (cellData.transportationType) {
          cell.transportationType = cellData.transportationType;
        }
        if (cellData.settlementName) {
          cell.settlementName = cellData.settlementName;
        }
      }

      // Clear highlights and data
      highlightedRoadUid = null;
      highlightedClusterUid = null;
      renderer.setHighlightedRoad(null);
      renderer.setHighlightedCluster(null);
      renderer.setRoads([]);
      renderer.setSettlementClusters([]);
      settlementClusters = [];
      roads = [];

      renderer.render(grid);
      updateInfoText();
      centerGrid();
      alert('Map imported successfully!');
    } catch (error) {
      console.error('Import failed:', error);
      alert(`Failed to import map: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  importButton.addEventListener('click', () => {
    const textarea = document.createElement('textarea');
    textarea.style.width = '600px';
    textarea.style.height = '400px';
    textarea.style.padding = '10px';
    textarea.style.fontFamily = 'monospace';
    textarea.style.fontSize = '12px';
    textarea.placeholder = 'Paste JSON map data here...';

    const dialog = document.createElement('div');
    dialog.style.position = 'fixed';
    dialog.style.top = '50%';
    dialog.style.left = '50%';
    dialog.style.transform = 'translate(-50%, -50%)';
    dialog.style.backgroundColor = '#2a2a3e';
    dialog.style.padding = '20px';
    dialog.style.borderRadius = '8px';
    dialog.style.border = '2px solid #4a7c23';
    dialog.style.zIndex = '2000';
    dialog.style.boxShadow = '0 4px 20px rgba(0,0,0,0.5)';

    const title = document.createElement('div');
    title.textContent = 'Import Map (Paste JSON)';
    title.style.color = 'white';
    title.style.fontSize = '18px';
    title.style.marginBottom = '10px';
    title.style.fontWeight = 'bold';
    dialog.appendChild(title);

    dialog.appendChild(textarea);

    const buttonRow = document.createElement('div');
    buttonRow.style.display = 'flex';
    buttonRow.style.gap = '10px';
    buttonRow.style.marginTop = '10px';
    buttonRow.style.justifyContent = 'flex-end';

    const confirmButton = document.createElement('button');
    confirmButton.textContent = 'Import';
    confirmButton.style.padding = '8px 16px';
    confirmButton.style.cursor = 'pointer';
    confirmButton.style.backgroundColor = '#4a7c23';
    confirmButton.style.color = 'white';
    confirmButton.style.border = 'none';
    confirmButton.style.borderRadius = '4px';
    confirmButton.addEventListener('click', () => {
      const jsonText = textarea.value.trim();
      if (jsonText) {
        importMap(jsonText);
        document.body.removeChild(dialog);
      } else {
        alert('Please paste JSON data first');
      }
    });

    const cancelButton = document.createElement('button');
    cancelButton.textContent = 'Cancel';
    cancelButton.style.padding = '8px 16px';
    cancelButton.style.cursor = 'pointer';
    cancelButton.style.backgroundColor = '#666';
    cancelButton.style.color = 'white';
    cancelButton.style.border = 'none';
    cancelButton.style.borderRadius = '4px';
    cancelButton.addEventListener('click', () => {
      document.body.removeChild(dialog);
    });

    buttonRow.appendChild(cancelButton);
    buttonRow.appendChild(confirmButton);
    dialog.appendChild(buttonRow);

    document.body.appendChild(dialog);
    textarea.focus();
  });

  function formatValue(val: number): string {
    if (Number.isInteger(val)) return val.toString();
    return val.toFixed(2);
  }

  function updateInfoText() {
    const lines = [
      `Testing Dashboard | Seed: ${seed} | Grid: ${GRID_SIZE}x${GRID_SIZE} | Zoom: ${(zoomLevel * 100).toFixed(0)}%`,
      `Clusters: ${settlementClusters.length} | Roads: ${roads.length}`,
      '',
      '[R] New seed [Space] Regenerate',
      '[+/-] Grid size [G/H] Grid size (fine)',
      '[PageUp/PageDown] Zoom [Z/X] Zoom (fine)',
      '[Up/Down] Select parameter [Left/Right] Adjust',
      '',
      'Parameters (combined list):',
    ];

    ALL_PARAM_DEFS.forEach((def, idx) => {
      const params = def.category === 'noise' ? noiseParams : dungeonParams;
      const value = params[def.key as keyof typeof params] as number;
      const marker = idx === selectedParamIndex ? '>' : ' ';
      const highlight = idx === selectedParamIndex ? '<<<' : '';
      const categoryLabel = def.category === 'noise' ? '[NOISE]' : '[DUNGEON]';
      lines.push(`${marker} ${categoryLabel} ${def.label}: ${formatValue(value)} ${highlight}`);
    });

    infoText.text = lines.join('\n');
  }

  // Center the grid
  function centerGrid() {
    const cellSize = renderer.getCellSize();
    const gridWidth = GRID_SIZE * cellSize * zoomLevel;
    const gridHeight = GRID_SIZE * cellSize * zoomLevel;

    const x = (app.screen.width - gridWidth) / 2;
    const infoTextHeight = 250;
    const y = Math.min(
      (app.screen.height - gridHeight) / 2 + infoTextHeight,
      app.screen.height - gridHeight - 10
    );

    renderer.setPosition(x, y);
    renderer.setScale(zoomLevel);
  }

  // Keyboard controls
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'r') {
      seed = Math.floor(Math.random() * 100000);
      generateTerrain();
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      GRID_SIZE = Math.min(200, GRID_SIZE + 5);
      generateTerrain();
      centerGrid();
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      GRID_SIZE = Math.max(10, GRID_SIZE - 5);
      generateTerrain();
      centerGrid();
    } else if (e.key.toLowerCase() === 'g') {
      e.preventDefault();
      GRID_SIZE = Math.min(200, GRID_SIZE + 1);
      generateTerrain();
      centerGrid();
    } else if (e.key.toLowerCase() === 'h') {
      e.preventDefault();
      GRID_SIZE = Math.max(10, GRID_SIZE - 1);
      generateTerrain();
      centerGrid();
    } else if (e.key === ' ') {
      e.preventDefault();
      generateTerrain();
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      zoomLevel = Math.min(5.0, zoomLevel + 0.1);
      centerGrid();
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      zoomLevel = Math.max(0.1, zoomLevel - 0.1);
      centerGrid();
    } else if (e.key.toLowerCase() === 'z') {
      e.preventDefault();
      zoomLevel = Math.min(5.0, zoomLevel + 0.05);
      centerGrid();
    } else if (e.key.toLowerCase() === 'x') {
      e.preventDefault();
      zoomLevel = Math.max(0.1, zoomLevel - 0.05);
      centerGrid();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (ALL_PARAM_DEFS.length > 0) {
        selectedParamIndex = (selectedParamIndex - 1 + ALL_PARAM_DEFS.length) % ALL_PARAM_DEFS.length;
        updateInfoText();
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (ALL_PARAM_DEFS.length > 0) {
        selectedParamIndex = (selectedParamIndex + 1) % ALL_PARAM_DEFS.length;
        updateInfoText();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (ALL_PARAM_DEFS.length > 0) {
        const def = ALL_PARAM_DEFS[selectedParamIndex];
        const params = def.category === 'noise' ? noiseParams : dungeonParams;
        const delta = e.key === 'ArrowRight' ? def.step : -def.step;
        let newValue = (params[def.key as keyof typeof params] as number) + delta;
        newValue = Math.max(def.min, Math.min(def.max, newValue));
        newValue = Math.round(newValue * 1000) / 1000;
        (params as any)[def.key] = newValue;
        generateTerrain();
      }
    }
  });

  // Helper function to find which cluster contains a given cell
  function findClusterForCell(x: number, y: number): SettlementCluster | undefined {
    return settlementClusters.find(cluster =>
      cluster.cells.some(cell => cell.position.x === x && cell.position.y === y)
    );
  }

  // Helper function to find which road contains a given cell
  function findRoadForCell(x: number, y: number): Road | undefined {
    return roads.find(road =>
      road.cells.some(cell => cell.position.x === x && cell.position.y === y)
    );
  }

  // Add click handler to canvas
  app.canvas.addEventListener('click', (e: MouseEvent) => {
    e.stopPropagation();

    const rect = app.canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;

    const cellPos = renderer.screenToCell(screenX, screenY);

    if (cellPos) {
      const { x, y } = cellPos;

      if (x >= 0 && x < grid.width && y >= 0 && y < grid.height) {
        const cell = grid.getCell(x, y);
        if (cell) {
          // Check if clicking on a road
          const road = findRoadForCell(x, y);
          if (road) {
            // Toggle highlight if same road clicked
            if (highlightedRoadUid === road.uid) {
              highlightedRoadUid = null;
              highlightedClusterUid = null;
              renderer.setHighlightedRoad(null);
              renderer.setHighlightedCluster(null);
            } else {
              highlightedRoadUid = road.uid;
              highlightedClusterUid = null;
              renderer.setHighlightedRoad(road.uid);
              renderer.setHighlightedCluster(null);
            }
            renderer.render(grid);
            return;
          }

          // Check if clicking on a cluster
          const cluster = findClusterForCell(x, y);
          if (cluster) {
            // Toggle highlight if same cluster clicked
            if (highlightedClusterUid === cluster.uid) {
              highlightedRoadUid = null;
              highlightedClusterUid = null;
              renderer.setHighlightedRoad(null);
              renderer.setHighlightedCluster(null);
            } else {
              highlightedRoadUid = null;
              highlightedClusterUid = cluster.uid;
              
              // Find exits for this cluster using getExitsCluster function
              const exits = getExitsCluster(grid, cluster.uid, settlementClusters);
              console.log(`Cluster ${cluster.uid} clicked:`);
              console.log(`  Cluster cells: ${cluster.cells.length}`);
              console.log(`  Exit cells found: ${exits.length}`);
              if (exits.length > 0) {
                const exitPositions = exits.map(exit => `(${exit.position.x},${exit.position.y})`).join(', ');
                console.log(`  Exits at: ${exitPositions}`);
              }
              
              renderer.setHighlightedCluster(cluster.uid);
              renderer.setHighlightedRoad(null);
            }
            renderer.render(grid);
            return;
          }

          // If clicking on empty space, clear highlights
          highlightedRoadUid = null;
          highlightedClusterUid = null;
          renderer.setHighlightedRoad(null);
          renderer.setHighlightedCluster(null);
          renderer.render(grid);
        }
      }
    }
  });

  // Initial render
  app.stage.addChild(renderer.getContainer());
  generateTerrain();
  centerGrid();

  // Handle resize
  window.addEventListener('resize', centerGrid);
}

// Start the dashboard
main().catch((error) => {
  console.error('Failed to initialize dashboard:', error);
});
