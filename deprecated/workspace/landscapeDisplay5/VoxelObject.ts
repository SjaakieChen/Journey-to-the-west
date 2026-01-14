import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VoxelSpawnParams, Voxel } from './types';

export class VoxelObject {
  private group: THREE.Group;
  private id: string;
  private meshes: THREE.Mesh[] = [];

  // Constructor overload 1: Simple tree mode
  constructor(id: string, params: VoxelSpawnParams);
  // Constructor overload 2: Voxel data mode
  constructor(id: string, voxels: Voxel[], x: number, zDepth: number, heightScale?: number);
  constructor(
    id: string,
    paramsOrVoxels: VoxelSpawnParams | Voxel[],
    x?: number,
    zDepth?: number,
    heightScale?: number
  ) {
    this.id = id;
    this.group = new THREE.Group();

    // Determine which mode we're in
    if (Array.isArray(paramsOrVoxels)) {
      // Voxel data mode
      const voxels = paramsOrVoxels;
      const worldX = x!;
      const worldZDepth = zDepth!;
      const scale = heightScale ?? 1.0;

      // Build voxel meshes from data
      this.buildVoxelMeshes(voxels, scale);

      // Position the object
      this.group.position.set(worldX, 0, -worldZDepth);
    } else {
      // Simple tree mode
      const params = paramsOrVoxels;
      this.buildTree(params.heightScale);
      this.group.position.set(params.x, 0, -params.zDepth);
    }

    // Enable shadows for all meshes
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  /**
   * Build a simple voxel tree (trunk + leaves)
   */
  private buildTree(heightScale: number): void {
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x228b22 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });

    // Trunk
    const trunk = new THREE.Mesh(boxGeo, trunkMat);
    trunk.scale.set(0.5 * heightScale, 1 * heightScale, 0.5 * heightScale);
    trunk.position.y = (1 * heightScale) / 2;
    this.meshes.push(trunk);
    this.group.add(trunk);

    // Leaves
    const leaves = new THREE.Mesh(boxGeo, treeMat);
    leaves.scale.set(1.5 * heightScale, 1.5 * heightScale, 1.5 * heightScale);
    leaves.position.y = (1 * heightScale) + (1.5 * heightScale) / 2;
    this.meshes.push(leaves);
    this.group.add(leaves);
  }

  /**
   * Builds optimized voxel meshes by grouping voxels by color
   * and merging geometries to reduce draw calls
   */
  private buildVoxelMeshes(voxels: Voxel[], heightScale: number): void {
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

    // Calculate bounding box to determine actual height
    const bbox = new THREE.Box3().setFromObject(this.group);
    const currentHeight = bbox.max.y - bbox.min.y;

    // Avoid division by zero
    if (currentHeight > 0 && heightScale !== 1.0) {
      const scale = heightScale / currentHeight;
      // Apply scale uniformly
      this.group.scale.multiplyScalar(scale);
    }
  }

  /**
   * Get the Three.js group for this voxel object
   */
  public getGroup(): THREE.Group {
    return this.group;
  }

  /**
   * Get the object ID
   */
  public getId(): string {
    return this.id;
  }

  /**
   * Clean up resources
   */
  public dispose(): void {
    this.meshes.forEach((mesh) => {
      mesh.geometry.dispose();
      if (mesh.material instanceof THREE.Material) {
        mesh.material.dispose();
      } else if (Array.isArray(mesh.material)) {
        mesh.material.forEach((mat) => mat.dispose());
      }
    });
    this.meshes = [];
  }
}
