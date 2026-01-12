export interface VoxelCoordinate {
    x: number;
    y: number;
    z: number;
    color: string | number;
}

export interface VoxelData {
    voxels: VoxelCoordinate[];
}

export interface Voxel {
    id: number;
    x: number;
    y: number;
    z: number;
    c: string | number; // color
}

export interface LandscapeConfig {
    containerId: string;
    backgroundUrl: string;
    humanHeight: number;       // Camera height (e.g., 1.7m)
    viewWindowSize: number;    // Pixel dimensions (Square)
    horizonRatio: number;      // 0.25 for 1/4th from bottom
    backgroundDistance: number;// 200m (physical distance for shadows/horizon)
    virtualDistance: number;   // 2000m+ (virtual distance for parallax effect)
}
