import type { Scene } from "../Scene.ts";
import { vec3 } from "gl-matrix";
import { randomSpawnPoint } from "./Terrain.ts";
import { placeModel } from "./Obstacles.ts";
import { getPlayerAABB } from "./Player.ts";
import { aabbVsAabb } from "./Collisions.ts";
import type { AABB } from "./Collisions.ts";
//Ob nalaganju po mapi nakljucno postavi do NUM_CAC kaktusov tako, da niso
//preblizu začetka, tokenov ali drug drugemu
//Preveri ali se dino dotika katerega kaktusa

const CACTUS_MODEL = "data/cactus.gltf";
const CACTUS_SCALE = 0.6;
const NUM_CAC = 160;             
const MAP_MARGIN = 10;
const MIN_DIST_START = 10;
const HITBOX_SHRINK = 0.15;               

const cacti: AABB[] = []; // shranjevanje aabb kaktusov 

//
export async function loadCacti(scene: Scene){
    for(let i = 0; i < NUM_CAC; i++){
        const point = randomSpawnPoint(MAP_MARGIN, MIN_DIST_START);
        if(!point) break;
        const [x, z] = point;

        const box = await placeModel(scene, CACTUS_MODEL, x, z, CACTUS_SCALE);
        cacti.push(shrink(box, HITBOX_SHRINK));
    }
}

// poklice vsako slicico dotik kaktusa = nova igra

// Ali se dino trenutno dotika kateregakoli kaktusa?
export function touchingCactus(): boolean {
    const me = getPlayerAABB();
    for (const box of cacti) {
        if (aabbVsAabb(me, box)) return true;
    }
    return false;
}

//zmanša aabb po x in z na vsaki strani 
function shrink(box: AABB, amount: number) : AABB {
    return{
        min: vec3.fromValues(box.min[0]+ amount, box.min[1], box.min[2] +amount),
        max: vec3.fromValues(box.max[0] - amount, box.max[1], box.max[2] - amount),
    }
}



