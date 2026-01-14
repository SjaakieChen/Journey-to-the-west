import * as THREE from 'three';

export class ShadowRenderer {
  private groundPlane: THREE.Mesh;
  private scene: THREE.Scene;
  private shadowOpacity: number;

  constructor(scene: THREE.Scene, shadowOpacity: number = 0.5) {
    this.scene = scene;
    this.shadowOpacity = shadowOpacity;

    // Create large ground plane to receive shadows
    const planeGeometry = new THREE.PlaneGeometry(2000, 2000);
    const planeMaterial = new THREE.ShadowMaterial({
      opacity: shadowOpacity,
      color: 0x000000
    });

    this.groundPlane = new THREE.Mesh(planeGeometry, planeMaterial);

    // Rotate to be horizontal (plane starts vertical by default)
    this.groundPlane.rotation.x = -Math.PI / 2;

    // Position at ground level (Y = 0)
    this.groundPlane.position.y = 0;

    // Enable shadow receiving
    this.groundPlane.receiveShadow = true;

    scene.add(this.groundPlane);
  }

  /**
   * Update shadow opacity
   */
  public setShadowOpacity(opacity: number): void {
    this.shadowOpacity = opacity;
    if (this.groundPlane.material instanceof THREE.ShadowMaterial) {
      this.groundPlane.material.opacity = opacity;
    }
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
