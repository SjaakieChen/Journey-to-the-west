import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Voxel, WorldPosition } from './types';

export class VoxelObject {
  private group: THREE.Group;
  private id: string;
  private meshes: THREE.Mesh[] = [];

  constructor(
    id: string,
    voxels: Voxel[],
    worldPosition: WorldPosition,
    visualHeight: number
  ) {
    this.id = id;
    this.group = new THREE.Group();

    // Build voxel meshes
    this.buildVoxelMeshes(voxels);

    // Calculate bounding box to determine actual height
    const bbox = new THREE.Box3().setFromObject(this.group);
    const currentHeight = bbox.max.y - bbox.min.y;

    // Avoid division by zero
    const scale = currentHeight > 0 ? visualHeight / currentHeight : 1;

    // Apply scale uniformly
    this.group.scale.set(scale, scale, scale);

    // Apply world position
    this.group.position.set(worldPosition.x, worldPosition.y, worldPosition.z);

    // Enable shadows for all meshes
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  /**
   * Builds optimized voxel meshes by grouping voxels by color
   * and merging geometries to reduce draw calls
   */
  private buildVoxelMeshes(voxels: Voxel[]): void {
    // Group voxels by color for batching
    const colorGroups = new Map<string, Voxel[]>();
    voxels.forEach((voxel) => {
      if (!colorGroups.has(voxel.c)) {
        colorGroups.set(voxel.c, []);
      }
      colorGroups.get(voxel.c)!.push(voxel);
    });

    // Create a single box geometry to be reused and cloned
    const boxGeometry = new THREE.BoxGeometry(1, 1, 1);

    // Create merged mesh for each color
    colorGroups.forEach((voxelGroup, colorHex) => {
      const geometries: THREE.BufferGeometry[] = [];

      voxelGroup.forEach((voxel) => {
        const geo = boxGeometry.clone();
        geo.translate(voxel.x, voxel.y, voxel.z);
        geometries.push(geo);
      });

      // Merge all geometries of same color
      const mergedGeometry = mergeGeometries(geometries, false);

      if (mergedGeometry) {
        const material = new THREE.MeshStandardMaterial({
          color: colorHex,
          roughness: 0.7,
          metalness: 0.2,
        });

        const mesh = new THREE.Mesh(mergedGeometry, material);
        this.meshes.push(mesh);
        this.group.add(mesh);
      }

      // Cleanup temporary geometries
      geometries.forEach((g) => g.dispose());
    });

    boxGeometry.dispose();
  }

  public getGroup(): THREE.Group {
    return this.group;
  }

  public getId(): string {
    return this.id;
  }

  /**
   * Clean up all resources to prevent memory leaks
   */
  public dispose(): void {
    this.meshes.forEach((mesh) => {
      mesh.geometry.dispose();
      if (mesh.material instanceof THREE.Material) {
        mesh.material.dispose();
      }
    });
    this.meshes = [];
  }
}
