import * as THREE from 'three';
import type { CalibratedSceneConfig, Voxel } from './types';

export class CalibratedScene {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private backgroundMesh: THREE.Mesh;
  private shadowPlane: THREE.Mesh;
  private voxelObjects: Map<string, THREE.Group>;
  private maxScrollX: number = 0;
  private config: CalibratedSceneConfig;
  private objectCounter: number = 0;

  constructor(config: CalibratedSceneConfig, canvas: HTMLCanvasElement) {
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
    
    // Setup camera (must be before background setup)
    this.setupCamera();
    
    // Setup lighting
    this.setupLighting();
    
    // Setup background
    this.setupBackground();
    
    // Setup shadow catcher
    this.setupShadowCatcher();
  }

  private setupCamera(): void {
    const aspect = this.renderer.domElement.width / this.renderer.domElement.height;
    
    this.camera = new THREE.PerspectiveCamera(this.config.fov, aspect, 0.1, 10000);
    
    // Camera at real-world height, looking perfectly parallel to ground
    this.camera.position.set(0, this.config.cameraHeightMeters, 0);
    this.camera.rotation.set(0, 0, 0); // Zero rotation - perfectly parallel to ground
    
    // Apply lens shift to lock horizon at 25%
    this.updateProjectionOffset();
  }

  private updateProjectionOffset(): void {
    const canvas = this.renderer.domElement;
    const horizonPercent = this.config.horizonPercent ?? 0.25;
    
    // Calculate full view height needed
    // If horizon is at 50% (center), we see full height
    // To move horizon to 25%, we need to extend the view upward
    const fullViewHeight = canvas.height / (1 - 2 * horizonPercent);
    const fullViewWidth = fullViewHeight * (canvas.width / canvas.height);
    
    // Calculate vertical offset to shift horizon to 25%
    // offsetY moves the viewport window down in the full view
    const offsetY = fullViewHeight * (0.5 - horizonPercent);
    
    // Apply the view offset (lens shift)
    this.camera.setViewOffset(
      fullViewWidth,
      fullViewHeight,
      0,
      offsetY,
      canvas.width,
      canvas.height
    );
  }

  private setupLighting(): void {
    const ambientIntensity = this.config.ambientLightIntensity ?? 0.5;
    const ambientLight = new THREE.AmbientLight(0xffffff, ambientIntensity);
    this.scene.add(ambientLight);

    const dirIntensity = this.config.directionalLightIntensity ?? 1.2;
    const dirLight = new THREE.DirectionalLight(0xffffff, dirIntensity);
    dirLight.position.set(10, 20, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.left = -20;
    dirLight.shadow.camera.right = 20;
    dirLight.shadow.camera.top = 20;
    dirLight.shadow.camera.bottom = -20;
    this.scene.add(dirLight);
  }

  private setupBackground(): void {
    const textureLoader = new THREE.TextureLoader();
    const bgTexture = textureLoader.load(this.config.backgroundImage);
    bgTexture.colorSpace = THREE.SRGBColorSpace;

    const bgGeometry = new THREE.PlaneGeometry(1, 1);
    const bgMaterial = new THREE.MeshBasicMaterial({ 
      map: bgTexture, 
      depthTest: false 
    });
    this.backgroundMesh = new THREE.Mesh(bgGeometry, bgMaterial);
    this.backgroundMesh.renderOrder = -1;
    this.scene.add(this.backgroundMesh);

    // Initial background scale calculation
    this.updateBackgroundScale();
  }

  private setupShadowCatcher(): void {
    const shadowOpacity = this.config.shadowOpacity ?? 0.4;
    const planeGeometry = new THREE.PlaneGeometry(500, 500);
    const planeMaterial = new THREE.ShadowMaterial({ 
      opacity: shadowOpacity,
      color: 0x000000 
    });
    this.shadowPlane = new THREE.Mesh(planeGeometry, planeMaterial);
    this.shadowPlane.rotation.x = -Math.PI / 2;
    this.shadowPlane.position.y = 0;
    this.shadowPlane.receiveShadow = true;
    this.scene.add(this.shadowPlane);
  }

  private getFrustumWidthAtDepth(z: number): number {
    const dist = Math.abs(z - this.camera.position.z);
    const vFOV = THREE.MathUtils.degToRad(this.camera.fov);
    const visibleHeight = 2 * Math.tan(vFOV / 2) * dist;
    return visibleHeight * this.camera.aspect;
  }

  private getFrustumBoundsAtDepth(z: number): { top: number, bottom: number } {
    const dist = Math.abs(z - this.camera.position.z);
    const vFOV = THREE.MathUtils.degToRad(this.camera.fov);
    const fullFrustumHeight = 2 * Math.tan(vFOV / 2) * dist;
    
    // Account for lens shift offset
    const horizonPercent = this.config.horizonPercent ?? 0.25;
    const canvas = this.renderer.domElement;
    const fullViewHeight = canvas.height / (1 - 2 * horizonPercent);
    const offsetY = fullViewHeight * (0.5 - horizonPercent);
    
    // Convert pixel offset to world space offset
    const offsetYInMeters = (offsetY / fullViewHeight) * fullFrustumHeight;
    
    const cameraY = this.camera.position.y;
    return {
      top: cameraY + (fullFrustumHeight / 2) - offsetYInMeters,
      bottom: cameraY - (fullFrustumHeight / 2) - offsetYInMeters
    };
  }

  private updateBackgroundScale(): void {
    const bgZ = -this.config.backgroundDistance; // Negative Z = forward
    
    this.backgroundMesh.position.z = bgZ;
    this.backgroundMesh.position.x = 0;

    // Get frustum bounds at background distance (accounting for lens shift)
    const bounds = this.getFrustumBoundsAtDepth(bgZ);
    const frustumHeight = bounds.top - bounds.bottom;
    
    // 21:9 Aspect Ratio calculation
    const imgAspect = 21 / 9;
    const frustumWidth = frustumHeight * imgAspect;
    
    // Scale geometry to fill frustum
    this.backgroundMesh.scale.set(frustumWidth, frustumHeight, 1);
    
    // Position background so it fills the frustum bounds
    this.backgroundMesh.position.y = (bounds.top + bounds.bottom) / 2;

    // Calculate max scroll X after background is scaled
    this.calculateMaxScrollX();
  }

  private calculateMaxScrollX(): void {
    // Get background physical width
    const backgroundPhysicalWidth = this.backgroundMesh.scale.x;
    
    // Calculate camera view width at background depth
    const cameraViewWidth = this.getFrustumWidthAtDepth(this.backgroundMesh.position.z);
    
    // Calculate max scroll: (BackgroundPhysicalWidth / 2) - (CameraViewWidthAtBackgroundDepth / 2)
    this.maxScrollX = (backgroundPhysicalWidth / 2) - (cameraViewWidth / 2);
  }

  public addVoxelObject(voxelData: Voxel[], x: number, distance: number): string {
    const objectId = `voxel-object-${this.objectCounter++}`;
    const group = new THREE.Group();
    
    // Use direct meter positioning (1:1 mapping)
    // distance is real-world distance (negative Z = forward)
    // Y is always 0 (on the floor)
    group.position.set(x, 0, -distance);

    // Create voxel meshes
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    
    voxelData.forEach(voxel => {
      const material = new THREE.MeshStandardMaterial({ color: voxel.c });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(voxel.x, voxel.y, voxel.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    });

    this.scene.add(group);
    this.voxelObjects.set(objectId, group);
    
    return objectId;
  }

  public setCameraPosition(x: number): void {
    // Clamp X position to prevent scrolling past background edges
    x = Math.max(-this.maxScrollX, Math.min(x, this.maxScrollX));
    this.camera.position.x = x;
  }

  public setCameraHeight(height: number): void {
    this.camera.position.y = height;
    // Recalculate background scale when height changes
    this.updateBackgroundScale();
  }

  public setFOV(fov: number): void {
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    // Recalculate projection offset and background scale
    this.updateProjectionOffset();
    this.updateBackgroundScale();
  }

  public getVoxelObject(objectId: string): THREE.Group | undefined {
    return this.voxelObjects.get(objectId);
  }

  public removeVoxelObject(objectId: string): void {
    const group = this.voxelObjects.get(objectId);
    if (group) {
      group.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (Array.isArray(object.material)) {
            object.material.forEach(mat => mat.dispose());
          } else {
            object.material.dispose();
          }
        }
      });
      this.scene.remove(group);
      this.voxelObjects.delete(objectId);
    }
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    // Dispose of all resources
    this.voxelObjects.forEach(group => {
      group.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (Array.isArray(object.material)) {
            object.material.forEach(mat => mat.dispose());
          } else {
            object.material.dispose();
          }
        }
      });
      this.scene.remove(group);
    });
    this.voxelObjects.clear();

    if (this.backgroundMesh) {
      const material = this.backgroundMesh.material as THREE.MeshBasicMaterial;
      if (material.map) {
        material.map.dispose();
      }
      material.dispose();
      this.backgroundMesh.geometry.dispose();
    }

    if (this.shadowPlane) {
      const material = this.shadowPlane.material as THREE.ShadowMaterial;
      material.dispose();
      this.shadowPlane.geometry.dispose();
    }

    this.renderer.dispose();
  }
}
