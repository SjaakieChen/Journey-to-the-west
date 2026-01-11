import type { VoxelObjectPlacement, WorldPosition } from './types';

export class CoordinateMapper {
  // Distance scaling: user's 0-100 maps to camera-relative Z positions
  // Closer objects (low distance) appear larger due to perspective
  private readonly DISTANCE_SCALE = 0.5; // Adjust for desired depth effect
  private readonly MIN_DISTANCE = 5;     // Minimum distance from camera
  private horizonWorldY: number = 0;     // Horizon line in world space (will be set by scene)

  /**
   * Set the horizon line position in world space
   * Horizon is at 1/3 from bottom of viewport
   */
  public setHorizonWorldY(horizonY: number): void {
    this.horizonWorldY = horizonY;
  }

  /**
   * Converts user-friendly placement parameters to 3D world coordinates
   */
  public toWorldPosition(placement: VoxelObjectPlacement): WorldPosition {
    // Map distance to Z (negative = away from camera)
    // Using linear mapping for simplicity, could use exponential for more depth
    const z = -(this.MIN_DISTANCE + placement.distance * this.DISTANCE_SCALE);

    // Horizontal offset maps directly to X
    const x = placement.horizontalOffset;

    // Vertical position: verticalHeight is relative to horizon line
    // verticalHeight = 0 means object is at horizon
    // negative = below horizon (ground level)
    // positive = above horizon (sky level)
    const y = this.horizonWorldY + placement.verticalHeight;

    return { x, y, z };
  }

  /**
   * Calculate scale factor for apparent height
   * Objects farther away need different scaling to maintain visual consistency
   */
  public getScaleForHeight(height: number, distance: number): number {
    // Base scale from height parameter
    const baseScale = height;

    // Slight adjustment for distance (optional, can be removed if perspective is sufficient)
    // This helps maintain relative size perception across distances
    const distanceFactor = 1 + (distance * 0.005);

    return baseScale * distanceFactor;
  }
}
