import * as THREE from 'three';
import { Voxel } from './types';

/**
 * Creates a mesh group from voxel data.
 * @param voxels Array of voxel definitions
 * @param scale Size of one voxel in meters (e.g., 0.1 for 10cm blocks)
 */
export function createVoxelMesh(voxels: Voxel[], scale: number = 0.1): THREE.Group {
    const group = new THREE.Group();
    const geometry = new THREE.BoxGeometry(scale, scale, scale);
    const material = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.1 });

    voxels.forEach(v => {
        const mesh = new THREE.Mesh(geometry, material.clone());
        (mesh.material as THREE.MeshStandardMaterial).color.set(v.c);
        
        // Position based on grid coordinate * scale
        mesh.position.set(
            v.x * scale,
            v.y * scale,
            v.z * scale
        );
        
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
    });

    // Normalize Pivot: Center X/Z, Bottom Y
    const box = new THREE.Box3().setFromObject(group);
    const center = box.getCenter(new THREE.Vector3());
    const min = box.min;

    group.children.forEach(child => {
        child.position.x -= center.x;
        child.position.y -= min.y; // Align bottom of object to y=0
        child.position.z -= center.z;
    });

    return group;
}
