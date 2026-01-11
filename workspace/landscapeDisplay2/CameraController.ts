import * as THREE from 'three';

export class CameraController {
  private camera: THREE.PerspectiveCamera;
  private eyeHeight: number;
  private panPosition: number = 0; // Horizontal pan offset from center

  constructor(aspect: number, fov: number, eyeHeight: number) {
    this.eyeHeight = eyeHeight;

    // Force aspect ratio to 1:1 (square viewport)
    const squareAspect = 1.0;

    // FOV: 50 degrees gives natural human-like perspective
    // Near: 0.1, Far: 1000 for good depth range
    this.camera = new THREE.PerspectiveCamera(fov, squareAspect, 0.1, 1000);

    // Position camera at human eye height (1.7m default)
    // Looking down the -Z axis toward horizon
    this.camera.position.set(0, eyeHeight, 0);

    // Look straight ahead (no tilt)
    this.camera.lookAt(0, eyeHeight, -10);
  }

  public getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  public updateAspect(aspect: number): void {
    // Always maintain square aspect ratio
    this.camera.aspect = 1.0;
    this.camera.updateProjectionMatrix();
  }

  public getEyeHeight(): number {
    return this.eyeHeight;
  }

  /**
   * Set pan position (horizontal offset from center)
   */
  public setPanPosition(x: number): void {
    this.panPosition = x;
    this.updateCameraPosition();
  }

  /**
   * Pan camera by relative offset
   */
  public panBy(deltaX: number): void {
    this.panPosition += deltaX;
    this.updateCameraPosition();
  }

  /**
   * Get current pan position
   */
  public getPanPosition(): number {
    return this.panPosition;
  }

  /**
   * Reset pan to center
   */
  public resetPan(): void {
    this.panPosition = 0;
    this.updateCameraPosition();
  }

  /**
   * Update camera position based on pan
   */
  private updateCameraPosition(): void {
    // Pan moves camera horizontally
    // Look-at point also moves to maintain forward view
    this.camera.position.x = this.panPosition;
    const lookAtZ = -10;
    this.camera.lookAt(this.panPosition, this.eyeHeight, lookAtZ);
  }
}
