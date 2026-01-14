# 2.5D Voxel Landscape Viewer

A Three.js-based system for placing voxel objects in front of a panoramic background image with proper perspective, parallax effects, and depth-based positioning.

## Features

- **Square viewport** showing a portion of a 21:9 background image
- **Human-height POV** with realistic perspective
- **Depth-based object placement** using real-world measurements (meters)
- **Automatic parallax** - objects at different depths move at different rates
- **Shadow system** for enhanced 2.5D effect
- **Adjustable parameters** for lighting, shadows, and object appearance

## Quick Start

### Installation

```bash
cd workspace/landscapeDisplay6
npm install
```

### Running the Demo

```bash
npm run dev
```

This will start a development server and open the demo in your browser.

### Building for Production

```bash
npm run build
```

## How It Works

### The Perspective System

The system creates a **square viewport** (1:1 aspect ratio) that shows what a human at eye level would see when looking at a 21:9 landscape.

**Key Measurements:**
- Eye height: **1.7 meters** (average human eye level)
- Background distance: **200 meters** (background plane is 200m away)
- Horizon line: **1/4 from bottom** of the background image
- Camera FOV: **50 degrees**

### Object Placement

Place objects using **perceived values** in meters:

```typescript
{
  voxelData: exampleVoxelData,  // Your voxel data
  x: 3,                          // 3 meters to the RIGHT of center
  height: 0,                     // On the ground (0m)
  depth: 10,                     // 10 meters AWAY from camera
  scale: 1.0                     // Normal size
}
```

**Position Parameters:**
- `x`: Left/right position
  - Negative = left of center
  - Positive = right of center
  - 0 = centered
- `height`: Height above ground in meters
  - 0 = ground level
  - 1.7 = eye level
- `depth`: Distance from camera
  - Positive values only
  - Larger = farther away
  - Objects farther away appear smaller (automatic perspective)
- `scale`: Size multiplier
  - 1.0 = normal size
  - 2.0 = twice as large
  - Use this to compensate for distance

### Parallax Effect

When you move the camera left/right:
- **Background** moves slowly (farther away = less movement)
- **Close objects** move faster across the viewport
- **Far objects** move slower

This creates a natural depth effect automatically!

## Critical Parameters

**⚠️ DO NOT CHANGE THESE** or the perspective system will break:

```typescript
const CRITICAL_CONFIG = {
  CAMERA_FOV: 50,              // Field of view angle
  EYE_HEIGHT: 1.7,             // Human eye height
  HORIZON_RATIO: 0.25,         // Horizon at 1/4 from bottom
  BACKGROUND_DISTANCE: 200,    // Background plane distance
  VIEWPORT_ASPECT: 1.0,        // Square viewport (1:1)
  BACKGROUND_ASPECT: 21/9,     // 21:9 background ratio
};
```

**Why are these critical?**

1. **CAMERA_FOV**: Changing this alters how objects scale with distance
2. **EYE_HEIGHT**: Changing this breaks the ground plane alignment
3. **HORIZON_RATIO**: Must match the actual horizon in your background image
4. **BACKGROUND_DISTANCE**: Determines parallax strength and perspective
5. **VIEWPORT_ASPECT**: Must be 1.0 for square viewing window
6. **BACKGROUND_ASPECT**: Must match your actual background image ratio

## Adjustable Parameters

These can be freely modified:

```typescript
const ADJUSTABLE_CONFIG = {
  cameraXPosition: 0,              // Camera left/right position
  voxelSize: 0.05,                 // Size of individual voxel cubes
  shadowOpacity: 0.3,              // Shadow darkness (0-1)
  ambientLightIntensity: 0.6,      // Ambient light strength
  directionalLightIntensity: 0.8,  // Main light strength
};
```

## API Reference

### SceneManager

Main class for managing the scene.

#### Constructor
```typescript
const sceneManager = new SceneManager(container, config);
```

#### Methods

**loadBackground(imagePath: string): Promise<void>**
Load a background image.

```typescript
await sceneManager.loadBackground('../../artAssets/landscape2.png');
```

**placeObject(placement: ObjectPlacement): PlacedObject**
Place a voxel object in the scene.

```typescript
const obj = sceneManager.placeObject({
  voxelData: myVoxelData,
  x: 0,
  height: 0,
  depth: 15,
  scale: 1.0
});
```

**moveCameraX(deltaX: number): void**
Move camera left/right (negative = left, positive = right).

```typescript
sceneManager.moveCameraX(-2); // Move 2 meters left
```

**setCameraX(x: number): void**
Set absolute camera X position.

```typescript
sceneManager.setCameraX(5); // Position at x=5
```

**updateConfig(updates: Partial<SceneConfig>): void**
Update adjustable parameters.

```typescript
sceneManager.updateConfig({
  shadowOpacity: 0.5,
  ambientLightIntensity: 0.8
});
```

**clearObjects(): void**
Remove all placed objects.

```typescript
sceneManager.clearObjects();
```

**resize(size: number): void**
Resize the square viewport.

```typescript
sceneManager.resize(800); // 800x800 pixels
```

## Console Commands

Open the browser console to place objects interactively:

```javascript
// Add object at x=3, height=0, depth=10, scale=1.5
addObject(3, 0, 10, 1.5);

// Access the scene manager
sceneManager.getCameraX();
sceneManager.moveCameraX(5);
```

## Background Image Requirements

Your background image should:
1. **Be 21:9 aspect ratio** (2.333:1)
2. **Have horizon at 1/4 from bottom**
3. **Be wide enough** to show different sections when camera moves
4. **Recommended resolution**: At least 3360x1440 pixels

### Creating a Compatible Background

If your image doesn't have the horizon at 1/4:

1. Open in image editor
2. Crop/extend to 21:9 ratio
3. Position the horizon line at 1/4 height from bottom
4. Export as PNG or JPG

## Advanced Usage

### Custom Voxel Data

Create your own voxel objects:

```typescript
const myVoxelData: Voxel[] = [
  { id: 0, x: 0, y: 0, z: 0, c: '#ff0000' },
  { id: 1, x: 1, y: 0, z: 0, c: '#00ff00' },
  { id: 2, x: 0, y: 1, z: 0, c: '#0000ff' },
  // ... more voxels
];
```

Each voxel:
- `x, y, z`: Position in voxel grid coordinates
- `c`: Color in hex format
- `id`: Unique identifier

### Multiple Objects at Different Depths

```typescript
// Foreground object (close)
sceneManager.placeObject({
  voxelData: tree,
  x: -5,
  height: 0,        // Ground level
  depth: 10,        // Close to camera
  scale: 1.0
});

// Midground object
sceneManager.placeObject({
  voxelData: house,
  x: 0,
  height: 0,        // Ground level
  depth: 50,        // Medium distance
  scale: 3.0
});

// Background object (far)
sceneManager.placeObject({
  voxelData: mountain,
  x: 10,
  height: 0,        // Ground level
  depth: 150,       // Far from camera
  scale: 10.0       // Much larger to compensate for distance
});
```

### Animated Movement

```typescript
let cameraPos = 0;
const speed = 0.05;

function animate() {
  cameraPos += speed;
  sceneManager.setCameraX(Math.sin(cameraPos) * 10);
  requestAnimationFrame(animate);
}

animate();
```

## Troubleshooting

### Background doesn't fill viewport
- Check that `VIEWPORT_ASPECT` is 1.0
- Verify background image is 21:9 ratio
- Ensure `BACKGROUND_DISTANCE` matches the config

### Objects appear at wrong depth
- Verify `depth` parameter is positive
- Check that `CAMERA_FOV` hasn't been changed
- Ensure `EYE_HEIGHT` is 1.7

### Parallax not working
- Make sure you're using `moveCameraX()` not directly modifying camera
- Verify `BACKGROUND_DISTANCE` is set correctly
- Check that objects have different `depth` values

### Shadows missing
- Ensure `shadowOpacity` > 0
- Check that directional light is positioned correctly
- Verify shadow map is enabled in renderer

### Background image not loading
- Check file path is correct (relative to HTML file)
- Ensure image exists at specified path
- Check browser console for errors
- Try absolute path for testing

## Math Behind the System

### Visible Area Calculation

The viewport shows a portion of the world based on camera FOV:

```
visibleHeight = 2 * tan(FOV/2) * distance
```

At background distance (200m) with 50° FOV:
```
visibleHeight = 2 * tan(25°) * 200 ≈ 186.4 meters
```

The square viewport shows 186.4m × 186.4m at the background plane.

### Parallax Factor

Objects at different depths move at different rates:

```
apparentMovement = cameraMovement * (1 - depth/maxDepth)
```

Closer objects (small depth) move more.
Farther objects (large depth) move less.

### Perspective Scaling

Objects automatically scale with distance due to Three.js perspective projection:

```
apparentSize = actualSize / depth
```

This is why distant objects appear smaller!

## File Structure

```
workspace/landscapeDisplay6/
├── index.html           # Main HTML file
├── demo.ts              # Demo application
├── SceneManager.ts      # Main scene management
├── VoxelRenderer.ts     # Voxel object creation
├── types.ts             # TypeScript interfaces
├── package.json         # Dependencies
├── tsconfig.json        # TypeScript config
├── vite.config.ts       # Vite bundler config
└── README.md            # This file
```

## License

MIT

## Credits

Created for the "Journey to the West" project.
Uses Three.js for 3D rendering.
