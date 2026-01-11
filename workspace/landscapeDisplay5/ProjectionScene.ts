import * as THREE from 'three';
import { CameraSetup } from './CameraSetup';
import { BackgroundRenderer } from './BackgroundRenderer';
import { ShadowRenderer } from './ShadowRenderer';
import { LightingSetup } from './LightingSetup';
import { VoxelObject } from './VoxelObject';
import type { ProjectionSceneConfig, VoxelSpawnParams, Voxel } from './types';

export class ProjectionScene {
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private camera: CameraSetup;
  private backgroundRenderer: BackgroundRenderer;
  private shadowRenderer: ShadowRenderer;
  private lightingSetup: LightingSetup;
  private voxelObjects: Map<string, VoxelObject>;
  private config: ProjectionSceneConfig;
  private objectCounter: number = 0;

  constructor(config: ProjectionSceneConfig, canvas: HTMLCanvasElement) {
    this.config = config;
    this.voxelObjects = new Map();

    // Setup renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      canvas: canvas,
      alpha: false
    });
    this.renderer.setSize(canvas.width, canvas.height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Setup scene
    this.scene = new THREE.Scene();

    // Setup camera
    const aspect = canvas.width / canvas.height;
    const fov = config.fov ?? 45;
    const camHeight = config.camHeight ?? 1.7;
    const horizonPct = config.bgHorizonPct ?? 0.25;
    this.camera = new CameraSetup(
      aspect,
      fov,
      camHeight,
      horizonPct,
      canvas.width,
      canvas.height
    );

    // Setup lighting (must be before shadow renderer)
    const ambientIntensity = config.ambientLightIntensity ?? 0.6;
    const directionalIntensity = config.directionalLightIntensity ?? 1.5;
    this.lightingSetup = new LightingSetup(this.scene, ambientIntensity, directionalIntensity);

    // Setup shadow renderer
    const shadowOpacity = config.shadowOpacity ?? 0.5;
    this.shadowRenderer = new ShadowRenderer(this.scene, shadowOpacity);

    // Setup background renderer
    this.backgroundRenderer = new BackgroundRenderer(this.scene, this.camera, config);
    this.backgroundRenderer.loadTexture(config.backgroundImage);
  }

  /**
   * Add a voxel tree/object to the scene (simple tree mode)
   * @param params Spawn parameters (x, zDepth, heightScale)
   * @returns Object ID for later reference
   */
  public addVoxelTree(params: VoxelSpawnParams): string {
    const objectId = `voxel-object-${this.objectCounter++}`;
    const voxelObject = new VoxelObject(objectId, {
      x: params.x,
      zDepth: params.zDepth,
      heightScale: params.heightScale ?? 1.0
    });

    this.scene.add(voxelObject.getGroup());
    this.voxelObjects.set(objectId, voxelObject);

    return objectId;
  }

  /**
   * Add a voxel object from voxel data array to the scene
   * @param voxelData Array of voxel data
   * @param x Horizontal position (negative = left, positive = right)
   * @param zDepth Depth/distance from camera in meters (positive number)
   * @param heightScale Optional height scale multiplier (default: 1.0)
   * @returns Object ID for later reference
   */
  public addVoxelObject(voxelData: Voxel[], x: number, zDepth: number, heightScale?: number): string {
    const objectId = `voxel-object-${this.objectCounter++}`;
    const voxelObject = new VoxelObject(objectId, voxelData, x, zDepth, heightScale ?? 1.0);

    this.scene.add(voxelObject.getGroup());
    this.voxelObjects.set(objectId, voxelObject);

    return objectId;
  }

  /**
   * Move camera horizontally (X axis)
   */
  public setCameraX(x: number): void {
    this.camera.setCameraPosition(x);
    // Optional: update background position for parallax
    this.backgroundRenderer.updatePosition(x);
  }

  /**
   * Get voxel object by ID
   */
  public getVoxelObject(objectId: string): THREE.Group | undefined {
    const voxelObject = this.voxelObjects.get(objectId);
    return voxelObject ? voxelObject.getGroup() : undefined;
  }

  /**
   * Remove voxel object from scene
   */
  public removeVoxelObject(objectId: string): void {
    const voxelObject = this.voxelObjects.get(objectId);
    if (voxelObject) {
      this.scene.remove(voxelObject.getGroup());
      voxelObject.dispose();
      this.voxelObjects.delete(objectId);
    }
  }

  /**
   * Render the scene
   */
  public render(): void {
    this.renderer.render(this.scene, this.camera.getCamera());
  }

  /**
   * Update renderer size (for window resize)
   */
  public setSize(width: number, height: number): void {
    this.renderer.setSize(width, height);
    const aspect = width / height;
    // Update both aspect and projection offset
    this.camera.updateAspect(aspect);
    this.camera.setProjectionOffset(width, height);
  }

  /**
   * Clean up all resources
   */
  public dispose(): void {
    // Dispose voxel objects
    this.voxelObjects.forEach((voxelObject) => {
      this.scene.remove(voxelObject.getGroup());
      voxelObject.dispose();
    });
    this.voxelObjects.clear();

    // Dispose subsystems
    this.backgroundRenderer.dispose();
    this.shadowRenderer.dispose();
    this.lightingSetup.dispose();

    // Dispose renderer
    this.renderer.dispose();
  }
}
