import * as THREE from 'three';

export class BackgroundRenderer {
  private backgroundMesh: THREE.Mesh | null = null;
  private scene: THREE.Scene;
  private imageAspect: number = 1;
  private planeWidth: number = 0;
  private planeHeight: number = 0;
  private parallaxFactor: number = 0.15; // Background scrolls 15% as much as camera/objects
  private textureWidthRatio: number = 1; // Ratio of visible texture width to full image width
  private baseTextureOffset: number = 0.5; // Center position for texture offset

  constructor(
    scene: THREE.Scene,
    imagePath: string | undefined,
    cameraHeight: number,
    cameraFOV: number,
    viewportSize: number, // Square viewport size (width = height)
    backgroundDepth: number = 200 // Distance to background plane in world units
  ) {
    this.scene = scene;

    if (imagePath) {
      this.loadBackground(imagePath, cameraHeight, cameraFOV, viewportSize, backgroundDepth);
    }
  }

  /**
   * Load background image and position it with horizon at 1/3 from bottom of viewport
   */
  private loadBackground(
    imagePath: string,
    cameraHeight: number,
    cameraFOV: number,
    viewportSize: number,
    backgroundDepth: number
  ): void {
    const textureLoader = new THREE.TextureLoader();

    textureLoader.load(
      imagePath,
      (texture) => {
        // Store image aspect ratio
        this.imageAspect = texture.image.width / texture.image.height;

        // Calculate viewport height in world units at background plane distance
        // Background positioned far away for minimal parallax
        const fovRadians = (cameraFOV * Math.PI) / 180;
        const visibleHeight = 2 * backgroundDepth * Math.tan(fovRadians / 2);

        // Set plane height to match viewport height exactly
        // Viewport is square, so visibleHeight represents the full viewport
        this.planeHeight = visibleHeight;
        
        // Set plane width to maintain image aspect ratio
        // Plane may be wider than viewport (for wide panoramic images)
        this.planeWidth = this.planeHeight * this.imageAspect;

        const geometry = new THREE.PlaneGeometry(this.planeWidth, this.planeHeight);
        const material = new THREE.MeshBasicMaterial({
          map: texture,
          side: THREE.FrontSide,
          depthTest: true,
        });

        // For wide images, configure texture to show only the visible square portion
        if (this.imageAspect > 1) {
          // Calculate how much of the texture width to show (square viewport)
          this.textureWidthRatio = 1 / this.imageAspect; // For square viewport showing portion of wide image
          
          // Set texture repeat to show only a portion
          texture.repeat.set(this.textureWidthRatio, 1);
          
          // Center the texture initially
          this.baseTextureOffset = 0.5 - this.textureWidthRatio / 2;
          texture.offset.set(this.baseTextureOffset, 0);
          
          texture.wrapS = THREE.ClampToEdgeWrapping;
          texture.wrapT = THREE.ClampToEdgeWrapping;
        }

        this.backgroundMesh = new THREE.Mesh(geometry, material);

        // Position plane far behind camera view
        this.backgroundMesh.position.z = -backgroundDepth;
        this.backgroundMesh.position.x = 0; // Stays centered, texture offset handles panning

        // Position plane center at cameraHeight (viewport center) to fill entire viewport
        // Plane height equals visibleHeight, so:
        // - Plane top = cameraHeight + visibleHeight/2 (fills viewport top)
        // - Plane bottom = cameraHeight - visibleHeight/2 (fills viewport bottom)
        // - Horizon at 1/3 from bottom = cameraHeight - visibleHeight/2 + visibleHeight/3 = cameraHeight - visibleHeight/6
        // This ensures the plane fills the entire viewport from top to bottom
        this.backgroundMesh.position.y = cameraHeight;

        this.scene.add(this.backgroundMesh);
      },
      undefined,
      (error) => {
        console.error('Error loading background image:', error);
      }
    );
  }

  /**
   * Get the horizon world Y position
   */
  public getHorizonWorldY(): number {
    if (!this.backgroundMesh) return 0;
    // Horizon is at 1/3 from bottom of plane
    // Plane center is at position.y, so horizon is at position.y - planeHeight/2 + planeHeight/3
    // Simplifying: position.y - planeHeight/6
    return this.backgroundMesh.position.y - this.planeHeight / 6;
  }

  /**
   * Set parallax factor (how much background moves relative to camera)
   * 0.0 = background doesn't move (maximum parallax effect)
   * 1.0 = background moves same as camera (no parallax)
   */
  public setParallaxFactor(factor: number): void {
    this.parallaxFactor = Math.max(0, Math.min(1, factor)); // Clamp to 0-1
    // Update current pan with new factor
    // We'll need to reapply the pan, but since we don't have current pan stored,
    // this will be handled by VoxelScene when it calls updatePan
  }

  /**
   * Update background texture offset based on camera pan
   * Creates parallax effect by scrolling texture slower than camera/objects
   */
  public updatePan(cameraPanX: number): void {
    if (!this.backgroundMesh || this.imageAspect <= 1) {
      return; // Only applies to wide images
    }

    const material = this.backgroundMesh.material as THREE.MeshBasicMaterial;
    if (!material.map) {
      return;
    }

    // Background scrolls parallaxFactor as much as camera/objects
    const backgroundPan = cameraPanX * this.parallaxFactor;

    // Convert world-space pan to texture offset
    // Normalize camera pan to texture coordinate space
    // Assuming camera pan range is roughly -40 to 40, normalize to -1 to 1
    const normalizedPan = backgroundPan / 40;
    
    // Calculate how far we can pan (max range in texture coordinates)
    const maxPanRange = (1 - this.textureWidthRatio) / 2;
    
    // Apply pan offset from center
    const textureOffset = normalizedPan * maxPanRange;
    
    // Set texture offset (centered + offset)
    material.map.offset.x = this.baseTextureOffset + textureOffset;
    material.map.needsUpdate = true;
  }

  /**
   * Clean up resources
   */
  public dispose(): void {
    if (this.backgroundMesh) {
      this.backgroundMesh.geometry.dispose();
      const material = this.backgroundMesh.material as THREE.MeshBasicMaterial;
      if (material.map) {
        material.map.dispose();
      }
      material.dispose();
      this.scene.remove(this.backgroundMesh);
    }
  }
}
