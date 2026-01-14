import * as THREE from 'three';
import type { ProjectionSceneConfig } from './types';
import type { CameraSetup } from './CameraSetup';

export class BackgroundRenderer {
  private backgroundMesh: THREE.Mesh | null = null;
  private scene: THREE.Scene;
  private camera: CameraSetup;
  private config: ProjectionSceneConfig;
  private texture: THREE.Texture | null = null;

  constructor(
    scene: THREE.Scene,
    camera: CameraSetup,
    config: ProjectionSceneConfig
  ) {
    this.scene = scene;
    this.camera = camera;
    this.config = config;
  }

  /**
   * Load background texture and create background plane
   */
  public loadTexture(imagePath?: string): void {
    if (imagePath) {
      const textureLoader = new THREE.TextureLoader();
      textureLoader.load(
        imagePath,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          this.texture = texture;
          this.createBackgroundPlane();
        },
        undefined,
        (error) => {
          console.error('Error loading background image:', error);
          // Fallback to placeholder
          this.texture = this.createPlaceholderBg();
          this.createBackgroundPlane();
        }
      );
    } else {
      // Use placeholder if no image provided
      this.texture = this.createPlaceholderBg();
      this.createBackgroundPlane();
    }
  }

  /**
   * Create background plane with horizon alignment
   */
  private createBackgroundPlane(): void {
    if (!this.texture) return;

    const bgDistance = this.config.bgDistance ?? 500;
    const bgHorizonPct = this.config.bgHorizonPct ?? 0.25;
    const imgRatio = this.config.imgRatio ?? (21 / 9);
    const camHeight = this.config.camHeight ?? 1.7;

    // Calculate frustum dimensions at background distance
    const vFOV = THREE.MathUtils.degToRad(this.camera.getCamera().fov);
    const visibleHeightAtDist = 2 * Math.tan(vFOV / 2) * bgDistance;
    const visibleWidthAtDist = visibleHeightAtDist * this.camera.getCamera().aspect;

    // Size plane to fill frustum height
    const planeHeight = visibleHeightAtDist;
    const planeWidth = planeHeight * imgRatio;

    // Create geometry and material
    const bgGeometry = new THREE.PlaneGeometry(planeWidth, planeHeight);
    const bgMaterial = new THREE.MeshBasicMaterial({
      map: this.texture,
      side: THREE.DoubleSide
    });

    this.backgroundMesh = new THREE.Mesh(bgGeometry, bgMaterial);

    // CRITICAL: Horizon alignment calculation
    // Image horizon is at bottom 25% = 25% from bottom
    // Local plane coordinates: bottom is -height/2
    // Horizon in local coords: -height/2 + (height * 0.25)
    const localHorizonY = -planeHeight / 2 + (planeHeight * bgHorizonPct);
    
    // World position: camera height - local offset
    // This aligns the image horizon pixel to the camera's eye level
    this.backgroundMesh.position.y = camHeight - localHorizonY;
    this.backgroundMesh.position.z = -bgDistance;

    this.scene.add(this.backgroundMesh);
  }

  /**
   * Create placeholder background texture (for testing)
   */
  private createPlaceholderBg(): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 2100;
    canvas.height = 900;
    const ctx = canvas.getContext('2d')!;

    // Sky gradient
    const grd = ctx.createLinearGradient(0, 0, 0, 900);
    grd.addColorStop(0, '#87CEEB');
    grd.addColorStop(0.75, '#E0F6FF'); // Horizon starts at 75% down (leaving 25% ground)
    grd.addColorStop(0.75, '#228B22'); // Ground start
    grd.addColorStop(1, '#006400');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 2100, 900);

    // Draw Mountains
    ctx.fillStyle = '#555';
    ctx.beginPath();
    ctx.moveTo(0, 675); // Horizon line (75% from top = 25% from bottom)
    ctx.lineTo(300, 300);
    ctx.lineTo(600, 675);
    ctx.lineTo(900, 200);
    ctx.lineTo(1400, 675);
    ctx.lineTo(1800, 400);
    ctx.lineTo(2100, 675);
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  /**
   * Update background position (optional - for parallax scrolling)
   */
  public updatePosition(cameraX: number): void {
    // Background stays static for natural parallax
    // Perspective camera automatically handles parallax
    // If needed, you could add partial movement here for "infinite" skybox effect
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
      this.backgroundMesh = null;
    }
    if (this.texture) {
      this.texture.dispose();
      this.texture = null;
    }
  }
}
