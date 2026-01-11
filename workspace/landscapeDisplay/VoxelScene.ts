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
  private animationFrameId: number | null = null;
  private config: VoxelSceneConfig;

  constructor(config: VoxelSceneConfig) {
    this.config = config;
    this.voxelObjects = new Map();

    // Initialize renderer with antialiasing
    this.renderer = new THREE.WebGLRenderer({
      canvas: config.canvasElement,
      antialias: true,
      alpha: false,
    });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(
      config.canvasElement.clientWidth,
      config.canvasElement.clientHeight
    );

    // Enable shadow mapping
    const enableShadows = config.enableShadows ?? true;
    this.renderer.shadowMap.enabled = enableShadows;
    if (enableShadows) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // Soft shadows
    }

    // Create scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb); // Sky blue fallback

    // Setup camera with human-eye perspective
    const aspect =
      config.canvasElement.clientWidth / config.canvasElement.clientHeight;
    this.cameraController = new CameraController(
      aspect,
      config.cameraFOV ?? 50,
      config.cameraHeight ?? 1.7
    );
    this.camera = this.cameraController.getCamera();

    // Setup lighting
    this.setupLighting(config);

    // Initialize subsystems
    this.coordinateMapper = new CoordinateMapper();

    this.backgroundRenderer = new BackgroundRenderer(
      this.scene,
      config.backgroundImage,
      config.horizonRatio ?? 1 / 3,
      config.cameraHeight ?? 1.7,
      this.camera.fov,
      this.camera.aspect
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

    // Map user parameters to world position
    const worldPos = this.coordinateMapper.toWorldPosition(placement);

    // Create voxel object
    const voxelObject = new VoxelObject(id, voxels, worldPos, placement.height);

    // Add to scene and tracking
    this.scene.add(voxelObject.getGroup());
    this.voxelObjects.set(id, voxelObject);

    // Register with shadow system
    this.shadowRenderer.addShadowForObject(voxelObject);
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
    }
  }

  /**
   * Get all voxel object IDs in the scene
   */
  public getVoxelObjectIds(): string[] {
    return Array.from(this.voxelObjects.keys());
  }

  /**
   * Pan camera to absolute horizontal position
   * Creates parallax effect - closer objects move more than distant background
   */
  public setCameraPan(x: number): void {
    this.cameraController.setPanPosition(x);
    this.backgroundRenderer.updatePan(x);
  }

  /**
   * Pan camera by relative offset
   */
  public panCameraBy(deltaX: number): void {
    this.cameraController.panBy(deltaX);
    const currentPan = this.cameraController.getPanPosition();
    this.backgroundRenderer.updatePan(currentPan);
  }

  /**
   * Get current camera pan position
   */
  public getCameraPan(): number {
    return this.cameraController.getPanPosition();
  }

  /**
   * Reset camera to center position
   */
  public resetCameraPan(): void {
    this.cameraController.resetPan();
    this.backgroundRenderer.updatePan(0);
  }

  /**
   * Setup window resize handler
   */
  private setupResizeHandler(): void {
    const onResize = () => {
      const width = this.config.canvasElement.clientWidth;
      const height = this.config.canvasElement.clientHeight;
      // Also update canvas internal dimensions
      this.config.canvasElement.width = width;
      this.config.canvasElement.height = height;

      const aspect = width / height;
      this.cameraController.updateAspect(aspect);
      this.renderer.setSize(width, height);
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
