import * as THREE from 'three';

export class CameraController {
  private camera: THREE.PerspectiveCamera;
  private eyeHeight: number;
  private panPosition: number = 0; // Current horizontal pan position

  constructor(aspect: number, fov: number, eyeHeight: number) {
    this.eyeHeight = eyeHeight;

    // FOV: 50 degrees gives natural human-like perspective
    // Near: 0.1, Far: 1000 for good depth range
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 1000);

    // Position camera at human eye height (1.7m default)
    // Looking down the -Z axis toward horizon
    this.camera.position.set(0, eyeHeight, 0);

    // Look straight ahead (no tilt)
    this.updateLookAt();
  }

  /**
   * Update camera look-at target based on current pan position
   */
  private updateLookAt(): void {
    this.camera.lookAt(this.panPosition, this.eyeHeight, -10);
  }

  public getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  public updateAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public getEyeHeight(): number {
    return this.eyeHeight;
  }

  /**
   * Pan camera to absolute horizontal position
   */
  public setPanPosition(x: number): void {
    this.panPosition = x;
    this.camera.position.x = x;
    this.updateLookAt();
  }

  /**
   * Pan camera by relative offset
   */
  public panBy(deltaX: number): void {
    this.setPanPosition(this.panPosition + deltaX);
  }

  /**
   * Get current pan position
   */
  public getPanPosition(): number {
    return this.panPosition;
  }

  /**
   * Reset camera to center position
   */
  public resetPan(): void {
    this.setPanPosition(0);
  }
}
