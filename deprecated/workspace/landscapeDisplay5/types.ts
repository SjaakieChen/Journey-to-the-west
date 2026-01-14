// Configuration for ProjectionScene
export interface ProjectionSceneConfig {
  // Camera configuration
  fov?: number;                // Field of view in degrees (default: 45)
  camHeight?: number;          // Camera height in meters (default: 1.7)
  
  // Background configuration
  backgroundImage?: string;    // Path to background image (21:9 ratio)
  bgDistance?: number;         // Distance to background plane in meters (default: 500)
  bgHorizonPct?: number;       // Horizon position as % from bottom (default: 0.25)
  imgRatio?: number;           // Background image aspect ratio (default: 21/9)
  
  // Shadow configuration
  shadowOpacity?: number;      // Shadow darkness (default: 0.5)
  
  // Lighting configuration
  ambientLightIntensity?: number;      // Ambient light (default: 0.6)
  directionalLightIntensity?: number;  // Directional light (default: 1.5)
}

// Core voxel data structure
export interface Voxel {
  id: number;
  x: number;  // Local voxel grid coordinates
  y: number;
  z: number;
  c: string;  // Hex color
}

// Parameters for spawning voxel trees/objects
export interface VoxelSpawnParams {
  x: number;         // Horizontal position (negative = left, positive = right)
  zDepth: number;    // Depth/distance from camera in meters (positive number)
  heightScale: number; // Height scale multiplier (default: 1.0)
}
