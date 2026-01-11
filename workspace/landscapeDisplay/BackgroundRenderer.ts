import * as THREE from 'three';

export class BackgroundRenderer {
  private backgroundMesh: THREE.Mesh | null = null;
  private scene: THREE.Scene;
  private imageAspect: number = 1;
  private planeWidth: number = 0;
  private parallaxFactor: number = 0.15; // Background moves 15% as much as camera

  constructor(
    scene: THREE.Scene,
    imagePath: string | undefined,
    horizonRatio: number,
    cameraHeight: number,
    cameraFOV: number,
    cameraAspect: number
  ) {
    this.scene = scene;

    if (imagePath) {
      this.loadBackground(imagePath, horizonRatio, cameraHeight, cameraFOV, cameraAspect);
    }
  }

  /**
   * Load background image and position it with horizon at specified ratio
   */
  private loadBackground(
    imagePath: string,
    horizonRatio: number,
    cameraHeight: number,
    cameraFOV: number,
    cameraAspect: number
  ): void {
    const textureLoader = new THREE.TextureLoader();

    textureLoader.load(
      imagePath,
      (texture) => {
        // Store image aspect ratio for pan calculations
        this.imageAspect = texture.image.width / texture.image.height;

        // Calculate visible viewport at background plane distance
        // Background positioned at z=-200 for minimal parallax movement
        const distanceToPlane = 200;
        const fovRadians = (cameraFOV * Math.PI) / 180;
        const visibleHeight = 2 * distanceToPlane * Math.tan(fovRadians / 2);
        const visibleWidth = visibleHeight * cameraAspect;

        let planeHeight: number;
        let planeWidth: number;

        if (this.imageAspect > 2) {
          // Wide panoramic image (21:9 = 2.33, so > 2 means very wide)
          // Create a square plane that shows only a slice of the texture
          // The plane stays fixed, we'll pan by adjusting texture offset
          planeHeight = visibleHeight * 0.8;
          planeWidth = planeHeight * cameraAspect; // Match viewport aspect (square)
          this.planeWidth = planeWidth;

          // Configure texture to show only a portion (square slice) of the wide image
          // texture.repeat controls how much of the texture is shown
          // For 21:9 image shown in 1:1 viewport, we show (viewportWidth / imageWidth) of texture
          const textureWidthRatio = cameraAspect / this.imageAspect;
          texture.repeat.set(textureWidthRatio, 1);
          texture.offset.set(0.5 - textureWidthRatio / 2, 0); // Center initially
          texture.wrapS = THREE.ClampToEdgeWrapping;
          texture.wrapT = THREE.ClampToEdgeWrapping;
        } else if (this.imageAspect > cameraAspect) {
          // Image is wider than camera view but not ultra-wide
          planeWidth = visibleWidth * 0.75;
          planeHeight = planeWidth / this.imageAspect;
          this.planeWidth = planeWidth;
        } else {
          // Image is taller than or equal to camera view
          planeHeight = visibleHeight * 0.75;
          planeWidth = planeHeight * this.imageAspect;
          this.planeWidth = planeWidth;
        }

        const geometry = new THREE.PlaneGeometry(planeWidth, planeHeight);
        const material = new THREE.MeshBasicMaterial({
          map: texture,
          side: THREE.FrontSide,
          depthTest: true,
        });

        this.backgroundMesh = new THREE.Mesh(geometry, material);

        // Position plane far behind camera view at z=-200
        this.backgroundMesh.position.z = -200;
        this.backgroundMesh.position.x = 0; // Stays centered, texture offset handles panning

        // Calculate Y position to align the image's horizon with ground level (y=0)
        this.backgroundMesh.position.y = planeHeight * (0.5 - horizonRatio);

        this.scene.add(this.backgroundMesh);
      },
      undefined,
      (error) => {
        console.error('Error loading background image:', error);
      }
    );
  }

  /**
   * Update background texture offset based on camera pan
   * Creates parallax effect by moving texture slower than camera
   */
  public updatePan(cameraPanX: number): void {
    if (!this.backgroundMesh || this.imageAspect <= 2) {
      return; // Only applies to wide panoramic images
    }

    const material = this.backgroundMesh.material as THREE.MeshBasicMaterial;
    if (!material.map) {
      return;
    }

    // Calculate how much to offset the texture
    // Background at z=-200, camera at z=0
    // parallaxFactor = 0.15 means background moves 15% as much as camera
    const backgroundPan = cameraPanX * this.parallaxFactor;

    // Convert world-space pan to texture offset
    // The texture shows a slice of the image, and we shift that slice
    const textureWidthRatio = 1 / this.imageAspect; // Assuming square viewport
    const maxPanRange = (1 - textureWidthRatio) / 2; // How far we can pan in either direction

    // Map camera pan to texture offset
    // Normalize camera pan to -1 to 1 range (assuming camera pans -40 to 40)
    const normalizedPan = backgroundPan / 40; // Adjust based on your max camera pan
    const textureOffset = normalizedPan * maxPanRange;

    // Set texture offset (centered + offset)
    const centerOffset = 0.5 - textureWidthRatio / 2;
    material.map.offset.x = centerOffset + textureOffset;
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
