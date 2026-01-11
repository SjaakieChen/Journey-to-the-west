import * as THREE from 'three';
import { LandscapeConfig } from './types';

export class LandscapeScene {
    private scene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;
    private renderer: THREE.WebGLRenderer;
    private config: LandscapeConfig;

    // Elements
    private bgPlane: THREE.Mesh | null = null;
    private sunLight: THREE.DirectionalLight;
    
    // Limits for viewer movement
    private maxViewerX: number = 0;

    constructor(config: LandscapeConfig) {
        this.config = config;
        this.init();
    }

    private init() {
        const container = document.getElementById(this.config.containerId);
        if (!container) throw new Error(`Element ${this.config.containerId} not found`);

        // 1. Setup Scene
        this.scene = new THREE.Scene();

        // 2. Setup Camera
        // FOV 45 is standard for human eye perception in games
        this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, this.config.backgroundDistance + 50);
        this.camera.position.set(0, this.config.humanHeight, 0);

        // 3. Setup Renderer (Square View)
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(this.config.viewWindowSize, this.config.viewWindowSize);
        // Important for 2.5D blending:
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; 
        
        // CSS handling to keep it centered
        container.style.display = 'flex';
        container.style.justifyContent = 'center';
        container.style.alignItems = 'center';
        container.appendChild(this.renderer.domElement);

        // 4. Build World
        this.setupLights();
        this.setupEnvironment();

        // 5. Start Loop
        this.animate();
    }

    private setupLights() {
        // Ambient light ensures shadows aren't pitch black
        const ambient = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambient);

        // The Sun
        this.sunLight = new THREE.DirectionalLight(0xffffff, 1.0);
        this.sunLight.position.set(50, 100, 50); // Default, can be changed via GUI
        this.sunLight.castShadow = true;

        // SHADOW TUNING FOR 2.5D
        // Since we have a deep view (200m), we need a large shadow map
        this.sunLight.shadow.mapSize.width = 4096;
        this.sunLight.shadow.mapSize.height = 4096;
        
        // The shadow camera frustum needs to cover the objects
        // We assume objects are between Z=0 and Z=200
        const d = 150; 
        this.sunLight.shadow.camera.left = -d;
        this.sunLight.shadow.camera.right = d;
        this.sunLight.shadow.camera.top = d;
        this.sunLight.shadow.camera.bottom = -d;
        this.sunLight.shadow.camera.near = 0.5;
        this.sunLight.shadow.camera.far = 300;
        this.sunLight.shadow.bias = -0.0005;

        this.scene.add(this.sunLight);
    }

    private setupEnvironment() {
        // A. Shadow Floor (The "Ground" catcher)
        // It needs to be huge to catch shadows from objects placed near the 200m mark
        // We use ShadowMaterial so it is transparent but renders the shadow
        const floorGeo = new THREE.PlaneGeometry(1000, 1000); 
        floorGeo.rotateX(-Math.PI / 2);
        
        const floorMat = new THREE.ShadowMaterial({ opacity: 0.3, color: 0x000000 });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.position.y = 0;
        floor.receiveShadow = true;
        this.scene.add(floor);

        // B. Background Image
        const loader = new THREE.TextureLoader();
        loader.load(this.config.backgroundUrl, (texture) => {
            texture.colorSpace = THREE.SRGBColorSpace;
            
            // 1. Calculate Physical Dimensions of the Background Plane
            // We need it to fill the vertical FOV exactly at distance = 200m
            const vFOV = THREE.MathUtils.degToRad(this.camera.fov);
            const dist = this.config.backgroundDistance;
            
            // Height = 2 * dist * tan(fov/2)
            const visibleHeight = 2 * dist * Math.tan(vFOV / 2);
            
            // Image is 21:9 ratio
            const bgAspectRatio = 21 / 9; 
            const bgWidth = visibleHeight * bgAspectRatio;

            const geometry = new THREE.PlaneGeometry(bgWidth, visibleHeight);
            const material = new THREE.MeshBasicMaterial({ map: texture, depthWrite: false });
            this.bgPlane = new THREE.Mesh(geometry, material);

            // 2. Position the Plane
            this.bgPlane.position.z = -dist;

            // 3. Align Horizon
            // Image Horizon is at 0.25 (1/4th from bottom).
            // World Horizon is at Camera Height (1.7m).
            // Math: PlaneY = CamHeight + (HorizonRatio * PlaneHeight)
            // Note: HorizonRatio here is the offset from center.
            // Center is 0. Bottom is -0.5. Horizon is at -0.5 + 0.25 = -0.25 relative to height.
            // We need that -0.25 point to align with 1.7m.
            // CenterY + (-0.25 * H) = 1.7
            // CenterY = 1.7 + 0.25 * H
            
            this.bgPlane.position.y = this.config.humanHeight + (0.25 * visibleHeight);
            
            this.scene.add(this.bgPlane);

            // 4. Calculate Limits for Viewer Movement (Parallax clamping)
            // View Window is square (Aspect 1).
            // Visible width at depth = visibleHeight * 1.
            // Background width = visibleHeight * 2.33.
            // Slack = bgWidth - visibleHeight.
            this.maxViewerX = (bgWidth - visibleHeight) / 2;
        });
    }

    /**
     * Add a Voxel Object to the scene.
     * @param object3D The Mesh Group
     * @param x Lateral position in meters (Left is negative, Right is positive)
     * @param zDepth Distance FROM viewer in meters (Positive value = meters away)
     * @param yHeight Optional vertical offset (0 is ground)
     */
    public placeObject(object3D: THREE.Object3D, x: number, zDepth: number, yHeight: number = 0) {
        // Convert "Depth from view" to ThreeJS Z coordinate
        // View is at 0, looking at -Z.
        // So 50m depth = Z: -50
        object3D.position.set(x, yHeight, -zDepth);
        this.scene.add(object3D);
    }

    /**
     * Move the viewer left/right. 
     * Handles clamping to prevent seeing past background edges.
     */
    public setViewerPosition(xInMeters: number) {
        if (!this.bgPlane) return; // Not loaded yet
        
        // Clamp to prevent overshoot
        const clampedX = Math.max(-this.maxViewerX, Math.min(this.maxViewerX, xInMeters));
        this.camera.position.x = clampedX;
    }

    public setSunPosition(azimuthDeg: number, elevationDeg: number) {
        const r = 200;
        const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
        const theta = THREE.MathUtils.degToRad(azimuthDeg);

        this.sunLight.position.set(
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.cos(phi),
            r * Math.sin(phi) * Math.sin(theta)
        );
    }

    private animate = () => {
        requestAnimationFrame(this.animate);
        this.renderer.render(this.scene, this.camera);
    }
}
