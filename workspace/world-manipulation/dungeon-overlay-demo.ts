import { Application, Text, TextStyle, Graphics, Container } from 'pixi.js';
import { Grid } from './Grid';
import { Cell } from './Cell';
import { TerrainGenerator, TerrainTheme, NoiseParams, DungeonParams, DEFAULT_NOISE_PARAMS, DEFAULT_DUNGEON_PARAMS } from './TerrainGenerator';
import { TerrainType } from './types';
import { Map as RotMap } from 'rot-js';
import { determineSettlementClusters, findExits, SettlementCluster } from './functions';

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

// Parameter definitions
interface ParamDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
}

const NOISE_PARAM_DEFS: ParamDef[] = [
  { key: 'scale', label: 'Scale', min: 0.02, max: 0.3, step: 0.01 },
  { key: 'waterLevel', label: 'Water Level', min: 0, max: 0.8, step: 0.05 },
  { key: 'mountainLevel', label: 'Mountain Level', min: 0.2, max: 1, step: 0.05 },
  { key: 'forestDensity', label: 'Forest Density', min: 0, max: 1, step: 0.1 },
];

const DUNGEON_PARAM_DEFS: ParamDef[] = [
  { key: 'roomWidthMin', label: 'Room Width Min', min: 1, max: 40, step: 1 },
  { key: 'roomWidthMax', label: 'Room Width Max', min: 1, max: 40, step: 1 },
  { key: 'roomHeightMin', label: 'Room Height Min', min: 1, max: 40, step: 1 },
  { key: 'roomHeightMax', label: 'Room Height Max', min: 1, max: 40, step: 1 },
  { key: 'corridorLengthMin', label: 'Corridor Min', min: 1, max: 40, step: 1 },
  { key: 'corridorLengthMax', label: 'Corridor Max', min: 1, max: 40, step: 1 },
  { key: 'dugPercentage', label: 'Dug %', min: 0, max: 1, step: 0.01 },
];

type ParamMode = 'noise' | 'dungeon';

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

// Blend base terrain color with grey for roads (more obvious)
function blendWithGrey(baseColor: number, ratio: number = 0.65): number {
  // Use a lighter grey for better visibility
  const grey = 0xa0a0a0;
  return blendColors(baseColor, grey, ratio);
}

// Blend base terrain color with orange for settlements
function blendWithOrange(baseColor: number, ratio: number = 0.7): number {
  // Use orange color for settlement overlay
  const orange = 0xff8c00; // Dark orange
  return blendColors(baseColor, orange, ratio);
}

// Custom renderer for dungeon overlay
class DungeonOverlayRenderer {
  private container: Container;
  private cellSize: number;
  private graphics: Graphics;

  constructor(cellSize: number = 16) {
    this.container = new Container();
    this.cellSize = cellSize;
    this.graphics = new Graphics();
    this.container.addChild(this.graphics);
  }

  render(grid: Grid): void {
    this.graphics.clear();

    grid.forEach((cell, x, y) => {
      const baseColor = TERRAIN_COLORS[cell.terrain];
      let finalColor = baseColor;

      // Apply color blending based on road/settlement properties (overlay on base terrain)
      if (cell.isRoad === true) {
        finalColor = blendWithGrey(baseColor, 0.65);
      } else if (cell.isSettlement === true) {
        finalColor = blendWithOrange(baseColor, 0.7);
      }

      const px = x * this.cellSize;
      const py = y * this.cellSize;

      // Draw cell background
      this.graphics.rect(px, py, this.cellSize, this.cellSize).fill(finalColor);

      // Add subtle border for roads and settlement regions to make them stand out
      if (cell.isRoad === true) {
        // Light grey border for roads
        this.graphics.rect(px, py, this.cellSize, this.cellSize).stroke({ color: 0xd0d0d0, width: 1, alpha: 0.6 });
      } else if (cell.isSettlement === true) {
        // Orange border for settlement regions
        this.graphics.rect(px, py, this.cellSize, this.cellSize).stroke({ color: 0xff8c00, width: 1, alpha: 0.7 });
      }

      // Add slight variation based on elevation (only for non-road/settlement cells to avoid interference)
      if (cell.elevation > 0.5 && cell.isRoad !== true && cell.isSettlement !== true) {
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

  // Get cell position from screen coordinates
  screenToCell(screenX: number, screenY: number): { x: number; y: number } | null {
    const localX = screenX - this.container.x;
    const localY = screenY - this.container.y;

    const cellX = Math.floor(localX / (this.cellSize * this.container.scale.x));
    const cellY = Math.floor(localY / (this.cellSize * this.container.scale.y));

    return { x: cellX, y: cellY };
  }

  // Get cell screen position (for tooltip positioning)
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

  // Create export/import UI buttons
  const buttonContainer = document.createElement('div');
  buttonContainer.style.position = 'absolute';
  buttonContainer.style.top = '10px';
  buttonContainer.style.right = '10px';
  buttonContainer.style.display = 'flex';
  buttonContainer.style.gap = '10px';
  buttonContainer.style.zIndex = '1000';

  const exportButton = document.createElement('button');
  exportButton.textContent = 'Export Map';
  exportButton.style.padding = '8px 16px';
  exportButton.style.fontSize = '14px';
  exportButton.style.cursor = 'pointer';
  exportButton.style.backgroundColor = '#4a7c23';
  exportButton.style.color = 'white';
  exportButton.style.border = 'none';
  exportButton.style.borderRadius = '4px';
  exportButton.addEventListener('click', () => exportMap());
  buttonContainer.appendChild(exportButton);

  const importButton = document.createElement('button');
  importButton.textContent = 'Import Map';
  importButton.style.padding = '8px 16px';
  importButton.style.fontSize = '14px';
  importButton.style.cursor = 'pointer';
  importButton.style.backgroundColor = '#2b65ec';
  importButton.style.color = 'white';
  importButton.style.border = 'none';
  importButton.style.borderRadius = '4px';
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
  buttonContainer.appendChild(importButton);

  container.appendChild(buttonContainer);

  // Grid settings
  let GRID_SIZE = 80;
  let seed = Math.floor(Math.random() * 100000);
  let selectedParamIndex = 0;
  let paramMode: ParamMode = 'noise';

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
  const renderer = new DungeonOverlayRenderer(12);
  let zoomLevel = 0.65;
  let settlementClusters: SettlementCluster[] = [];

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

    // Create the dungeon structure FIRST (must happen before getRooms)
    // Mark all value=0 cells as roads initially (we'll mark settlements later)
    map.create((x, y, value) => {
      const cell = grid.getCell(x, y);
      if (cell && value === 0) {
        // Mark as road initially (we'll update rooms to settlements after getRooms)
        cell.isRoad = true;
      }
    });

    // NOW get rooms (after create() has been called)
    const rooms = map.getRooms();

    // Track which cells are in rooms (for settlement marking)
    const isRoomCell = new Set<string>();
    rooms.forEach((room) => {
      for (let x = room.getLeft(); x <= room.getRight(); x++) {
        for (let y = room.getTop(); y <= room.getBottom(); y++) {
          isRoomCell.add(`${x},${y}`);
        }
      }
    });

    // Now mark cells as settlements if they're in rooms (change from road to settlement)
    grid.forEach((cell, x, y) => {
      const key = `${x},${y}`;
      if (isRoomCell.has(key) && cell.isRoad === true) {
        // This cell is in a room and was marked as road, change it to settlement
        cell.isRoad = false;
        cell.isSettlement = true;
      }
    });

    // Step 4: Restore base terrain for all cells (roads and settlements keep their base terrain)
    grid.forEach((cell, x, y) => {
      const key = `${x},${y}`;
      const base = baseTerrain.get(key);
      if (base !== undefined) {
        cell.setTerrain(base);
      }
    });

    // Re-render
    renderer.render(grid);
    
    // Detect settlement clusters after terrain generation
    settlementClusters = determineSettlementClusters(grid, (cell) => cell.isSettlement === true);
    
    updateInfoText();
  }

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

  // Import map from JSON
  function importMap(jsonString: string): void {
    try {
      const importData: MapExport = JSON.parse(jsonString);

      // Validate structure
      if (!importData.width || !importData.height || !Array.isArray(importData.cells)) {
        throw new Error('Invalid map format: missing width, height, or cells array');
      }

      // Create new grid with imported dimensions
      grid = new Grid(importData.width, importData.height);
      GRID_SIZE = Math.max(importData.width, importData.height); // Keep GRID_SIZE in sync for future generations

      // Restore cells
      for (const cellData of importData.cells) {
        const cell = grid.getCell(cellData.x, cellData.y);
        if (!cell) continue;

        // Restore basic cell data
        // Handle legacy format: if terrain is ROAD, it's a road (convert to isRoad property)
        if (cellData.terrain === TerrainType.ROAD) {
          // Legacy format: terrain was set to ROAD, convert to isRoad property
          // We'll restore a base terrain (default to GRASS) and set isRoad
          cell.setTerrain(TerrainType.GRASS);
          cell.isRoad = true;
        } else {
          cell.setTerrain(cellData.terrain);
        }
        
        // Handle legacy format: if isRoad or isSettlementRegion exist in old format, convert them
        if ('isRoad' in cellData && (cellData as any).isRoad) {
          cell.isRoad = true;
        }
        if ('isSettlementRegion' in cellData && (cellData as any).isSettlementRegion) {
          cell.isSettlement = true;
        }
        // Handle new format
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

      // Re-render
      renderer.render(grid);
      
      // Detect settlement clusters after map import
      settlementClusters = determineSettlementClusters(grid, (cell) => cell.isSettlement === true);
      
      updateInfoText();
      centerGrid();
      alert('Map imported successfully!');
    } catch (error) {
      console.error('Import failed:', error);
      alert(`Failed to import map: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  function formatValue(val: number): string {
    if (Number.isInteger(val)) return val.toString();
    return val.toFixed(2);
  }

  function updateInfoText() {
    const currentParamDefs = paramMode === 'noise' ? NOISE_PARAM_DEFS : DUNGEON_PARAM_DEFS;
    const currentParams = paramMode === 'noise' ? noiseParams : dungeonParams;

    const lines = [
      `Dungeon Overlay Demo | Seed: ${seed} | Grid: ${GRID_SIZE}x${GRID_SIZE} | Zoom: ${(zoomLevel * 100).toFixed(0)}%`,
      `Parameter Mode: ${paramMode.toUpperCase()} (Press [TAB] to switch)`,
      '',
      '[R] New seed [Space] Regenerate',
      '[+/-] Grid size [G/H] Grid size (fine)',
      '[PageUp/PageDown] Zoom [Z/X] Zoom (fine)',
      '[TAB] Switch parameter mode (Noise/Dungeon)',
      '[Export/Import] Use buttons in top-right corner',
      '',
      `${paramMode === 'noise' ? 'NOISE' : 'DUNGEON'} Parameters (Up/Down to select, Left/Right to adjust):`,
    ];

    currentParamDefs.forEach((def, idx) => {
      const value = currentParams[def.key as keyof typeof currentParams] as number;
      const marker = idx === selectedParamIndex ? '>' : ' ';
      const highlight = idx === selectedParamIndex ? '<<<' : '';
      lines.push(`${marker} ${def.label}: ${formatValue(value)} ${highlight}`);
    });

    // Show other mode parameters (read-only)
    const otherMode = paramMode === 'noise' ? 'dungeon' : 'noise';
    const otherParamDefs = otherMode === 'noise' ? NOISE_PARAM_DEFS : DUNGEON_PARAM_DEFS;
    const otherParams = otherMode === 'noise' ? noiseParams : dungeonParams;
    
    lines.push('');
    lines.push(`${otherMode.toUpperCase()} Parameters (switch mode to adjust):`);
    otherParamDefs.forEach((def) => {
      const value = otherParams[def.key as keyof typeof otherParams] as number;
      lines.push(`  ${def.label}: ${formatValue(value)}`);
    });

    infoText.text = lines.join('\n');
  }

  // Center the grid
  function centerGrid() {
    const cellSize = renderer.getCellSize();
    const gridWidth = GRID_SIZE * cellSize * zoomLevel;
    const gridHeight = GRID_SIZE * cellSize * zoomLevel;
    
    // Position horizontally centered
    const x = (app.screen.width - gridWidth) / 2;
    
    // Position vertically with smaller offset, ensuring it doesn't go below viewport
    const infoTextHeight = 100; // Reduced offset to move map up
    const y = Math.min(
      (app.screen.height - gridHeight) / 2 + infoTextHeight,
      app.screen.height - gridHeight - 10 // Keep 10px margin from bottom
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
    } else if (e.key === 'Tab') {
      e.preventDefault();
      paramMode = paramMode === 'noise' ? 'dungeon' : 'noise';
      selectedParamIndex = 0;
      updateInfoText();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const currentParamDefs = paramMode === 'noise' ? NOISE_PARAM_DEFS : DUNGEON_PARAM_DEFS;
      if (currentParamDefs.length > 0) {
        selectedParamIndex = (selectedParamIndex - 1 + currentParamDefs.length) % currentParamDefs.length;
        updateInfoText();
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const currentParamDefs = paramMode === 'noise' ? NOISE_PARAM_DEFS : DUNGEON_PARAM_DEFS;
      if (currentParamDefs.length > 0) {
        selectedParamIndex = (selectedParamIndex + 1) % currentParamDefs.length;
        updateInfoText();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const currentParamDefs = paramMode === 'noise' ? NOISE_PARAM_DEFS : DUNGEON_PARAM_DEFS;
      const currentParams = paramMode === 'noise' ? noiseParams : dungeonParams;
      if (currentParamDefs.length > 0) {
        const def = currentParamDefs[selectedParamIndex];
        const delta = e.key === 'ArrowRight' ? def.step : -def.step;
        let newValue = (currentParams[def.key as keyof typeof currentParams] as number) + delta;
        newValue = Math.max(def.min, Math.min(def.max, newValue));
        // Round to avoid floating point issues
        newValue = Math.round(newValue * 1000) / 1000;
        (currentParams as any)[def.key] = newValue;
        generateTerrain();
      }
    }
  });

  // Create tooltip element
  let currentTooltip: HTMLElement | null = null;
  let lastClickedCell: { x: number; y: number } | null = null;

  // Helper function to find which cluster contains a given cell
  function findClusterForCell(x: number, y: number): SettlementCluster | undefined {
    for (const cluster of settlementClusters) {
      if (cluster.cells.some(cell => cell.position.x === x && cell.position.y === y)) {
        return cluster;
      }
    }
    return undefined;
  }

  function hideTooltip() {
    if (currentTooltip) {
      document.body.removeChild(currentTooltip);
      currentTooltip = null;
      lastClickedCell = null;
    }
  }

  function showTooltip(x: number, y: number, cell: any, cluster?: SettlementCluster, exits?: Cell[]) {
    // Hide existing tooltip
    hideTooltip();

    // Check if cell has optional fields or is part of a cluster
    const hasOptionalFields = 
      cell.landmark || 
      cell.transportationType || 
      cell.settlementName;

    if (!hasOptionalFields && !cluster) {
      return; // Don't show tooltip if no optional fields and not in a cluster
    }

    // Get cell screen position
    const cellScreenPos = renderer.getCellScreenPosition(x, y);
    const cellSize = renderer.getCellSize() * renderer.getContainer().scale.x;

    // Create tooltip
    const tooltip = document.createElement('div');
    tooltip.style.position = 'fixed';
    tooltip.style.backgroundColor = '#2a2a3e';
    tooltip.style.color = '#ffffff';
    tooltip.style.padding = '10px 15px';
    tooltip.style.borderRadius = '6px';
    tooltip.style.border = '2px solid #4a7c23';
    tooltip.style.fontFamily = 'monospace';
    tooltip.style.fontSize = '13px';
    tooltip.style.zIndex = '3000';
    tooltip.style.boxShadow = '0 4px 12px rgba(0,0,0,0.5)';
    tooltip.style.pointerEvents = 'none';
    tooltip.style.maxWidth = '300px';

    // Build tooltip content
    const lines: string[] = [`Cell (${x}, ${y})`];
    
    // Add cluster information if available
    if (cluster) {
      lines.push('━━━━━━━━━━━━━━━━━━━━');
      lines.push(`Cluster: ${cluster.uid}`);
      if (cluster.name) {
        lines.push(`Name: ${cluster.name}`);
      }
      if (exits && exits.length > 0) {
        lines.push(`Exits: ${exits.length}`);
        // Optionally show exit positions (limit to first 5 to avoid overflow)
        if (exits.length <= 5) {
          const exitPositions = exits.map(exit => `(${exit.position.x},${exit.position.y})`).join(', ');
          lines.push(`Exits at: ${exitPositions}`);
        }
      } else {
        lines.push('Exits: 0');
      }
    }
    
    // Add cell information
    if (hasOptionalFields) {
      if (cluster) {
        lines.push('━━━━━━━━━━━━━━━━━━━━');
      }
      if (cell.landmark) {
        lines.push(`Landmark: ${cell.landmark}`);
      }
      if (cell.transportationType) {
        lines.push(`Transportation: ${cell.transportationType}`);
      }
      if (cell.settlementName) {
        lines.push(`Settlement: ${cell.settlementName}`);
      }
    }

    tooltip.textContent = lines.join('\n');

    // Append to DOM first to get actual dimensions
    document.body.appendChild(tooltip);
    
    // Position tooltip (prefer above, fallback to below)
    const tooltipHeight = tooltip.offsetHeight;
    const tooltipWidth = tooltip.offsetWidth;
    
    let tooltipX = cellScreenPos.x + cellSize / 2;
    let tooltipY = cellScreenPos.y - tooltipHeight - 10;

    // Adjust if tooltip would go off screen
    if (tooltipY < 10) {
      tooltipY = cellScreenPos.y + cellSize + 10; // Show below instead
    }
    if (tooltipX + tooltipWidth / 2 > window.innerWidth) {
      tooltipX = window.innerWidth - tooltipWidth / 2 - 10;
    }
    if (tooltipX - tooltipWidth / 2 < 0) {
      tooltipX = tooltipWidth / 2 + 10;
    }

    tooltip.style.left = `${tooltipX - tooltipWidth / 2}px`;
    tooltip.style.top = `${tooltipY}px`;

    currentTooltip = tooltip;
    lastClickedCell = { x, y };
  }

  // Add click handler to canvas
  app.canvas.addEventListener('click', (e: MouseEvent) => {
    e.stopPropagation(); // Prevent bubbling to document listener
    
    const rect = app.canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;

    const cellPos = renderer.screenToCell(screenX, screenY);
    
    if (cellPos) {
      const { x, y } = cellPos;
      
      // Check if clicking the same cell (toggle)
      if (lastClickedCell && lastClickedCell.x === x && lastClickedCell.y === y) {
        hideTooltip();
        return;
      }

      // Check if cell is within grid bounds
      if (x >= 0 && x < grid.width && y >= 0 && y < grid.height) {
        const cell = grid.getCell(x, y);
        if (cell) {
          // Find if this cell belongs to a settlement cluster
          const cluster = findClusterForCell(x, y);
          let exits: Cell[] | undefined;
          
          // If cluster found, get exits
          if (cluster) {
            exits = findExits(grid, cluster.uid, settlementClusters);
          }
          
          showTooltip(x, y, cell, cluster, exits);
        }
      } else {
        hideTooltip();
      }
    } else {
      hideTooltip();
    }
  });

  // Hide tooltip when clicking outside canvas
  document.addEventListener('click', (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (currentTooltip && target !== app.canvas && !app.canvas.contains(target) && !currentTooltip.contains(target)) {
      // Only hide if clicking on something that's not the canvas or tooltip
      // (buttons and other UI elements should also hide it)
      if (!target.closest('button') && !target.closest('textarea')) {
        hideTooltip();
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

// Start the demo
main().catch((error) => {
  console.error('Failed to initialize demo:', error);
});
