import { SceneManager } from './SceneManager';
import type { SceneConfig, ObjectPlacement } from './types';

// Import example voxel data
import { exampleVoxelData } from './example-voxel-data';

/**
 * CRITICAL PARAMETERS - DO NOT CHANGE
 * Changing these will break the perspective and parallax system
 */
const CRITICAL_CONFIG = {
  CAMERA_FOV: 50,              // Field of view - affects perspective
  EYE_HEIGHT: 1.7,             // Human eye height in meters
  HORIZON_RATIO: 0.25,         // Horizon at 1/4 from bottom
  BACKGROUND_DISTANCE: 200,    // Background plane distance (meters)
  VIEWPORT_ASPECT: 1.0,        // Square viewport (1:1)
  BACKGROUND_ASPECT: 21 / 9,   // 21:9 aspect ratio
} as const;

/**
 * ADJUSTABLE PARAMETERS
 * These can be freely modified
 */
const ADJUSTABLE_CONFIG = {
  cameraXPosition: 0,
  voxelSize: 0.05,
  shadowOpacity: 0.3,
  ambientLightIntensity: 0.6,
  directionalLightIntensity: 0.8,
};

// Combine configs
const config: SceneConfig = {
  ...CRITICAL_CONFIG,
  ...ADJUSTABLE_CONFIG,
};

// Global scene manager
let sceneManager: SceneManager;

/**
 * Initialize the demo
 */
export async function initDemo() {
  const container = document.getElementById('viewport-container');
  if (!container) {
    throw new Error('Container element not found');
  }

  // Create scene manager
  sceneManager = new SceneManager(container, config);

  // Load background image
  try {
    await sceneManager.loadBackground('../artAssets/landscape2.png');
    console.log('Background loaded successfully');
  } catch (error) {
    console.error('Failed to load background:', error);
  }

  // Place example objects at different depths and positions
  placeExampleObjects();

  // Set up controls
  setupControls();

  // Set initial viewport size
  resizeViewport(600);

  // Start animation loop
  sceneManager.animate();

  console.log('Demo initialized successfully');
  console.log('Use arrow keys ← → to move camera');
  console.log('Adjust parameters in the control panel');
}

/**
 * Place example voxel objects in the scene
 */
function placeExampleObjects() {
  // Object 1: Close to camera, on the left
  const placement1: ObjectPlacement = {
    voxelData: exampleVoxelData,
    x: -5,           // 5 meters to the left
    height: 0,       // On the ground (0 meters above ground)
    depth: 10,       // 10 meters from camera
    scale: 1.0,
  };
  sceneManager.placeObject(placement1);

  // Object 2: Medium distance, center
  const placement2: ObjectPlacement = {
    voxelData: exampleVoxelData,
    x: 0,            // Centered
    height: 0,       // On the ground (0 meters above ground)
    depth: 50,       // 50 meters from camera
    scale: 3.0,      // Larger to compensate for distance
  };
  sceneManager.placeObject(placement2);

  // Object 3: Far distance, on the right
  const placement3: ObjectPlacement = {
    voxelData: exampleVoxelData,
    x: 10,           // 10 meters to the right
    height: 0,       // On the ground (0 meters above ground)
    depth: 100,      // 100 meters from camera
    scale: 6.0,      // Much larger to compensate for distance
  };
  sceneManager.placeObject(placement3);

  // Object 4: Close, elevated
  const placement4: ObjectPlacement = {
    voxelData: exampleVoxelData,
    x: 3,            // 3 meters to the right
    height: 1.0,     // 1 meter above ground
    depth: 20,       // 20 meters from camera
    scale: 1.5,
  };
  sceneManager.placeObject(placement4);

  console.log('Placed 4 example objects');
}

/**
 * Set up keyboard and UI controls
 */
function setupControls() {
  // Keyboard controls for camera movement
  const moveSpeed = 0.5; // meters per keypress

  document.addEventListener('keydown', (event) => {
    switch (event.key) {
      case 'ArrowLeft':
        sceneManager.moveCameraX(-moveSpeed);
        updateCameraPositionDisplay();
        break;
      case 'ArrowRight':
        sceneManager.moveCameraX(moveSpeed);
        updateCameraPositionDisplay();
        break;
    }
  });

  // UI Controls
  setupUIControls();
}

/**
 * Set up UI controls for adjustable parameters
 */
function setupUIControls() {
  // Viewport size
  const viewportSizeSlider = document.getElementById('viewport-size') as HTMLInputElement;
  const viewportSizeValue = document.getElementById('viewport-size-value');
  if (viewportSizeSlider && viewportSizeValue) {
    viewportSizeSlider.addEventListener('input', (e) => {
      const size = parseInt((e.target as HTMLInputElement).value);
      viewportSizeValue.textContent = `${size}px`;
      resizeViewport(size);
    });
  }

  // Voxel size
  const voxelSizeSlider = document.getElementById('voxel-size') as HTMLInputElement;
  const voxelSizeValue = document.getElementById('voxel-size-value');
  if (voxelSizeSlider && voxelSizeValue) {
    voxelSizeSlider.addEventListener('input', (e) => {
      const size = parseFloat((e.target as HTMLInputElement).value);
      voxelSizeValue.textContent = size.toFixed(3);
      sceneManager.updateConfig({ voxelSize: size });
      // Note: Need to recreate objects for this to take effect
    });
  }

  // Shadow opacity
  const shadowOpacitySlider = document.getElementById('shadow-opacity') as HTMLInputElement;
  const shadowOpacityValue = document.getElementById('shadow-opacity-value');
  if (shadowOpacitySlider && shadowOpacityValue) {
    shadowOpacitySlider.addEventListener('input', (e) => {
      const opacity = parseFloat((e.target as HTMLInputElement).value);
      shadowOpacityValue.textContent = opacity.toFixed(2);
      sceneManager.updateConfig({ shadowOpacity: opacity });
    });
  }

  // Ambient light intensity
  const ambientLightSlider = document.getElementById('ambient-light') as HTMLInputElement;
  const ambientLightValue = document.getElementById('ambient-light-value');
  if (ambientLightSlider && ambientLightValue) {
    ambientLightSlider.addEventListener('input', (e) => {
      const intensity = parseFloat((e.target as HTMLInputElement).value);
      ambientLightValue.textContent = intensity.toFixed(2);
      sceneManager.updateConfig({ ambientLightIntensity: intensity });
    });
  }

  // Directional light intensity
  const directionalLightSlider = document.getElementById('directional-light') as HTMLInputElement;
  const directionalLightValue = document.getElementById('directional-light-value');
  if (directionalLightSlider && directionalLightValue) {
    directionalLightSlider.addEventListener('input', (e) => {
      const intensity = parseFloat((e.target as HTMLInputElement).value);
      directionalLightValue.textContent = intensity.toFixed(2);
      sceneManager.updateConfig({ directionalLightIntensity: intensity });
    });
  }

  // Camera position controls
  const cameraLeftBtn = document.getElementById('camera-left');
  const cameraRightBtn = document.getElementById('camera-right');
  const cameraResetBtn = document.getElementById('camera-reset');

  if (cameraLeftBtn) {
    cameraLeftBtn.addEventListener('click', () => {
      sceneManager.moveCameraX(-1);
      updateCameraPositionDisplay();
    });
  }

  if (cameraRightBtn) {
    cameraRightBtn.addEventListener('click', () => {
      sceneManager.moveCameraX(1);
      updateCameraPositionDisplay();
    });
  }

  if (cameraResetBtn) {
    cameraResetBtn.addEventListener('click', () => {
      sceneManager.setCameraX(0);
      updateCameraPositionDisplay();
    });
  }

  // Clear objects button
  const clearObjectsBtn = document.getElementById('clear-objects');
  if (clearObjectsBtn) {
    clearObjectsBtn.addEventListener('click', () => {
      sceneManager.clearObjects();
      console.log('Cleared all objects');
    });
  }

  // Reload objects button
  const reloadObjectsBtn = document.getElementById('reload-objects');
  if (reloadObjectsBtn) {
    reloadObjectsBtn.addEventListener('click', () => {
      sceneManager.clearObjects();
      placeExampleObjects();
      console.log('Reloaded objects');
    });
  }
}

/**
 * Update camera position display
 */
function updateCameraPositionDisplay() {
  const display = document.getElementById('camera-position-value');
  if (display) {
    display.textContent = sceneManager.getCameraX().toFixed(2);
  }
}

/**
 * Resize the viewport
 */
function resizeViewport(size: number) {
  sceneManager.resize(size);
}

/**
 * Add a custom object (can be called from console)
 */
export function addObject(x: number, height: number, depth: number, scale: number = 1.0) {
  const placement: ObjectPlacement = {
    voxelData: exampleVoxelData,
    x,
    height,
    depth,
    scale,
  };
  sceneManager.placeObject(placement);
  console.log(`Added object at x:${x}, height:${height}, depth:${depth}, scale:${scale}`);
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initDemo);
} else {
  initDemo();
}

// Expose functions to window for console access
(window as any).addObject = addObject;
(window as any).sceneManager = sceneManager;
