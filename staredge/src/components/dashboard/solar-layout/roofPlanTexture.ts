import type { SatelliteGroundResult } from './satelliteGroundTexture';

/**
 * Map satellite ground canvas onto the roof deck so 3D matches the map top view.
 */
export function applySatellitePlanToRoof(
  THREE: {
    CanvasTexture: new (c: HTMLCanvasElement) => { needsUpdate: boolean };
    BufferAttribute: new (a: Float32Array, i: number) => unknown;
  },
  roofMesh: {
    geometry: {
      attributes: {
        position: {
          count: number;
          getX: (i: number) => number;
          getZ: (i: number) => number;
        };
        uv?: unknown;
      };
      setAttribute: (name: string, attr: unknown) => void;
    };
    material: { map?: unknown; color?: { setHex: (h: number) => void } };
  },
  ground: SatelliteGroundResult
): void {
  const pos = roofMesh.geometry.attributes.position;
  const westX = ground.meshCenterX - ground.widthM / 2;
  const northZ = ground.meshCenterZ - ground.depthM / 2;
  const uvs = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uvs[i * 2] = (x - westX) / ground.widthM;
    uvs[i * 2 + 1] = (z - northZ) / ground.depthM;
  }

  roofMesh.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const tex = new THREE.CanvasTexture(ground.canvas);
  tex.needsUpdate = true;
  roofMesh.material.map = tex;
  roofMesh.material.color?.setHex(0xffffff);
}
