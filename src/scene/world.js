import * as THREE from 'three';
import { createBuilding } from './building.js';
import { createFurniture } from './furniture.js';
import { createTerrace } from './terrace.js';
import { createStreet } from './street.js';
import { createSky } from './sky.js';
import { createPool } from './pool.js';
import { createKiosk } from './kiosk.js';
import { HALL } from '../data/layout.js';

/** Assemble the whole world and hand back what the rest of the app needs. */
export function buildWorld(scene) {
  scene.fog = new THREE.Fog(new THREE.Color('#cfe0ea'), 40, 220);

  const sky = createSky();
  scene.add(sky);

  const building = createBuilding(scene);
  const furniture = createFurniture(scene);
  const terrace = createTerrace(scene);
  const streetScene = createStreet(scene);
  const poolScene = createPool(scene);
  const kioskScene = createKiosk(scene);

  // ground beyond the terrace (street side) so the camera never sees the void
  const street = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 60),
    new THREE.MeshStandardMaterial({ color: '#8f8b82', roughness: 0.95 })
  );
  street.rotation.x = -Math.PI / 2;
  street.position.set(0, -0.05, HALL.minZ - 30);
  street.receiveShadow = true;
  scene.add(street);

  const colliders = [...building.colliders, ...furniture.colliders, ...terrace.colliders, ...streetScene.colliders, ...poolScene.colliders, ...kioskScene.colliders];
  // outer boundary so the player cannot leave the map
  colliders.push(
    { minX: -14, maxX: -13.4, minZ: -30, maxZ: 16 },
    { minX: 13.4, maxX: 14, minZ: -30, maxZ: 16 },
    { minX: -14, maxX: 14, minZ: -30.6, maxZ: -30 },
    { minX: -14, maxX: 14, minZ: 14.9, maxZ: 15.5 }
  );

  const floor = building.group.getObjectByName('floor');

  return {
    sky,
    floor,
    sea: terrace.sea,
    pool: poolScene,
    hits: [...furniture.hits, ...kioskScene.hits],
    kiosk: kioskScene,
    colliders,
    lampMaterials: [...building.lampMaterials, ...streetScene.litMaterials, ...kioskScene.litMaterials],
    tableLampMaterial: furniture.lampShadeMaterial,
    groups: { building: building.group, furniture: furniture.group, terrace: terrace.group, street: streetScene.group, pool: poolScene.group },
  };
}
