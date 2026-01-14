import * as THREE from 'three';
import type { Voxel } from './types';

export class VoxelRenderer {
  private voxelSize: number;

  constructor(voxelSize: number = 0.1) {
    this.voxelSize = voxelSize;
  }

  /**
   * Creates a Three.js group from voxel data
   * Each voxel becomes a small cube
   */
  createVoxelObject(voxelData: Voxel[]): THREE.Group {
    const group = new THREE.Group();
    const geometry = new THREE.BoxGeometry(this.voxelSize, this.voxelSize, this.voxelSize);

    // Create a map to reuse materials for same colors
    const materialCache = new Map<string, THREE.MeshStandardMaterial>();

    for (const voxel of voxelData) {
      // Get or create material for this color
      let material = materialCache.get(voxel.c);
      if (!material) {
        material = new THREE.MeshStandardMaterial({
          color: voxel.c,
          roughness: 0.7,
          metalness: 0.1,
        });
        materialCache.set(voxel.c, material);
      }

      const mesh = new THREE.Mesh(geometry, material);

      // Position voxel in local space
      mesh.position.set(
        voxel.x * this.voxelSize,
        voxel.y * this.voxelSize,
        voxel.z * this.voxelSize
      );

      mesh.castShadow = true;
      mesh.receiveShadow = true;

      group.add(mesh);
    }

    return group;
  }

  /**
   * Update voxel size (requires recreating objects)
   */
  setVoxelSize(size: number): void {
    this.voxelSize = size;
  }

  getVoxelSize(): number {
    return this.voxelSize;
  }

  /**
   * Calculate bounding box of voxel data in voxel units
   */
  calculateBounds(voxelData: Voxel[]): {
    min: { x: number; y: number; z: number };
    max: { x: number; y: number; z: number };
    center: { x: number; y: number; z: number };
  } {
    if (voxelData.length === 0) {
      return {
        min: { x: 0, y: 0, z: 0 },
        max: { x: 0, y: 0, z: 0 },
        center: { x: 0, y: 0, z: 0 },
      };
    }

    const min = {
      x: Math.min(...voxelData.map(v => v.x)),
      y: Math.min(...voxelData.map(v => v.y)),
      z: Math.min(...voxelData.map(v => v.z)),
    };

    const max = {
      x: Math.max(...voxelData.map(v => v.x)),
      y: Math.max(...voxelData.map(v => v.y)),
      z: Math.max(...voxelData.map(v => v.z)),
    };

    const center = {
      x: (min.x + max.x) / 2,
      y: (min.y + max.y) / 2,
      z: (min.z + max.z) / 2,
    };

    return { min, max, center };
  }
}
