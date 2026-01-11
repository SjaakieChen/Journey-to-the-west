import * as THREE from 'three';
import type { ParallaxSceneConfig, Voxel } from './types';

export class ParallaxScene {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private backgroundMesh: THREE.Mesh;
  private shadowPlane: THREE.Mesh;
  private voxelObjects: Map<string, THREE.Group>;
  private maxScrollX: number = 0;
  private config: ParallaxSceneConfig;
  private objectCounter: number = 0;

  constructor(config: ParallaxSceneConfig, canvas: HTMLCanvasElement) {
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
    this.setupCamera();
    
    // Setup lighting
    this.setupLighting();
    
    // Setup background
    this.setupBackground();
    
    // Setup shadow catcher
    this.setupShadowCatcher();
  }

  private setupCamera(): void {
    const fov = this.config.cameraFOV ?? 35;
    const aspect = this.renderer.domElement.width / this.renderer.domElement.height;
    
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 1000);
    const cameraHeight = this.config.cameraHeight ?? 8;
    this.camera.position.set(0, cameraHeight, this.config.cameraDepth);
    
    // Calculate lookAt Y to align floor (Y=0) with 25% from bottom
    // Calculate Distance to the Object Plane (Z=0)
    const distanceToZero = this.camera.position.z - 0;
    
    // Calculate "Visible Height" at that distance
    const vFOV = THREE.MathUtils.degToRad(this.camera.fov);
    const visibleHeight = 2 * Math.tan(vFOV / 2) * Math.abs(distanceToZero);
    
    // Calculate the Magic Offset: center should be 1/4 height above the floor
    const centerOffset = visibleHeight * 0.25;
    
    this.camera.lookAt(0, centerOffset, 0);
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

  private updateBackgroundScale(): void {
    const bgZ = this.config.backgroundDepth;
    const bgVerticalOffset = this.config.backgroundVerticalOffset ?? 0;
    
    this.backgroundMesh.position.z = bgZ;
    this.backgroundMesh.position.y = bgVerticalOffset;

    // Calculate frustum height at the background's distance
    const dist = this.camera.position.z - this.backgroundMesh.position.z;
    const vFOV = THREE.MathUtils.degToRad(this.camera.fov);
    const visibleHeight = 2 * Math.tan(vFOV / 2) * Math.abs(dist);
    
    // 21:9 Aspect Ratio calculation
    const imgAspect = 21 / 9;
    
    // Scale geometry
    this.backgroundMesh.scale.set(visibleHeight * imgAspect, visibleHeight, 1);

    // Calculate max scroll X after background is scaled
    this.calculateMaxScrollX();
  }

  private calculateMaxScrollX(): void {
    // Get background physical width
    const backgroundPhysicalWidth = this.backgroundMesh.scale.x;
    
    // Calculate camera view width at background depth
    const dist = this.camera.position.z - this.backgroundMesh.position.z;
    const vFOV = THREE.MathUtils.degToRad(this.camera.fov);
    const visibleHeight = 2 * Math.tan(vFOV / 2) * Math.abs(dist);
    const cameraViewWidth = visibleHeight * this.camera.aspect;
    
    // Calculate max scroll: (BackgroundPhysicalWidth / 2) - (CameraViewWidthAtBackgroundDepth / 2)
    this.maxScrollX = (backgroundPhysicalWidth / 2) - (cameraViewWidth / 2);
  }

  public addVoxelObject(voxelData: Voxel[], x: number, depth?: number, height?: number): string {
    const objectId = `voxel-object-${this.objectCounter++}`;
    const group = new THREE.Group();
    
    // Use direct meter positioning (1:1 mapping)
    const worldX = x;
    const worldY = height ?? this.config.perceivedHeight;
    const worldZ = depth ?? this.config.perceivedDepth;
    
    group.position.set(worldX, worldY, worldZ);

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

  public setCameraPosition(x: number, y?: number, z?: number): void {
    // Clamp X position to prevent scrolling past background edges
    x = Math.max(-this.maxScrollX, Math.min(x, this.maxScrollX));
    
    // 1. Update Camera Position
    this.camera.position.x = x;
    if (y !== undefined) {
      this.camera.position.y = y;
    }
    if (z !== undefined) {
      this.camera.position.z = z;
      // Recalculate background scale if camera Z changed
      this.updateBackgroundScale();
    }

    // 2. Calculate Distance to the Object Plane (Z=0)
    // We assume your objects are always placed at Z=0 world space
    const distanceToZero = this.camera.position.z - 0;

    // 3. Calculate "Visible Height" at that distance
    // This tells us how many vertical meters the camera sees at the depth of the object
    const vFOV = THREE.MathUtils.degToRad(this.camera.fov);
    const visibleHeight = 2 * Math.tan(vFOV / 2) * Math.abs(distanceToZero);

    // 4. Calculate the Magic Offset
    // We want Y=0 (the floor) to be at the bottom 1/4 of the screen.
    // The center of the screen is at 1/2 height.
    // So the center is 1/4 height ABOVE the floor.
    const centerOffset = visibleHeight * 0.25;

    // 5. Look at the calculated point
    // This forces the center of the camera view to be exactly 1/4 screen-height above the floor.
    this.camera.lookAt(x, centerOffset, 0);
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
