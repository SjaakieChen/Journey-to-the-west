import GUI from 'lil-gui';
import * as THREE from 'three';
import { LandscapeScene } from './LandscapeScene';
import { createVoxelMesh } from './VoxelBuilder';
import { exampleVoxelData } from './example-voxel-data';
import { detectHorizonRatio } from './horizonDetector';

// Helper function to convert file to data URL
function convertFileToDataURL(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
    });
}

export async function initLandscape8Demo() {
    // 1. DOM Setup
    const containerId = 'landscape-demo-8';
    let container = document.getElementById(containerId);
    if (!container) {
        container = document.createElement('div');
        container.id = containerId;
        document.body.appendChild(container);
    }
    
    // Create file input for background image
    const fileInputContainer = document.createElement('div');
    fileInputContainer.style.marginBottom = '20px';
    fileInputContainer.style.textAlign = 'center';
    
    const fileInputLabel = document.createElement('label');
    fileInputLabel.textContent = 'Select Background Image: ';
    fileInputLabel.style.marginRight = '10px';
    fileInputLabel.style.fontWeight = 'bold';
    
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.padding = '5px';
    
    fileInputContainer.appendChild(fileInputLabel);
    fileInputContainer.appendChild(fileInput);
    
    // Insert before container if container exists in DOM, otherwise add to body
    if (container.parentNode) {
        container.parentNode.insertBefore(fileInputContainer, container);
    } else {
        document.body.insertBefore(fileInputContainer, container);
    }

    // 2. Configuration
    const config = {
        containerId: containerId,
        // Absolute path from root (matches landscapeDisplay7)
        backgroundUrl: '/artAssets/landscape5.png', 
        humanHeight: 1.7,       // 1.7 meters eye level
        viewWindowSize: 800,    // 800x800 px window
        horizonRatio: 0.25,     // Default, will be overwritten by detection
        backgroundDistance: 200, // 200m (physical distance for shadows/horizon)
        virtualDistance: 2000   // 2000m (virtual distance for parallax effect)
    };

    // 2a. Detect horizon ratio from image
    try {
        const detectedRatio = await detectHorizonRatio(config.backgroundUrl);
        config.horizonRatio = detectedRatio;
        console.log(`Detected horizon ratio: ${detectedRatio.toFixed(3)}`);
    } catch (error) {
        console.warn('Horizon detection failed, using default ratio:', error);
        // config.horizonRatio already has default value (0.25)
    }

    // 3. Init Engine
    const landscape = new LandscapeScene(config);

    // 4. Track placed objects
    const placedObjects: THREE.Object3D[] = [];

    // 5. GUI Controls
    const gui = new GUI({ title: 'Landscape Display 8' });
    
    const params = {
        viewerX: 0,
        sunAzimuth: 135,
        sunElevation: 45,
        horizonRatio: config.horizonRatio,
        
        // Head Look
        headYaw: 0,
        headPitch: 0,
        
        // Object Placement
        objXOffset: 0,
        objDepth: 10,
        objVerticalElevation: 0,
        objHeightInMeters: 2.0,
    };
    
    // 6. Create preview object
    let previewObject: THREE.Object3D | null = null;
    function createPreviewObject() {
        if (previewObject) {
            landscape.removeObject(previewObject);
        }
        previewObject = createVoxelMesh(exampleVoxelData, params.objHeightInMeters);
        // Make preview visually distinct - semi-transparent
        previewObject.traverse((child) => {
            if (child instanceof THREE.Mesh) {
                const material = child.material as THREE.MeshStandardMaterial;
                material.transparent = true;
                material.opacity = 0.5;
            }
        });
        updatePreviewPosition();
        landscape.placeObject(previewObject, params.objXOffset, params.objDepth, params.objVerticalElevation);
    }
    
    function updatePreviewPosition() {
        if (previewObject) {
            previewObject.position.set(params.objXOffset, params.objVerticalElevation, -params.objDepth);
        }
    }
    
    // Create initial preview
    createPreviewObject();

    // Viewer Position (Walking Left/Right)
    // Function to update slider range based on calculated maxViewerX
    function updateViewerSliderRange() {
        const maxX = landscape.getMaxViewerX();
        if (maxX > 0) {
            const viewerController = gui.controllers.find(c => c.property === 'viewerX');
            if (viewerController) {
                viewerController.min(-maxX);
                viewerController.max(maxX);
                viewerController.updateDisplay();
            }
        }
    }
    
    // Create slider with temporary range, will be updated once background loads
    gui.add(params, 'viewerX', -20, 20).name('Viewer Position X').onChange((v: number) => {
        landscape.setViewerPosition(v);
    });
    
    // Poll for maxViewerX to be available (background loads asynchronously)
    const checkMaxViewerX = setInterval(() => {
        const maxX = landscape.getMaxViewerX();
        if (maxX > 0) {
            updateViewerSliderRange();
            clearInterval(checkMaxViewerX);
        }
    }, 100);

    // Shadow Direction
    const sunFolder = gui.addFolder('Sun & Shadows');
    sunFolder.add(params, 'sunAzimuth', 0, 360).onChange(() => updateSun());
    sunFolder.add(params, 'sunElevation', 0, 90).onChange(() => updateSun());
    
    function updateSun() {
        landscape.setSunPosition(params.sunAzimuth, params.sunElevation);
    }
    
    // Horizon Ratio
    const horizonController = gui.add(params, 'horizonRatio', 0.1, 0.5, 0.01).name('Horizon Ratio').onChange((v: number) => {
        landscape.setHorizonRatio(v);
        // Update viewer slider range when horizon ratio changes (recalculates maxViewerX)
        updateViewerSliderRange();
    });
    
    // Head Look Controls
    const headLookFolder = gui.addFolder('Head Look');
    headLookFolder.add(params, 'headYaw', -30, 30, 1).name('Head Yaw (Left/Right)').onChange((v: number) => {
        landscape.setHeadLook(v, params.headPitch);
    });
    headLookFolder.add(params, 'headPitch', 0, 15, 1).name('Head Pitch (Up)').onChange((v: number) => {
        landscape.setHeadLook(params.headYaw, v);
    });
    
    // Update GUI to reflect detected ratio
    params.horizonRatio = config.horizonRatio;
    horizonController.updateDisplay();
    
    // File input handler for background image
    fileInput.addEventListener('change', async (event) => {
        const target = event.target as HTMLInputElement;
        const file = target.files?.[0];
        if (!file) return;
        
        // Validate file type
        if (!file.type.startsWith('image/')) {
            console.warn('Please select an image file');
            return;
        }
        
        try {
            // Convert file to data URL
            const imageUrl = await convertFileToDataURL(file);
            
            // Detect horizon ratio from new image
            const detectedRatio = await detectHorizonRatio(imageUrl);
            config.horizonRatio = detectedRatio;
            console.log(`Detected horizon ratio: ${detectedRatio.toFixed(3)}`);
            
            // Update background image in scene
            await landscape.setBackgroundImage(imageUrl);
            
            // Update GUI controls
            params.horizonRatio = detectedRatio;
            horizonController.updateDisplay();
            
            // Update viewer slider range with new maxViewerX
            updateViewerSliderRange();
        } catch (error) {
            console.error('Failed to load background image:', error);
        }
    });
    
    // Object Placement Controls
    const objFolder = gui.addFolder('Place Object');
    
    // Create X Controller with large initial range (will be updated dynamically)
    const xCtrl = objFolder.add(params, 'objXOffset', -2000, 2000).name('Perceived X Offset (meters)').onChange(() => {
        updatePreviewPosition();
    });
    
    // Helper to update placement limits based on depth
    function updatePlacementLimits(depth: number) {
        // Get the combined World Limit (Walk + Cylinder)
        const worldLimit = landscape.getWorldPlacementLimit(depth);
        
        // Update Slider Min/Max
        xCtrl.min(-worldLimit);
        xCtrl.max(worldLimit);
        
        // Clamp current value if it's now out of bounds
        if (params.objXOffset > worldLimit) params.objXOffset = worldLimit;
        if (params.objXOffset < -worldLimit) params.objXOffset = -worldLimit;
        
        xCtrl.updateDisplay();
    }
    
    // Create Depth Controller with dynamic X range update
    objFolder.add(params, 'objDepth', 1, 150).name('Perceived Depth (meters)').onChange((newDepth: number) => {
        updatePlacementLimits(newDepth);
        updatePreviewPosition();
    });
    
    // Initial call to set correct limits
    updatePlacementLimits(params.objDepth);
    
    // Update limits after delay to handle async maxViewerX loading
    setTimeout(() => updatePlacementLimits(params.objDepth), 500);
    objFolder.add(params, 'objVerticalElevation', 0, 10).name('Perceived Vertical Elevation (meters)').onChange(() => {
        updatePreviewPosition();
    });
    objFolder.add(params, 'objHeightInMeters', 0.5, 20, 0.1).name('Object Height (meters)').onChange(() => {
        // Recreate preview with new height
        createPreviewObject();
    });
    
    // Place Object button
    objFolder.add({ placeObject: () => {
        // Remove preview
        if (previewObject) {
            landscape.removeObject(previewObject);
            previewObject = null;
        }
        
        // Create actual object
        const newObject = createVoxelMesh(exampleVoxelData, params.objHeightInMeters);
        landscape.placeObject(newObject, params.objXOffset, params.objDepth, params.objVerticalElevation);
        placedObjects.push(newObject);
        console.log(`Placed object at xOffset:${params.objXOffset}, depth:${params.objDepth}, verticalElevation:${params.objVerticalElevation}, height:${params.objHeightInMeters}`);
        
        // Create new preview for next placement
        createPreviewObject();
    } }, 'placeObject').name('Place Object');
    
    // Clear Objects button
    objFolder.add({ clearObjects: () => {
        landscape.clearObjects(placedObjects);
        placedObjects.length = 0;
        console.log('Cleared all objects');
    } }, 'clearObjects').name('Clear All Objects');

    // Keyboard controls for camera movement
    const moveSpeed = 0.5; // meters per keypress
    document.addEventListener('keydown', (event) => {
        switch (event.key) {
            case 'ArrowLeft':
                params.viewerX -= moveSpeed;
                landscape.setViewerPosition(params.viewerX);
                // Update GUI controller if it exists
                const viewerController = gui.controllers.find(c => c.property === 'viewerX');
                if (viewerController) viewerController.updateDisplay();
                break;
            case 'ArrowRight':
                params.viewerX += moveSpeed;
                landscape.setViewerPosition(params.viewerX);
                // Update GUI controller if it exists
                const viewerController2 = gui.controllers.find(c => c.property === 'viewerX');
                if (viewerController2) viewerController2.updateDisplay();
                break;
        }
    });

    // Mouse movement for head look
    let isMouseDown = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartYaw = 0;
    let dragStartPitch = 0;
    const rendererElement = landscape.getRendererElement();
    
    if (rendererElement) {
        // Track mouse down to enable head look
        rendererElement.addEventListener('mousedown', (e: MouseEvent) => {
            isMouseDown = true;
            
            // Capture drag start position
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            
            // Capture current head look angles
            const currentHeadLook = landscape.getHeadLook();
            dragStartYaw = currentHeadLook.yaw;
            dragStartPitch = currentHeadLook.pitch;
        });
        
        rendererElement.addEventListener('mouseup', () => {
            isMouseDown = false;
        });
        
        rendererElement.addEventListener('mouseleave', () => {
            isMouseDown = false;
        });
        
        // Mouse movement controls head look
        rendererElement.addEventListener('mousemove', (e: MouseEvent) => {
            if (!isMouseDown) return;
            
            const rect = rendererElement.getBoundingClientRect();
            
            // Calculate relative movement from drag start
            const deltaX = e.clientX - dragStartX;
            const deltaY = dragStartY - e.clientY; // Inverted: mouse up = positive pitch
            
            // Calculate sensitivity based on renderer size
            // Map movement to degrees: full width/height = max yaw/pitch range
            const yawSensitivity = 60 / rect.width; // 60 degrees total range (-30 to +30)
            const pitchSensitivity = 15 / rect.height; // 15 degrees total range (0 to 15)
            
            // Apply relative movement to drag start head look angles
            const targetYaw = dragStartYaw + deltaX * yawSensitivity;
            const targetPitch = dragStartPitch + deltaY * pitchSensitivity;
            
            // Update params and apply head look (clamping happens in setHeadLook)
            params.headYaw = targetYaw;
            params.headPitch = targetPitch;
            landscape.setHeadLook(targetYaw, targetPitch);
            
            // Update GUI controllers
            const yawController = gui.controllers.find(c => c.property === 'headYaw');
            if (yawController) yawController.updateDisplay();
            const pitchController = gui.controllers.find(c => c.property === 'headPitch');
            if (pitchController) pitchController.updateDisplay();
        });
    }

    // Initial Set
    updateSun();
}

// Auto-run if imported (wrap async function)
initLandscape8Demo().catch(error => {
    console.error('Failed to initialize landscape demo:', error);
});