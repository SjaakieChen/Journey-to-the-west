import * as THREE from 'three';
import type { VoxelObject } from './VoxelObject';

export class ShadowRenderer {
  private groundPlane: THREE.Mesh;
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Create large ground plane to receive shadows
    const planeGeometry = new THREE.PlaneGeometry(200, 200);
    const planeMaterial = new THREE.ShadowMaterial({
      opacity: 0.3, // Semi-transparent shadows for subtle effect
      color: 0x000000,
    });

    this.groundPlane = new THREE.Mesh(planeGeometry, planeMaterial);

    // Rotate to be horizontal (plane starts vertical by default)
    this.groundPlane.rotation.x = -Math.PI / 2;

    // Position at ground level
    this.groundPlane.position.y = 0;

    // Enable shadow receiving
    this.groundPlane.receiveShadow = true;

    scene.add(this.groundPlane);
  }

  /**
   * Shadows are automatically cast by objects with castShadow=true
   * This method exists for potential future enhancements
   */
  public addShadowForObject(voxelObject: VoxelObject): void {
    // No additional work needed - Three.js handles this automatically
    // when objects have castShadow=true and lights have castShadow=true
  }

  /**
   * Cleanup when object is removed
   */
  public removeShadowForObject(objectId: string): void {
    // Automatic cleanup when object removed from scene
  }

  /**
   * Clean up resources
   */
  public dispose(): void {
    this.groundPlane.geometry.dispose();
    if (this.groundPlane.material instanceof THREE.Material) {
      this.groundPlane.material.dispose();
    }
    this.scene.remove(this.groundPlane);
  }
}
