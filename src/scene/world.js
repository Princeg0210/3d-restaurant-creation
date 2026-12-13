import * as THREE from 'three';
import { createBuilding } from './building.js';
import { createFurniture } from './furniture.js';
import { createTerrace } from './terrace.js';
import { createStreet } from './street.js';
import { createSky } from './sky.js';
import { createPool } from './pool.js';
import { createKiosk } from './kiosk.js';
import { createOutlets } from './outlets.js';
import { createDoors } from './doors.js';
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
  const outletsScene = createOutlets(scene);
  const doorScene = createDoors(scene);

  // ground beyond the terrace (street side) so the camera never sees the void
  const street = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 60),
    new THREE.MeshStandardMaterial({ color: '#8f8b82', roughness: 0.95 })
  );
  street.rotation.x = -Math.PI / 2;
  street.position.set(0, -0.05, HALL.minZ - 30);
  street.receiveShadow = true;
  scene.add(street);

  const colliders = [...building.colliders, ...furniture.colliders, ...terrace.colliders, ...streetScene.colliders, ...poolScene.colliders, ...kioskScene.colliders, ...outletsScene.colliders];
  // outer boundary so the player cannot leave the map
  // the walkable area now crosses the road to the outlets
  colliders.push(
    { minX: -34, maxX: -33.4, minZ: -30, maxZ: 16 },
    { minX: 33.4, maxX: 34, minZ: -30, maxZ: 16 },
    { minX: -34, maxX: 34, minZ: -30.4, maxZ: -29.8 },
    { minX: -34, maxX: 34, minZ: 14.9, maxZ: 15.5 }
  );

  const floor = building.group.getObjectByName('floor');

  return {
    sky,
    floor,
    sea: terrace.sea,
    pool: poolScene,
    hits: [...furniture.hits, ...kioskScene.hits, ...outletsScene.hits],
    kiosk: kioskScene,
    doors: doorScene,
    kioskScreens: outletsScene.kioskScreens,
    staff: outletsScene.staff,
    colliders,
    lampMaterials: [...building.lampMaterials, ...streetScene.litMaterials, ...kioskScene.litMaterials, ...outletsScene.litMaterials],
    tableLampMaterial: furniture.lampShadeMaterial,
    groups: { building: building.group, furniture: furniture.group, terrace: terrace.group, street: streetScene.group, pool: poolScene.group, doors: doorScene.group },
  };
}
