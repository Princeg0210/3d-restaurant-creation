/**
 * THE TERRACE — floor plan (metres; origin at the centre of the dining-hall floor, y up)
 *
 *                      z = +18  ......  sea (extends to +250)
 *                      z = +15  ------------------------------  beach strip
 *                      z = +13.4  sunset deck tables (2 seats, railing side)
 *                      z = + 8  ===== glass wall / sliding doors (gap x -1.5..+1.5)
 *                                 TERRACE floor, x -12..+12, z +8..+15
 *   x = -12 wall                                                  x = +12 wall
 *   bar & lounge zone                                             dining hall
 *   x -12..-5, z -7.6..+8                                         x -4..+12, z -8..+8
 *   bar counter x -11.6..-5.2, z -7.6..-6.3  (stools face +z)
 *                      z = - 8  ===== back wall, entrance gap x -1.5..+1.5
 *                                 entrance canopy, street side
 *
 *  Hall height 4.2 m. Ceiling: walnut beams every 2.0 m in x, reed slats between.
 *  Tables sit at least 1.2 m from walls so a 0.35 m player capsule always fits.
 */
export const HALL = { minX: -12, maxX: 12, minZ: -8, maxZ: 8, height: 4.2 };
export const TERRACE = { minX: -12, maxX: 12, minZ: 8, maxZ: 15 };
export const BEACH = { minZ: 15, maxZ: 18 };
export const SEA = { minZ: 18, maxZ: 250 };
export const ENTRANCE = { x: 0, width: 3.0 };
export const BAR = { minX: -11.6, maxX: -5.2, minZ: -7.6, maxZ: -6.3 };
export const WALL_THICKNESS = 0.3;

export const SPAWN = { x: 0, z: -13.5, yaw: Math.PI }; // street side, facing the entrance
