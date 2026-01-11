// Core voxel data structure
export interface Voxel {
  id: number;
  x: number;  // Local voxel grid coordinates
  y: number;
  z: number;
  c: string;  // Hex color
}

// Configuration for CalibratedScene
export interface CalibratedSceneConfig {
  // Required inputs
  backgroundImage: string;           // Path to 21:9 ratio image
  voxelData: Voxel[];                // Array of voxel objects
  
  // Real-world calibration parameters
  cameraHeightMeters: number;        // Physical height of lens from ground (e.g., 1.7m)
  backgroundDistance: number;        // Distance to background image plane in meters (e.g., 1000m)
  fov: number;                       // Field of view in degrees
  
  // Horizon configuration
  horizonPercent?: number;           // Constant: 0.25 for 1/4 from bottom (default: 0.25)
  
  // Optional lighting
  ambientLightIntensity?: number;    // Default: 0.5
  directionalLightIntensity?: number; // Default: 1.2
  shadowOpacity?: number;            // Default: 0.4
}
