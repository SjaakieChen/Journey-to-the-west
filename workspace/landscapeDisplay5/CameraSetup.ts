import * as THREE from 'three';

export class CameraSetup {
  private camera: THREE.PerspectiveCamera;
  private eyeHeight: number;
  private fov: number;
  private horizonPercent: number;
  private currentWidth: number = 0;
  private currentHeight: number = 0;

  constructor(
    aspect: number,
    fov: number = 45,
    eyeHeight: number = 1.7,
    horizonPercent: number = 0.25,
    width: number = 0,
    height: number = 0
  ) {
    this.fov = fov;
    this.eyeHeight = eyeHeight;
    this.horizonPercent = horizonPercent;
    this.currentWidth = width;
    this.currentHeight = height;

    // Create PerspectiveCamera
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 2000);
    
    // Position camera at human eye level
    this.camera.position.set(0, eyeHeight, 5); // Start 5m back
    
    // Look straight ahead at horizon level
    this.camera.lookAt(0, eyeHeight, -100);

    // Apply lens shift if dimensions are provided
    if (width > 0 && height > 0) {
      this.updateProjectionOffset(width, height);
    }
  }

  /**
   * Get the camera instance
   */
  public getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  /**
   * Calculate frustum height at a given depth
   */
  public getFrustumHeightAtDepth(z: number): number {
    const distance = Math.abs(z - this.camera.position.z);
    const vFOV = THREE.MathUtils.degToRad(this.fov);
    return 2 * Math.tan(vFOV / 2) * distance;
  }

  /**
   * Calculate frustum width at a given depth
   */
  public getFrustumWidthAtDepth(z: number): number {
    const height = this.getFrustumHeightAtDepth(z);
    return height * this.camera.aspect;
  }

  /**
   * Set camera horizontal position (X axis)
   */
  public setCameraPosition(x: number): void {
    this.camera.position.x = x;
    // Update look-at to maintain horizon view
    this.camera.lookAt(x, this.eyeHeight, -100);
  }

  /**
   * Update camera aspect ratio (e.g., on window resize)
   * Note: Use setProjectionOffset instead if you have width/height
   */
  public updateAspect(aspect: number): void {
    this.camera.aspect = aspect;
    // Update projection offset if we have current dimensions
    if (this.currentWidth > 0 && this.currentHeight > 0) {
      this.updateProjectionOffset(this.currentWidth, this.currentHeight);
    } else {
      this.camera.updateProjectionMatrix();
    }
  }

  /**
   * Update projection offset (lens shift) based on horizon percentage
   * This shifts the viewing window so the horizon sits at the specified percentage
   * @param width Viewport width
   * @param height Viewport height
   */
  public setProjectionOffset(width: number, height: number): void {
    this.currentWidth = width;
    this.currentHeight = height;
    this.updateProjectionOffset(width, height);
  }

  /**
   * Internal method to update projection offset
   */
  private updateProjectionOffset(width: number, height: number): void {
    // Calculate virtual full height: (1 + 2*|0.5 - horizonPct|) * height
    // For horizonPct = 0.25: multiplier = 1.5
    const multiplier = 1 + 2 * Math.abs(0.5 - this.horizonPercent);
    const fullHeight = height * multiplier;
    
    // If horizon is low (0.25), we take the TOP part of the virtual sensor (offsetY = 0)
    // If horizon is high (0.75), we would take the bottom part
    const offsetY = (this.horizonPercent < 0.5) ? 0 : (fullHeight - height);

    // Apply the view offset (lens shift)
    this.camera.setViewOffset(
      width,
      fullHeight,
      0,
      offsetY,
      width,
      height
    );
    this.camera.updateProjectionMatrix();
  }

  /**
   * Get current eye height
   */
  public getEyeHeight(): number {
    return this.eyeHeight;
  }

  /**
   * Set eye height
   */
  public setEyeHeight(height: number): void {
    this.eyeHeight = height;
    this.camera.position.y = height;
    this.camera.lookAt(this.camera.position.x, height, -100);
  }
}
