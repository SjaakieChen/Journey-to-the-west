import GUI from 'lil-gui';
import { LandscapeScene } from './LandscapeScene';
import { createVoxelMesh } from './VoxelBuilder';
import { exampleVoxelData } from './example-voxel-data';

export function initLandscape8Demo() {
    // 1. DOM Setup
    const containerId = 'landscape-demo-8';
    let container = document.getElementById(containerId);
    if (!container) {
        container = document.createElement('div');
        container.id = containerId;
        document.body.appendChild(container);
    }

    // 2. Configuration
    const config = {
        containerId: containerId,
        // Absolute path from root (matches landscapeDisplay7)
        backgroundUrl: '/artAssets/landscape2.png', 
        humanHeight: 1.7,       // 1.7 meters eye level
        viewWindowSize: 800,    // 800x800 px window
        horizonRatio: 0.25,     // 1/4 height
        backgroundDistance: 200 // 200 meters away
    };

    // 3. Init Engine
    const landscape = new LandscapeScene(config);

    // 4. Create Objects
    const object1 = createVoxelMesh(exampleVoxelData, 0.2); // 0.2m per voxel
    const object2 = createVoxelMesh(exampleVoxelData, 0.3); // 0.3m per voxel
    const object3 = createVoxelMesh(exampleVoxelData, 0.5); // Bigger object far away

    // 5. Place Objects with "Perceived Values"
    // placeObject(mesh, lateralMeters, depthMeters)
    landscape.placeObject(object1, -2, 10);     // 2m Left, 10m Away
    landscape.placeObject(object2, 1.5, 5);     // 1.5m Right, 5m Away
    landscape.placeObject(object3, 5, 80); // 5m Right, 80m Away (Deep in background)

    // 6. GUI Controls
    const gui = new GUI({ title: 'Landscape Display 8' });
    
    const params = {
        viewerX: 0,
        sunAzimuth: 135,
        sunElevation: 45,
        
        // Placement Playground
        activeObjX: -2,
        activeObjDepth: 10,
    };

    // Viewer Position (Walking Left/Right)
    gui.add(params, 'viewerX', -20, 20).name('Viewer Position X').onChange((v: number) => {
        landscape.setViewerPosition(v);
    });

    // Shadow Direction
    const sunFolder = gui.addFolder('Sun & Shadows');
    sunFolder.add(params, 'sunAzimuth', 0, 360).onChange(() => updateSun());
    sunFolder.add(params, 'sunElevation', 0, 90).onChange(() => updateSun());
    
    function updateSun() {
        landscape.setSunPosition(params.sunAzimuth, params.sunElevation);
    }
    
    // Object Mover (Move the first object)
    const objFolder = gui.addFolder('Move Object 1');
    objFolder.add(params, 'activeObjX', -50, 50).name('Lateral X').onChange((v: number) => {
        object1.position.x = v;
    });
    objFolder.add(params, 'activeObjDepth', 1, 150).name('Depth Z').onChange((v: number) => {
        // Remember depth is negative Z in threejs, handled by placeObject wrapper usually,
        // but here we are accessing the mesh directly.
        object1.position.z = -v; 
    });

    // Initial Set
    updateSun();
}

// Auto-run if imported
initLandscape8Demo();
