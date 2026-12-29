import type { Scene } from "../Scene.ts";
import { vec3 } from "gl-matrix";
import {CACTUS_NAME, isPartOf, randomSpawnPoint} from "./Terrain.ts";
import {computeAABB, placeModel} from "./Obstacles.ts";
import { getPlayerAABB } from "./Player.ts";
import { aabbVsAabb } from "./Collisions.ts";
import { tokenSpots } from "./dataToken.ts"
import type { AABB } from "./Collisions.ts";
import type {Entity} from "../Entity.ts";
import {Mesh} from "../components/Mesh.ts";
//Ob nalaganju po mapi nakljucno postavi do NUM_CAC kaktusov tako, da niso
//preblizu začetka, tokenov ali drug drugemu
//Preveri ali se dino dotika katerega kaktusa

const CACTUS_MODEL = "data/cactus.gltf"; // model
const CACTUS_SCALE = 0.6;// velikost modela
const NUM_CAC = 160;        // st. kaktusov     
const MAP_MARGIN = 10;     // odmik od roba mape
const MIN_DIST_START = 15; // oddaljenost od spawna
const HITBOX_SHRINK = 0.15;    // zoozanje skatle trka
const MIN_DIST_BETWEEN = 8; // min distance between cacti

const cacti: AABB[] = []; // shranjevanje aabb kaktusov

//postavitev kaktusov
/*
export async function loadCacti(scene: Scene){
    const spots: [number, number][] = [...tokenSpots]; // so the tokens AND cacti don't overlap

    for(let i = 0; i < NUM_CAC; i++){
        const point = randomSpawnPoint(MAP_MARGIN, MIN_DIST_START, spots, MIN_DIST_BETWEEN);// izbira tocke dokler ne najde prave
        if(!point) break;
        spots.push(point);
        const [x, z] = point;

        const box = await placeModel(scene, CACTUS_MODEL, x, z, CACTUS_SCALE);// postavi model
        cacti.push(shrink(box, HITBOX_SHRINK)); // da v seznam boxov
    }
    console.log(`Placed ${cacti.length} / ${NUM_CAC} cacti.`);
}
*/

// new loadCacti (no longer random positions assignment at the start)
export function loadCacti(entities: Entity[]) {
    for (const e of entities) {
        if (!isPartOf(e, CACTUS_NAME) || !e.getComponent(Mesh)) continue;
        cacti.push(shrink(computeAABB([e]), HITBOX_SHRINK));
    }
}

// Ali se dino dotika kaktusa 
export function touchingCactus(): boolean {
    const me = getPlayerAABB();
    for (const box of cacti) {
        if (aabbVsAabb(me, box)) return true;
    }
    return false;
}

// zmanša aabb po X in Z 
function shrink(box: AABB, amount: number) : AABB {
    return{
        min: vec3.fromValues(box.min[0]+ amount, box.min[1], box.min[2] +amount),
        max: vec3.fromValues(box.max[0] - amount, box.max[1], box.max[2] - amount),
    }
}



