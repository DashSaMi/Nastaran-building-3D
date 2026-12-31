/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Merge all static meshes inside a group by (material.uuid, castShadow, receiveShadow)
 * to slash WebGL draw calls from thousands down to ~50-75 for smooth desktop & iPad FPS.
 */
export function batchStaticMeshes(root: THREE.Group): THREE.Group {
  const batchedGroup = new THREE.Group();
  batchedGroup.matrixAutoUpdate = false;
  root.updateMatrixWorld(true);

  type BatchBucket = {
    mat: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    entries: Array<{ geom: THREE.BufferGeometry }>;
  };

  const buckets = new Map<string, BatchBucket>();
  const sourceGeoms = new Set<THREE.BufferGeometry>();
  const preservedNodes: THREE.Object3D[] = [];

  root.traverse((obj) => {
    if ((obj as THREE.Light).isLight) {
      preservedNodes.push(obj);
      return;
    }
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if ((mesh as THREE.InstancedMesh).isInstancedMesh || Array.isArray(mesh.material)) {
      preservedNodes.push(mesh);
      return;
    }

    const rawGeom = mesh.geometry;
    if (!rawGeom || !rawGeom.getAttribute('position')) return;

    sourceGeoms.add(rawGeom);
    const cloned = rawGeom.clone();
    const g = cloned.index ? cloned.toNonIndexed() : cloned;
    if (g !== cloned) cloned.dispose();

    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    g.applyMatrix4(mesh.matrixWorld);

    const mat = mesh.material;
    const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { mat, castShadow: mesh.castShadow, receiveShadow: mesh.receiveShadow, entries: [] };
      buckets.set(key, bucket);
    }
    bucket.entries.push({ geom: g });
  });

  for (const bucket of buckets.values()) {
    const geoms = bucket.entries.map((e) => e.geom);

    // Ensure every geometry in this bucket shares identical attributes for mergeGeometries
    const commonAttrs = new Set<string>(Object.keys(geoms[0].attributes));
    for (let i = 1; i < geoms.length; i++) {
      const attrs = geoms[i].attributes;
      for (const name of commonAttrs) {
        if (!attrs[name] || attrs[name].itemSize !== geoms[0].attributes[name].itemSize) {
          commonAttrs.delete(name);
        }
      }
    }
    for (const g of geoms) {
      for (const name of Object.keys(g.attributes)) {
        if (!commonAttrs.has(name)) {
          g.deleteAttribute(name);
        }
      }
    }

    const merged = geoms.length === 1 ? geoms[0] : mergeGeometries(geoms, false);
    if (merged) {
      if (geoms.length > 1) {
        for (const g of geoms) g.dispose();
      }
      const m = new THREE.Mesh(merged, bucket.mat);
      m.castShadow = bucket.castShadow;
      m.receiveShadow = bucket.receiveShadow;
      m.matrixAutoUpdate = false;
      if (bucket.mat.transparent) {
        m.renderOrder = 2;
      }
      batchedGroup.add(m);
    } else {
      for (const e of bucket.entries) {
        const m = new THREE.Mesh(e.geom, bucket.mat);
        m.castShadow = bucket.castShadow;
        m.receiveShadow = bucket.receiveShadow;
        m.matrixAutoUpdate = false;
        if (bucket.mat.transparent) {
          m.renderOrder = 2;
        }
        batchedGroup.add(m);
      }
    }
  }

  for (const node of preservedNodes) {
    if ((node as THREE.Light).isLight) {
      const wp = new THREE.Vector3();
      node.getWorldPosition(wp);
      node.position.copy(wp);
      batchedGroup.add(node);
    } else {
      node.updateMatrixWorld(true);
      batchedGroup.attach(node);
    }
  }

  for (const g of sourceGeoms) g.dispose();
  return batchedGroup;
}
