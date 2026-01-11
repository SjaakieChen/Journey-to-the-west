// Core voxel data structure
export interface Voxel {
  id: number;
  x: number;  // Local voxel grid coordinates
  y: number;
  z: number;
  c: string;  // Hex color
}

// User-facing positioning parameters for voxel objects
export interface VoxelObjectPlacement {
  distance: number;         // Distance from camera (in world units, e.g., 0-100)
  height: number;           // Visual height/scale (in world units, e.g., 1-20)
  horizontalOffset: number; // Left (-) / Right (+) offset (in world units, e.g., -50 to 50)
}

// Scene configuration
export interface VoxelSceneConfig {
  canvasElement: HTMLCanvasElement;
  backgroundImage?: string;           // Path to background image
  horizonRatio?: number;              // Ratio from bottom (default: 1/3)
  cameraFOV?: number;                 // Field of view (default: 50)
  cameraHeight?: number;              // Eye height in world units (default: 1.7)
  enableShadows?: boolean;            // Enable shadow rendering (default: true)
  ambientLightIntensity?: number;     // Ambient light (default: 0.6)
  directionalLightIntensity?: number; // Directional light (default: 0.8)
}

// Internal coordinate system result
export interface WorldPosition {
  x: number;
  y: number;
  z: number;
}
