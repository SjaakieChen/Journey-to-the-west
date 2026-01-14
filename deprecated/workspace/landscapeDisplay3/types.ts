// Core voxel data structure
export interface Voxel {
  id: number;
  x: number;  // Local voxel grid coordinates
  y: number;
  z: number;
  c: string;  // Hex color
}

// Configuration for ParallaxScene
export interface ParallaxSceneConfig {
  // Required inputs
  backgroundImage: string;           // Path to 21:9 ratio image
  voxelData: Voxel[];                // Array of voxel objects (with meter positions)
  perceivedDepth: number;            // Z position in meters for voxel objects
  perceivedHeight: number;           // Y position in meters for voxel objects
  
  // Camera settings (in meters)
  cameraDepth: number;               // Camera Z position in meters (config parameter for tweaking parallax feel, typically 20-50m)
  backgroundDepth: number;           // Background Z position in meters (usually negative)
  
  // Optional camera settings
  cameraFOV?: number;                // Default: 35 - Setup constant, not exposed to runtime game logic
  cameraHeight?: number;             // Default: 8 (in meters)
  
  // Optional background settings
  backgroundVerticalOffset?: number; // Default: 0 (in meters)
  
  // Optional lighting
  ambientLightIntensity?: number;    // Default: 0.5
  directionalLightIntensity?: number; // Default: 1.2
  shadowOpacity?: number;            // Default: 0.4
}
