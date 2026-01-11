export interface Voxel {
  id: number;
  x: number;
  y: number;
  z: number;
  c: string; // color in hex format
}

export interface SceneConfig {
  // CRITICAL PARAMETERS - DO NOT CHANGE OR PERSPECTIVE BREAKS
  readonly CAMERA_FOV: number;           // Field of view in degrees
  readonly EYE_HEIGHT: number;           // Human eye height in meters
  readonly HORIZON_RATIO: number;        // Horizon position (0.25 = 1/4 from bottom)
  readonly BACKGROUND_DISTANCE: number;  // Distance to background plane in meters
  readonly VIEWPORT_ASPECT: number;      // Must be 1.0 for square viewport
  readonly BACKGROUND_ASPECT: number;    // 21:9 ratio = 2.333...

  // ADJUSTABLE PARAMETERS
  cameraXPosition: number;               // Left/right camera position
  voxelSize: number;                     // Size of individual voxels in meters
  shadowOpacity: number;                 // Shadow darkness (0-1)
  ambientLightIntensity: number;         // Ambient light strength
  directionalLightIntensity: number;     // Main light strength
}

export interface ObjectPlacement {
  voxelData: Voxel[];
  // Perceived position in meters
  x: number;           // Left/right position (0 = center)
  height: number;      // Height above ground in meters
  depth: number;       // Distance from camera in meters (positive = away from camera)
  scale?: number;      // Optional scale multiplier (default 1.0)
}

export interface PlacedObject {
  mesh: THREE.Group;
  placement: ObjectPlacement;
  shadowMesh?: THREE.Mesh;
}
