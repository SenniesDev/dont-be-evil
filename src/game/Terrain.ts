import { vec3 } from "gl-matrix";
import type { Scene } from "../Scene.ts";
import { Transform } from "../components/Transform.ts";
import { Mesh } from "../components/Mesh.ts";
import { BasicMaterial } from "../data/Material.ts";
import { computeTransforms } from "../systems/TransformSystem.ts";
import { loadGlb } from "./loadGlb.ts";
import { PLAYER_SPAWN, isSteepAt } from "./Player.ts"
import type {Entity} from "../Entity.ts";

export const FLOATS_PER_VERTEX = 14;          // 11 brez barv oglišč, 14 z barvami
const MAX_SPAWN_TRIES = 1000;
const terrainTris: vec3[][] = [];      // trikotniki dun v svetovnih koordinatah
const MAX_SLOPE_DEG = 60;
const MAX_SLOPE= Math.tan(MAX_SLOPE_DEG * Math.PI / 180);
const MAP_SCALE = 1;
const MAX_SPAWN_DIFF = 5; // for dataTokens
const STEP_HEIGHT = 1;

const CELL_SIZE = 10; // velikost celice - tipična velikost trikotnika 
let gridMinX = 0; // levi rob mreže
let gridMinZ = 0;  // spodnji rob mreze 
let gridCols = 0;  // st celic v smeri x
let gridRows = 0;  // st celic v smeri z
let grid: number[][] = [];

export const PLAYER_NAME = "dino";
export const CACTUS_NAME = "SM_Cactus";
export const ROCK_NAME = "SM_ENV_rock_snow"; // large rocks, terrain related
export const STONE_NAME = "SM_ENV_stone_snow"; // small stones
export const COMPUTER_NAME = "Computer"; // computer, used for detection
let COMPUTER_LOCATION: vec3[] = [];

// Get computer position, temp workaround
export function getComputerPosition() {
    return COMPUTER_LOCATION;
}

// function that checks, if it or any of its parents have
export function isPartOf(e: Entity | null, name: string): boolean {
    for (; e; e = e.parent) if(e.name?.startsWith(name)) return true;
    return false;
}

// Naloži dune, jih pomanjša in pripravi trikotnike za hojo
export async function loadTerrain(scene: Scene) {
    const entities = await loadGlb("data/01Desert-Enviroment.glb", scene);

    // Visualize - correctly scale and position the map
    for (const e of entities) {
        // Skip over player
        if (isPartOf(e, PLAYER_NAME)) {
            scene.removeEntity(e);
            continue;
        }

        if (e.parent) continue;
        const t = e.getComponent(Transform)!;
        t.location = vec3.scale(vec3.create(), t.location, MAP_SCALE);
        t.scale = vec3.scale(vec3.create(), t.scale, MAP_SCALE);

        // Set computer location
        if (isPartOf(e, COMPUTER_NAME)) {
            COMPUTER_LOCATION = t.location;
            console.log("Computer location found @ ", COMPUTER_LOCATION)
        }
    }
    computeTransforms(scene);

    // Hitboxes
    for (const e of entities) {
        // Skip over player & cacti
        if (isPartOf(e, PLAYER_NAME)) continue;
        if (isPartOf(e, CACTUS_NAME)) continue;

        const transform = e.getComponent(Transform)!;
        transform.isStatic = true;   // don't move the map

        const prims = e.getComponent(Mesh)?.getPrimitivesByMaterial(BasicMaterial) ?? [];
        for (const prim of prims) {
            const v = prim.vertices;
            const idx = prim.indices;
            const toWorld = (i: number) => {
                const p = vec3.fromValues(
                    v[i * FLOATS_PER_VERTEX],
                    v[i * FLOATS_PER_VERTEX + 1],
                    v[i * FLOATS_PER_VERTEX + 2]);
                return vec3.transformMat4(p, p, transform.worldMatrix);
            };
            for (let t = 0; t < idx.length; t += 3) {
                terrainTris.push([toWorld(idx[t]), toWorld(idx[t + 1]), toWorld(idx[t + 2])]);
            }
        }
    }

    buildGrid();
    return entities;
}

function buildGrid() {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for(const tri of terrainTris){
        for(const p of tri){
            minX = Math.min(minX, p[0]);
            maxX = Math.max(maxX, p[0]);
            minZ = Math.min(minZ, p[2]);
            maxZ = Math.max(maxZ, p[2]);
        }
    }

    gridMinX = minX;
    gridMinZ = minZ;
    gridCols = Math.floor((maxX - minX) / CELL_SIZE) + 1;
    gridRows = Math.floor((maxZ - minZ) / CELL_SIZE) + 1; 

    // prazne celice
    grid = [];
    for(let i = 0; i < gridCols * gridRows; i++){
        grid.push([]);
    }

    // vsak trikotnik v vse celice ki jih prekriva njegov AABB
    for(let i = 0; i< terrainTris.length; i++){
        const[a, b, c] = terrainTris[i];

        const x0 = Math.min(a[0], b[0], c[0]);
        const x1 = Math.max(a[0], b[0], c[0]);
        const z0 = Math.min(a[2], b[2], c[2]);
        const z1 = Math.max(a[2], b[2], c[2]);

        for(let cz = cellZ(z0); cz <= cellZ(z1); cz++){
            for(let cx = cellX(x0); cx <= cellX(x1); cx++ ){
                grid[cz * gridCols + cx].push(i);
            }
        }
    }
    console.log(`Terrain grid: ${gridCols} x ${gridRows} cells,
         ${terrainTris.length} triangles`);

}

function cellX(x: number) : number {
    return Math.floor((x - gridMinX) / CELL_SIZE);
}

function cellZ(z: number) : number  {
    return Math.floor((z - gridMinZ) / CELL_SIZE);
}

// groba detekcija: indeksi trikotnikov ki so morda pod tocko (x , z) ali null ce tocke ni v trikotniku
function trianglesAt(x: number, z: number): number[] {
    const cx = cellX(x);
    const cz = cellZ(z);

    if(cx < 0 || cz < 0 || cx >= gridCols || cz >= gridRows) return[]; //izven terena 

    return grid[cz * gridCols + cx];
}

//FINA DETEKCIJA : visina trikotnika v tocki (x, z), ali null, ce tocka ni v trikotniku 

function heightInTriangle(tri: vec3[], x: number, z: number): number | null{
    const[a, b, c] = tri;
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if(d === 0) return null;
    const w1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
    const w2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
    const w3 = 1 - w1 - w2;
    if (w1 < 0 || w2 < 0 || w3 < 0) return null;       // točka ni v trikotniku
    return w1 * a[1] + w2 * b[1] + w3 * c[1];           // interpolirana višina
}

// Height of the terrain at the point (x, z); if there's no terrain there, return 0
export function getGroundHeight(x: number, z: number): number {
    let best = -Infinity;
    for(const i of trianglesAt(x, z)) {
        const y = heightInTriangle(terrainTris[i], x, z);
        if(y !== null && y > best) best = y;
    }
    return best === -Infinity ? 0 : best;
}

// Is there any dune triangle under the point (x, z)
export function isOnTerrain(x: number, z: number): boolean {
    for(const i of trianglesAt(x, z)){
        if(heightInTriangle(terrainTris[i], x, z) !== null) return true;
    }
    return false;
}

// Naključna točka (x, z) kjerkoli na terenu, z odmikom od roba
function randomPointOnMap(margin: number): [number, number] {
    const maxX = gridMinX + gridCols * CELL_SIZE;
    const maxZ = gridMinZ + gridRows * CELL_SIZE;
    const x = gridMinX + margin + Math.random() * (maxX - gridMinX - 2 * margin);
    const z = gridMinZ + margin + Math.random() * (maxZ - gridMinZ - 2 * margin);
    return [x, z];
}

export function randomSpawnPoint(
    margin: number,
    minDistStart: number,
    taken: [number, number][] = [], // already taken spots by other (obstacles)
    minDistTaken = 0, // minimum distance from already taken spots
    ): [number, number] | null {
    const [sx, , sz] = PLAYER_SPAWN;

    const sy = getGroundHeight(sx, sz);

    for (let tries = 0; tries < MAX_SPAWN_TRIES; tries++) {
        const [x, z] = randomPointOnMap(margin);
        if (!isOnTerrain(x, z)) continue;
        if (getGroundHeight(x, z) > sy + MAX_SPAWN_DIFF) continue;
        if (isSteepAt(x, z, MAX_SLOPE)) continue;
        if (Math.hypot(x - sx, z - sz) < minDistStart) continue;
        if (taken.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < minDistTaken)) continue; // is any object within taken too close?
        return [x, z];
    }
    return null;
}

function facesUp([a,b,c]: vec3[]): boolean {
    return (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
}

export function probeGround(x: number, z: number, feetY: number, height:number) {
    const limit = feetY + STEP_HEIGHT;
    let floor = 0;
    let above = Infinity;
    let aboveIsTop = false;

    for (const i of trianglesAt(x,z)) {
        const tri = terrainTris[i];
        const y = heightInTriangle(tri, x, z);
        if (y === null) continue;

        if (y <= limit) {
            if (facesUp(tri) && y > floor) floor = y;
        } else if (y < above) {
            above = y;
            aboveIsTop = facesUp(tri);
        }
    }

    // top face above means dino is inside a rock, underside means an overhang
    const blocked = above !== Infinity && (aboveIsTop || above - floor < height);
    return { floor, ceiling: above, blocked };
}