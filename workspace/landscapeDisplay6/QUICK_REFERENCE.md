# Quick Reference Guide

## 🚫 NEVER CHANGE THESE (Critical Parameters)

```typescript
CAMERA_FOV: 50              // Field of view
EYE_HEIGHT: 1.7             // Human eye height (meters)
HORIZON_RATIO: 0.25         // Horizon at 1/4 from bottom
BACKGROUND_DISTANCE: 200    // Background plane distance (meters)
VIEWPORT_ASPECT: 1.0        // Square viewport
BACKGROUND_ASPECT: 21/9     // 21:9 background image
```

**Why?** Changing these breaks the perspective and parallax system!

## ✅ Freely Adjustable Parameters

```typescript
cameraXPosition: 0           // Camera left/right position
voxelSize: 0.05              // Size of voxel cubes
shadowOpacity: 0.3           // Shadow darkness (0-1)
ambientLightIntensity: 0.6   // Ambient light
directionalLightIntensity: 0.8 // Main light
```

## 📍 Placing Objects

```typescript
sceneManager.placeObject({
  voxelData: myVoxels,
  x: 3,           // meters LEFT(-) or RIGHT(+) of center
  height: 0,      // meters above ground
  depth: 15,      // meters AWAY from camera (always positive)
  scale: 1.0      // size multiplier
});
```

**Position Guide:**
- `x`: -20 to +20 typical range (meters left to right)
- `height`: 0 = ground, 1.7 = eye level (meters above ground)
- `depth`: 10 to 180 typical range (meters from camera, near to far)
- `scale`: Compensate for distance (farther = larger scale)

## 🎮 Controls

**Keyboard:**
- `←` `→` Arrow keys to move camera left/right

**Console Commands:**
```javascript
// Add object interactively
addObject(x, height, depth, scale);
addObject(3, 0, 10, 1.5);

// Move camera
sceneManager.moveCameraX(5);    // Move 5m right
sceneManager.setCameraX(0);     // Return to center

// Clear and reload
sceneManager.clearObjects();
```

## 📐 The Math

**Parallax Effect:**
- Background moves slower (far away)
- Close objects move faster
- Automatic based on depth!

**Perspective Scaling:**
- Objects farther away appear smaller (automatic)
- Use `scale` parameter to compensate if needed

**Viewport Visible Area:**
At background distance (200m), the square viewport shows approximately **186.4m × 186.4m** of the world.

## 🖼️ Background Image Requirements

- **Aspect ratio:** 21:9 (2.333:1)
- **Horizon position:** 1/4 from bottom
- **Recommended size:** 3360×1440 or larger
- **Format:** PNG or JPG

## 🚀 Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build
```

## 🐛 Troubleshooting

| Problem | Solution |
|---------|----------|
| Background doesn't fill viewport | Verify VIEWPORT_ASPECT is 1.0 |
| Objects at wrong depth | Check depth is positive (meters), FOV unchanged |
| No parallax | Use moveCameraX(), verify BACKGROUND_DISTANCE is 200m |
| No shadows | Increase shadowOpacity above 0 |
| Image not loading | Check file path relative to HTML |

## 📁 File Structure

```
landscapeDisplay6/
├── index.html          # Main HTML page
├── demo.ts             # Demo application
├── SceneManager.ts     # Core scene management
├── VoxelRenderer.ts    # Voxel rendering
├── types.ts            # TypeScript interfaces
└── example-voxel-data.ts # Sample voxel data
```

## 💡 Tips

1. **Place multiple objects at different depths** to see parallax effect
2. **Use scale to compensate** for perspective (farther = larger scale)
3. **Test camera movement** with arrow keys to see parallax
4. **Experiment in console** with `addObject()` for quick testing
5. **Objects on ground** should have `height: 0`
6. **Eye-level objects** should have `height: 1.7`

## 📊 Example Placements

```javascript
// Foreground tree (close, left)
addObject(-5, 0, 10, 1.0);

// Midground house (center)
addObject(0, 0, 50, 3.0);

// Background mountain (far, right)
addObject(10, 0, 150, 10.0);

// Floating object (right, elevated, medium distance)
addObject(5, 2, 30, 2.0);
```

Now move left/right with arrow keys and watch the parallax!
