import * as THREE from 'three';
import type { SceneConfig, ObjectPlacement, PlacedObject } from './types';
import { VoxelRenderer } from './VoxelRenderer';

export class SceneManager {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private config: SceneConfig;
  private voxelRenderer: VoxelRenderer;

  private backgroundMesh: THREE.Mesh | null = null;
  private backgroundTexture: THREE.Texture | null = null;
  private placedObjects: PlacedObject[] = [];

  private ambientLight: THREE.AmbientLight;
  private directionalLight: THREE.DirectionalLight;
  private groundPlane: THREE.Mesh;

  constructor(container: HTMLElement, config: SceneConfig) {
    this.config = config;
    this.voxelRenderer = new VoxelRenderer(config.voxelSize);

    // Create scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb); // Sky blue fallback

    // Create camera - CRITICAL: FOV and position must match config
    this.camera = new THREE.PerspectiveCamera(
      this.config.CAMERA_FOV,
      this.config.VIEWPORT_ASPECT, // Square viewport
      0.1,
      1000
    );
    this.camera.position.set(
      this.config.cameraXPosition,
      this.config.EYE_HEIGHT,
      0 // Camera at z=0, looking toward positive z
    );
    this.camera.lookAt(0, this.config.EYE_HEIGHT, this.config.BACKGROUND_DISTANCE);

    // Create renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(800, 800); // Square viewport - will be resized
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Add lighting
    this.ambientLight = new THREE.AmbientLight(0xffffff, this.config.ambientLightIntensity);
    this.scene.add(this.ambientLight);

    this.directionalLight = new THREE.DirectionalLight(0xffffff, this.config.directionalLightIntensity);
    this.directionalLight.position.set(5, 10, 3);
    this.directionalLight.castShadow = true;

    // Configure shadow camera
    this.directionalLight.shadow.camera.left = -20;
    this.directionalLight.shadow.camera.right = 20;
    this.directionalLight.shadow.camera.top = 20;
    this.directionalLight.shadow.camera.bottom = -20;
    this.directionalLight.shadow.mapSize.width = 2048;
    this.directionalLight.shadow.mapSize.height = 2048;

    this.scene.add(this.directionalLight);

    // Create ground plane for shadows
    const groundGeometry = new THREE.PlaneGeometry(100, 100);
    const groundMaterial = new THREE.ShadowMaterial({ opacity: this.config.shadowOpacity });
    this.groundPlane = new THREE.Mesh(groundGeometry, groundMaterial);
    this.groundPlane.rotation.x = -Math.PI / 2; // Horizontal
    this.groundPlane.position.y = 0; // Ground level
    this.groundPlane.receiveShadow = true;
    this.scene.add(this.groundPlane);
  }

  /**
   * Load and set up the background image
   */
  async loadBackground(imagePath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const loader = new THREE.TextureLoader();
      loader.load(
        imagePath,
        (texture) => {
          this.backgroundTexture = texture;
          this.createBackgroundPlane();
          resolve();
        },
        undefined,
        (error) => reject(error)
      );
    });
  }

  /**
   * Creates the background plane with proper scaling for square viewport
   * CRITICAL: This calculation ensures the background fills the viewport correctly
   */
  private createBackgroundPlane(): void {
    if (!this.backgroundTexture) return;

    // Remove old background if exists
    if (this.backgroundMesh) {
      this.scene.remove(this.backgroundMesh);
    }

    // Calculate visible height at background distance using FOV
    const vFOV = THREE.MathUtils.degToRad(this.config.CAMERA_FOV);
    const visibleHeight = 2 * Math.tan(vFOV / 2) * this.config.BACKGROUND_DISTANCE;

    // For square viewport, visible width = visible height
    const visibleWidth = visibleHeight;

    // Background is 21:9, we need to scale it to fill the square viewport's height
    // while showing a portion of the width
    const bgWidth = visibleHeight * this.config.BACKGROUND_ASPECT;
    const bgHeight = visibleHeight;

    const geometry = new THREE.PlaneGeometry(bgWidth, bgHeight);
    const material = new THREE.MeshBasicMaterial({
      map: this.backgroundTexture,
      side: THREE.FrontSide,
    });

    this.backgroundMesh = new THREE.Mesh(geometry, material);

    // Position background at fixed distance
    // The Y position accounts for horizon ratio
    // Horizon at 1/4 from bottom means it's at 0.25 * bgHeight from bottom edge
    // Bottom edge is at (EYE_HEIGHT - bgHeight/2)
    // So horizon is at: (EYE_HEIGHT - bgHeight/2) + 0.25 * bgHeight
    // = EYE_HEIGHT - bgHeight/2 + bgHeight/4
    // = EYE_HEIGHT - bgHeight/4
    // We want horizon at EYE_HEIGHT, so we adjust:
    const horizonOffsetFromCenter = (0.5 - this.config.HORIZON_RATIO) * bgHeight;

    this.backgroundMesh.position.set(
      this.config.cameraXPosition, // Follows camera X initially
      this.config.EYE_HEIGHT - horizonOffsetFromCenter,
      this.config.BACKGROUND_DISTANCE
    );

    this.scene.add(this.backgroundMesh);
  }

  /**
   * Place a voxel object in the scene using perceived position
   */
  placeObject(placement: ObjectPlacement): PlacedObject {
    const voxelGroup = this.voxelRenderer.createVoxelObject(placement.voxelData);

    // Apply scale if provided
    const scale = placement.scale || 1.0;
    voxelGroup.scale.set(scale, scale, scale);

    // Calculate world position
    // x: left/right is direct
    // y: height above ground
    // z: depth from camera (camera is at z=0, objects go toward positive z)
    voxelGroup.position.set(
      placement.x,
      placement.height,
      placement.depth
    );

    this.scene.add(voxelGroup);

    const placedObject: PlacedObject = {
      mesh: voxelGroup,
      placement: placement,
    };

    this.placedObjects.push(placedObject);
    return placedObject;
  }

  /**
   * Remove a placed object from the scene
   */
  removeObject(placedObject: PlacedObject): void {
    this.scene.remove(placedObject.mesh);
    const index = this.placedObjects.indexOf(placedObject);
    if (index > -1) {
      this.placedObjects.splice(index, 1);
    }
  }

  /**
   * Move camera left/right with parallax effect
   * Objects at different depths will move at different rates
   */
  moveCameraX(deltaX: number): void {
    this.config.cameraXPosition += deltaX;
    this.camera.position.x = this.config.cameraXPosition;

    // Update background position with parallax
    // Background moves slower than camera (parallax effect)
    if (this.backgroundMesh) {
      // Parallax factor: background at far distance moves proportionally less
      // Objects at background distance move with the background
      // Objects closer to camera move more (handled automatically by perspective)
      const parallaxFactor = this.config.BACKGROUND_DISTANCE / (this.config.BACKGROUND_DISTANCE + 1);
      this.backgroundMesh.position.x = this.config.cameraXPosition * parallaxFactor;
    }

    // Update camera look-at to maintain view direction
    this.camera.lookAt(
      this.config.cameraXPosition,
      this.config.EYE_HEIGHT,
      this.config.BACKGROUND_DISTANCE
    );
  }

  /**
   * Set camera X position directly
   */
  setCameraX(x: number): void {
    const delta = x - this.config.cameraXPosition;
    this.moveCameraX(delta);
  }

  /**
   * Update adjustable config parameters
   */
  updateConfig(updates: Partial<Omit<SceneConfig, 'CAMERA_FOV' | 'EYE_HEIGHT' | 'HORIZON_RATIO' | 'BACKGROUND_DISTANCE' | 'VIEWPORT_ASPECT' | 'BACKGROUND_ASPECT'>>): void {
    Object.assign(this.config, updates);

    // Update lighting
    if (updates.ambientLightIntensity !== undefined) {
      this.ambientLight.intensity = this.config.ambientLightIntensity;
    }
    if (updates.directionalLightIntensity !== undefined) {
      this.directionalLight.intensity = this.config.directionalLightIntensity;
    }

    // Update shadow opacity
    if (updates.shadowOpacity !== undefined) {
      (this.groundPlane.material as THREE.ShadowMaterial).opacity = this.config.shadowOpacity;
    }

    // Update voxel size (requires recreating objects)
    if (updates.voxelSize !== undefined) {
      this.voxelRenderer.setVoxelSize(this.config.voxelSize);
      // Note: Existing objects won't update until recreated
    }
  }

  /**
   * Resize the viewport (maintains square aspect ratio)
   */
  resize(size: number): void {
    this.camera.aspect = this.config.VIEWPORT_ASPECT;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(size, size);
  }

  /**
   * Render the scene
   */
  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Animation loop
   */
  animate(): void {
    requestAnimationFrame(() => this.animate());
    this.render();
  }

  /**
   * Get the renderer's DOM element
   */
  getDomElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  /**
   * Get current camera X position
   */
  getCameraX(): number {
    return this.config.cameraXPosition;
  }

  /**
   * Get all placed objects
   */
  getPlacedObjects(): PlacedObject[] {
    return [...this.placedObjects];
  }

  /**
   * Clear all placed objects
   */
  clearObjects(): void {
    for (const obj of this.placedObjects) {
      this.scene.remove(obj.mesh);
    }
    this.placedObjects = [];
  }
}
