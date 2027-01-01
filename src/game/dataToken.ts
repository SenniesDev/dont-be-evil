import { vec3 } from "gl-matrix";
import type { Scene } from "../Scene.ts";
import type { Entity } from "../Entity.ts";
import { Transform } from "../components/Transform.ts";
import { loadModel } from "./loadGlb.ts";
import { getGroundHeight, randomSpawnPoint } from "./Terrain.ts";
import { getPlayerAABB } from "./Player.ts";
import { aabbVsAabb } from "./Collisions.ts";
import type { AABB } from "./Collisions.ts";
import { vec4 } from "gl-matrix";
import { Mesh } from "../components/Mesh.ts";
import { BasicMaterial } from "../data/Material.ts";
import {canPickUpTokens} from "./Popups.ts";




const TOKEN_SCALE = 0.3; // velikost tokena 
const FLOATING = 1.0; // koliko je nad peskom
const NUM_TOKENS = 10; // koliko tokenov // TEMPORARY NUMBER FOR VISUALIZATION PURPOSES ONLY
const MAP_MARGIN = 15;   // odmik od roba       
const MIN_DIST_PLAYER = 9; // minimalna oddaljenost od spawnaa
const MIN_DIST_BETWEEN = 15; // min distance between each token

const tokens: Entity[] = []; // ze pobrano zetoni 
const allTokens: Entity[] = []; // vsi zetoni za ponovno igro 


const TOKEN_HALF = TOKEN_SCALE;// kako blizu more igralec priti da collecta token 


let tokenScene : Scene;    // Scene za odstranjevanje tokenov
let collected = 0; // koliko tokenov ima player
let total = 0; // koliko tokenov je bilo na startu 
const counterElement = document.getElementById('tokens'); // html counter

// postavitev zetonoc na zacetku 
export async function loadTokens(scene: Scene) {
    tokenScene = scene;
    const positions = randomPosition();

    for(const pos of positions){

        const { root: token, entities } = await loadModel("data/token.gltf", scene);

        for (const e of entities) {
            const mesh = e.getComponent(Mesh);
            if (!mesh) continue;
            for (const prim of mesh.getPrimitivesByMaterial(BasicMaterial) ?? []) {
                (prim.material as BasicMaterial).emissive = vec4.fromValues(0.05, 3.5, 0.02, 1); //rdeckasto
            }
        }

        const tokenTransform = token.getComponent(Transform)!;
        tokenTransform.scale = vec3.fromValues(TOKEN_SCALE, TOKEN_SCALE, TOKEN_SCALE);
        tokenTransform.location = pos;

        tokens.push(token);
        allTokens.push(token);
    }

    total = tokens.length; // koliko je vseh tokenov
    updateCounter(); // dpda v counter
}

export const tokenSpots: [number, number][] = []; // x, z of all tokens

// Poisce nakljucne pozicije za elemente 
function randomPosition(): vec3[] {
    const result: vec3[] = [];

    for(let i = 0; i < NUM_TOKENS; i++){
        const point = randomSpawnPoint(MAP_MARGIN, MIN_DIST_PLAYER, tokenSpots, MIN_DIST_BETWEEN);
        if(!point) break;
        tokenSpots.push(point);
        const [x, z] = point;

        const y = getGroundHeight(x, z) + FLOATING;
        //console.log(y);
        result.push(vec3.fromValues(x, y, z));
    }
    return result;
}


// vsako slicico gleda ce je treba posodobit tokene
const tokenBox: AABB = { min: vec3.create(), max: vec3.create() } // Reusing bounding box - less lagspikes

export function updateTokens() { 
    const player =  getPlayerAABB();

    if(canPickUpTokens()) {
        for (let i = tokens.length - 1; i >= 0; i--) {
            const token = tokens[i];
            const loc = token.getComponent(Transform)!.location;

            vec3.set(tokenBox.min, loc[0] - TOKEN_HALF, loc[1] - TOKEN_HALF, loc[2] - TOKEN_HALF);
            vec3.set(tokenBox.max, loc[0] + TOKEN_HALF, loc[1] + TOKEN_HALF, loc[2] + TOKEN_HALF);

            if (aabbVsAabb(tokenBox, player)) {
                tokenScene.removeEntity(token);
                tokens.splice(i, 1);
                collected++;
                updateCounter();

                if (collected === total) {
                    console.log("VSI TOKENI SO POBRANI")
                }
            }
        }
    }
}

//obnavlja stevec zetonov
function updateCounter() {
    if(counterElement) counterElement.textContent = `Žetoni: ${collected} / ${total}`;
}

// koliko pobranih
export function getCollected() {
    return collected;
}

// nova igra in ponastavi zetone
export function resetTokens() {
    for (const t of allTokens) {
        if (tokens.indexOf(t) === -1) tokenScene.addEntity(t); // pobrane vrnemo v sceno
    }
    tokens.length = 0;              // izprazni seznam aktivnih
    tokens.push(...allTokens);   // in vanj daj vse
    collected = 0;
    updateCounter();
}

// ali so vsi pobrani 
export function allTokensCollected() {
    return total > 0 && collected === total;
}

// koliko vseh
export function getTotal() {
    return total;
}