// Main scene class
import { VoxelScene } from './VoxelScene';
export { VoxelScene };

// Type definitions
import type {
  Voxel,
  VoxelObjectPlacement,
  VoxelSceneConfig,
  WorldPosition,
} from './types';
export type {
  Voxel,
  VoxelObjectPlacement,
  VoxelSceneConfig,
  WorldPosition,
};

// Example data
export { exampleVoxelData } from './example-voxel-data';

// Convenience function for quick setup
export function createVoxelScene(config: VoxelSceneConfig): VoxelScene {
  return new VoxelScene(config);
}
