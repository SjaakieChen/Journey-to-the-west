import * as THREE from 'three';

export class LightingSetup {
  private scene: THREE.Scene;
  private ambientLight: THREE.AmbientLight;
  private sunLight: THREE.DirectionalLight;

  constructor(
    scene: THREE.Scene,
    ambientIntensity: number = 0.6,
    directionalIntensity: number = 1.5
  ) {
    this.scene = scene;

    // Ambient light for general visibility
    this.ambientLight = new THREE.AmbientLight(0xffffff, ambientIntensity);
    scene.add(this.ambientLight);

    // Directional light (sun) for shadows
    this.sunLight = new THREE.DirectionalLight(0xffffff, directionalIntensity);
    this.sunLight.position.set(10, 50, 20); // High up, coming from the side
    this.sunLight.castShadow = true;

    // Optimize shadow map bounds to cover viewing area
    // Expanded bounds to cover full object placement range (X: -50 to 50, Z: up to 200m)
    this.sunLight.shadow.camera.left = -60;
    this.sunLight.shadow.camera.right = 60;
    this.sunLight.shadow.camera.top = 40;
    this.sunLight.shadow.camera.bottom = -20;
    this.sunLight.shadow.camera.near = 0.1;
    this.sunLight.shadow.camera.far = 250;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    // Update projection matrix to ensure deep objects cast shadows
    this.sunLight.shadow.camera.updateProjectionMatrix();

    scene.add(this.sunLight);
  }

  /**
   * Get the directional light (for external manipulation)
   */
  public getSunLight(): THREE.DirectionalLight {
    return this.sunLight;
  }

  /**
   * Get the ambient light (for external manipulation)
   */
  public getAmbientLight(): THREE.AmbientLight {
    return this.ambientLight;
  }

  /**
   * Update ambient light intensity
   */
  public setAmbientIntensity(intensity: number): void {
    this.ambientLight.intensity = intensity;
  }

  /**
   * Update directional light intensity
   */
  public setDirectionalIntensity(intensity: number): void {
    this.sunLight.intensity = intensity;
  }

  /**
   * Clean up resources
   */
  public dispose(): void {
    this.scene.remove(this.ambientLight);
    this.scene.remove(this.sunLight);
  }
}
