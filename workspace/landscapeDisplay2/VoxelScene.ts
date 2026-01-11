import * as THREE from 'three';
import { CameraController } from './CameraController';
import { BackgroundRenderer } from './BackgroundRenderer';
import { ShadowRenderer } from './ShadowRenderer';
import { CoordinateMapper } from './CoordinateMapper';
import { VoxelObject } from './VoxelObject';
import type { VoxelSceneConfig, Voxel, VoxelObjectPlacement } from './types';

export class VoxelScene {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private cameraController: CameraController;
  private backgroundRenderer: BackgroundRenderer;
  private shadowRenderer: ShadowRenderer;
  private coordinateMapper: CoordinateMapper;
  private voxelObjects: Map<string, VoxelObject>;
  private objectPlacements: Map<string, VoxelObjectPlacement>; // Store placement data for pan calculations
  private animationFrameId: number | null = null;
  private config: VoxelSceneConfig;
  private viewportSize: number; // Square viewport size
  private backgroundDepth: number; // Distance to background plane
  private backgroundParallaxFactor: number = 0.15; // Current parallax factor (default 15%)
  private currentPanX: number = 0; // Current camera pan position

  constructor(config: VoxelSceneConfig) {
    this.config = config;
    this.voxelObjects = new Map();
    this.objectPlacements = new Map();
    this.backgroundDepth = config.backgroundDepth ?? 200;

    // Calculate square viewport size (use the smaller dimension)
    const canvasWidth = config.canvasElement.clientWidth;
    const canvasHeight = config.canvasElement.clientHeight;
    this.viewportSize = Math.min(canvasWidth, canvasHeight);

    // Ensure canvas is square
    config.canvasElement.width = this.viewportSize;
    config.canvasElement.height = this.viewportSize;

    // Initialize renderer with antialiasing
    this.renderer = new THREE.WebGLRenderer({
      canvas: config.canvasElement,
      antialias: true,
      alpha: false,
    });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(this.viewportSize, this.viewportSize);

    // Enable shadow mapping
    const enableShadows = config.enableShadows ?? true;
    this.renderer.shadowMap.enabled = enableShadows;
    if (enableShadows) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // Soft shadows
    }

    // Create scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb); // Sky blue fallback

    // Setup camera with square aspect ratio (1:1)
    this.cameraController = new CameraController(
      1.0, // Force square aspect
      config.cameraFOV ?? 50,
      config.cameraHeight ?? 1.7
    );
    this.camera = this.cameraController.getCamera();

    // Setup lighting
    this.setupLighting(config);

    // Initialize subsystems
    this.coordinateMapper = new CoordinateMapper();

    // Calculate horizon position based on horizonRatio from bottom of viewport
    // Use a reference distance (50) for screen-space mapping instead of background depth
    // This ensures the full 0-100% range maps correctly to viewport bounds
    const horizonReferenceDistance = 50; // Reference distance for horizon calculation
    const fovRadians = ((config.cameraFOV ?? 50) * Math.PI) / 180;
    const visibleHeight = 2 * horizonReferenceDistance * Math.tan(fovRadians / 2);
    const horizonRatio = config.horizonRatio ?? 0.333; // Default to 1/3 from bottom
    const cameraHeight = config.cameraHeight ?? 1.7;
    // Horizon: bottom of viewport + (ratio * viewport height)
    // Viewport bottom = cameraHeight - visibleHeight/2
    // Horizon = cameraHeight - visibleHeight/2 + visibleHeight * horizonRatio
    // Simplified: cameraHeight + visibleHeight * (horizonRatio - 0.5)
    const horizonWorldY = cameraHeight + visibleHeight * (horizonRatio - 0.5);
    this.coordinateMapper.setHorizonWorldY(horizonWorldY);

    // Create background renderer with square viewport
    this.backgroundRenderer = new BackgroundRenderer(
      this.scene,
      config.backgroundImage,
      config.cameraHeight ?? 1.7,
      this.camera.fov,
      this.viewportSize,
      this.backgroundDepth
    );

    this.shadowRenderer = new ShadowRenderer(this.scene);

    // Handle window resize
    this.setupResizeHandler();

    // Start render loop
    this.startRenderLoop();
  }

  /**
   * Setup scene lighting
   */
  private setupLighting(config: VoxelSceneConfig): void {
    // Ambient light for overall scene illumination
    const ambientLight = new THREE.AmbientLight(
      0xffffff,
      config.ambientLightIntensity ?? 0.6
    );
    this.scene.add(ambientLight);

    // Directional light from above-front for depth and shadows
    const dirLight = new THREE.DirectionalLight(
      0xffffff,
      config.directionalLightIntensity ?? 0.8
    );
    dirLight.position.set(5, 10, 5);
    dirLight.castShadow = config.enableShadows ?? true;

    // Shadow camera setup for better quality
    if (dirLight.castShadow) {
      dirLight.shadow.camera.left = -50;
      dirLight.shadow.camera.right = 50;
      dirLight.shadow.camera.top = 50;
      dirLight.shadow.camera.bottom = -50;
      dirLight.shadow.camera.near = 0.5;
      dirLight.shadow.camera.far = 100;
      dirLight.shadow.mapSize.width = 2048;
      dirLight.shadow.mapSize.height = 2048;
    }

    this.scene.add(dirLight);
  }

  /**
   * Add a voxel object to the scene
   */
  public addVoxelObject(
    id: string,
    voxels: Voxel[],
    placement: VoxelObjectPlacement
  ): void {
    // Check if object already exists
    if (this.voxelObjects.has(id)) {
      console.warn(`Voxel object with id "${id}" already exists. Removing old one.`);
      this.removeVoxelObject(id);
    }

    // Store placement data for pan calculations
    this.objectPlacements.set(id, { ...placement });

    // Map user parameters to world position
    const worldPos = this.coordinateMapper.toWorldPosition(placement);

    // Apply current pan offset based on object depth
    const panOffset = this.calculateObjectPanOffset(worldPos.z, this.currentPanX);
    worldPos.x += panOffset;

    // Create voxel object
    const voxelObject = new VoxelObject(id, voxels, worldPos, placement.height);

    // Add to scene and tracking
    this.scene.add(voxelObject.getGroup());
    this.voxelObjects.set(id, voxelObject);

    // Register with shadow system
    this.shadowRenderer.addShadowForObject(voxelObject);
  }

  /**
   * Update existing voxel object placement
   */
  public updateVoxelObject(
    id: string,
    placement: VoxelObjectPlacement
  ): void {
    const voxelObject = this.voxelObjects.get(id);
    if (!voxelObject) {
      console.warn(`Voxel object with id "${id}" not found.`);
      return;
    }

    // Update stored placement data
    this.objectPlacements.set(id, { ...placement });

    // Map new parameters to world position
    const worldPos = this.coordinateMapper.toWorldPosition(placement);

    // Apply current pan offset based on object depth
    const panOffset = this.calculateObjectPanOffset(worldPos.z, this.currentPanX);
    worldPos.x += panOffset;

    // Update position
    const group = voxelObject.getGroup();
    group.position.set(worldPos.x, worldPos.y, worldPos.z);

    // Update scale if height changed
    // This is a simplified approach - for full update would need to rebuild
    // For now, just update position and scale if needed
  }

  /**
   * Remove a voxel object from the scene
   */
  public removeVoxelObject(id: string): void {
    const voxelObject = this.voxelObjects.get(id);
    if (voxelObject) {
      this.scene.remove(voxelObject.getGroup());
      this.shadowRenderer.removeShadowForObject(id);
      voxelObject.dispose();
      this.voxelObjects.delete(id);
      this.objectPlacements.delete(id);
    }
  }

  /**
   * Get all voxel object IDs in the scene
   */
  public getVoxelObjectIds(): string[] {
    return Array.from(this.voxelObjects.keys());
  }

  /**
   * Calculate pan offset for an object based on its depth
   * Objects closer to camera (z near 0) move faster, distant objects (z near -backgroundDepth) move slower
   */
  private calculateObjectPanOffset(z: number, cameraPanX: number): number {
    // Calculate depth ratio: 0 at camera (z=0), 1 at background (z=-backgroundDepth)
    const depthRatio = Math.abs(z) / this.backgroundDepth;
    
    // Linear interpolation: objects at z=0 move 100%, objects at background depth move at background speed
    const movementFactor = 1.0 - (depthRatio * (1.0 - this.backgroundParallaxFactor));
    
    return cameraPanX * movementFactor;
  }

  /**
   * Update all object positions based on current pan
   */
  private updateObjectPositions(): void {
    this.voxelObjects.forEach((voxelObject, id) => {
      const placement = this.objectPlacements.get(id);
      if (!placement) return;

      // Get base world position from placement
      const baseWorldPos = this.coordinateMapper.toWorldPosition(placement);
      
      // Calculate pan offset based on object's z depth
      const panOffset = this.calculateObjectPanOffset(baseWorldPos.z, this.currentPanX);
      
      // Update x position: base_x + pan_offset
      const group = voxelObject.getGroup();
      group.position.x = baseWorldPos.x + panOffset;
    });
  }

  /**
   * Pan camera to absolute horizontal position
   * Creates parallax effect - closer objects move more than distant background
   */
  public setPan(x: number): void {
    this.currentPanX = x;
    this.cameraController.setPanPosition(x);
    this.backgroundRenderer.updatePan(x);
    this.updateObjectPositions();
  }

  /**
   * Pan camera by relative offset
   */
  public panBy(deltaX: number): void {
    this.cameraController.panBy(deltaX);
    this.currentPanX = this.cameraController.getPanPosition();
    this.backgroundRenderer.updatePan(this.currentPanX);
    this.updateObjectPositions();
  }

  /**
   * Get current camera pan position
   */
  public getPan(): number {
    return this.cameraController.getPanPosition();
  }

  /**
   * Reset camera to center position
   */
  public resetPan(): void {
    this.currentPanX = 0;
    this.cameraController.resetPan();
    this.backgroundRenderer.updatePan(0);
    this.updateObjectPositions();
  }

  /**
   * Set parallax factor for background scrolling
   * @param factor 0.0 to 1.0 (0% to 100% speed relative to camera)
   */
  public setParallaxFactor(factor: number): void {
    this.backgroundParallaxFactor = factor;
    this.backgroundRenderer.setParallaxFactor(factor);
    // Reapply current pan with new factor
    this.currentPanX = this.cameraController.getPanPosition();
    this.backgroundRenderer.updatePan(this.currentPanX);
    // Update object positions with new parallax factor
    this.updateObjectPositions();
  }

  /**
   * Update horizon ratio and reposition all objects
   * @param ratio 0.0 to 1.0 (0 = bottom of viewport, 1 = top, default: 0.333 = 1/3 from bottom)
   */
  public setHorizonRatio(ratio: number): void {
    // Use reference distance (50) for screen-space mapping to ensure full 0-100% range works
    const horizonReferenceDistance = 50;
    const fovRadians = ((this.config.cameraFOV ?? 50) * Math.PI) / 180;
    const visibleHeight = 2 * horizonReferenceDistance * Math.tan(fovRadians / 2);
    const cameraHeight = this.config.cameraHeight ?? 1.7;
    const newHorizonWorldY = cameraHeight + visibleHeight * (ratio - 0.5);
    
    // Get old horizon position (access private field via type assertion)
    const oldHorizonWorldY = (this.coordinateMapper as any).horizonWorldY;
    const horizonDelta = newHorizonWorldY - oldHorizonWorldY;
    
    // Update coordinate mapper
    this.coordinateMapper.setHorizonWorldY(newHorizonWorldY);
    
    // Reposition all existing objects by the same delta (preserving their verticalHeight offsets)
    this.voxelObjects.forEach((voxelObject) => {
      const group = voxelObject.getGroup();
      group.position.y += horizonDelta;
    });
  }

  /**
   * Setup window resize handler
   */
  private setupResizeHandler(): void {
    const onResize = () => {
      // Recalculate square viewport size
      const canvasWidth = this.config.canvasElement.clientWidth;
      const canvasHeight = this.config.canvasElement.clientHeight;
      this.viewportSize = Math.min(canvasWidth, canvasHeight);

      // Update canvas dimensions
      this.config.canvasElement.width = this.viewportSize;
      this.config.canvasElement.height = this.viewportSize;

      // Update renderer and camera (always maintain square aspect)
      this.renderer.setSize(this.viewportSize, this.viewportSize);
      this.cameraController.updateAspect(1.0);
    };

    window.addEventListener('resize', onResize);
  }

  /**
   * Start the render loop
   */
  private startRenderLoop(): void {
    const render = () => {
      this.animationFrameId = requestAnimationFrame(render);
      this.renderer.render(this.scene, this.camera);
    };
    render();
  }

  /**
   * Stop the render loop and clean up all resources
   */
  public dispose(): void {
    // Stop render loop
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    // Cleanup all voxel objects
    this.voxelObjects.forEach((obj) => obj.dispose());
    this.voxelObjects.clear();

    // Cleanup subsystems
    this.backgroundRenderer.dispose();
    this.shadowRenderer.dispose();

    // Cleanup renderer
    this.renderer.dispose();
  }
}
