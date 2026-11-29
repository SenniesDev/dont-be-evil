import { vec3 } from "gl-matrix";
import type { Scene } from "../Scene.ts";
import type { Entity } from "../Entity.ts";
import { Transform } from "../components/Transform.ts";
import { loadModel } from "./loadGlb.ts";
import { getGroundHeight, randomSpawnPoint } from "./Terrain.ts";
import { getPlayerAABB } from "./Player.ts";
import { aabbVsAabb } from "./Collisions.ts";
import type { AABB } from "./Collisions.ts";




const TOKEN_SCALE = 0.3;
const FLOATING = 1.0;
const NUM_TOKENS = 1;
const MAP_MARGIN = 15;          // tokens not too close to the map edge
const MIN_DIST_PALYER = 9;

const tokens: Entity[] = [];
const allTokens: Entity[] = [];


const TOKEN_HALF = TOKEN_SCALE;// kako blizu more igralec priti da collecta token 
 

let tokenScene : Scene;    // Scene za odstranjevanje tokenov
let collected = 0; // koliko tokenov ima player
let total = 0; // koliko tokenov je bilo na startu 
const counterElement = document.getElementById('tokens');

export async function loadTokens(scene: Scene) {
    tokenScene = scene;

    const positions = randomPosition();

    for(const pos of positions){

        const { root: token } = await loadModel("data/token.gltf", scene);

        const tokenTransform = token.getComponent(Transform)!;
        tokenTransform.scale = vec3.fromValues(TOKEN_SCALE, TOKEN_SCALE, TOKEN_SCALE);
        tokenTransform.location = pos;

        tokens.push(token);
        allTokens.push(token);
    }

    total = tokens.length; // koliko je vseh tokenov
    updateCounter();
}

// POišče pozicije mest ker so tokeni

function randomPosition(): vec3[] {
    const result: vec3[] = [];

    for(let i = 0; i < NUM_TOKENS; i++){
        const point = randomSpawnPoint(MAP_MARGIN, MIN_DIST_PALYER);
        if(!point) break;
        const [x, z] = point;

        const y = getGroundHeight(x, z) + FLOATING;
        result.push(vec3.fromValues(x, y, z));

    }

    return result;
}

export function updateTokens() { 
    const player =  getPlayerAABB();

    for(let i = tokens.length - 1; i >= 0 ; i--){
        const token = tokens[i];
        const loc = token.getComponent(Transform)!.location;

        const tokenBox: AABB = {
            min: vec3.fromValues(loc[0] - TOKEN_HALF, loc[1] - TOKEN_HALF, loc[2] - TOKEN_HALF),
            max: vec3.fromValues(loc[0] + TOKEN_HALF, loc[1] + TOKEN_HALF, loc[2] + TOKEN_HALF),
        };

        if(aabbVsAabb(tokenBox, player)){
            tokenScene.removeEntity(token);
            tokens.splice(i, 1);
            collected++;
            updateCounter();

            if(collected === total){
                console.log("VSI TOKENI SO POBRANI")
            }
        }
    }
  
}

function updateCounter() {
    if(counterElement) counterElement.textContent = `Žetoni: ${collected} / ${total}`;
}

export function getCollected() {
    return collected;
}

// Za novo igro: vsi žetoni nazaj v sceno, števec na 0
export function resetTokens() {
    for (const t of allTokens) {
        if (tokens.indexOf(t) === -1) tokenScene.addEntity(t);   // not among the active ones → add it back   // pobrane vrnemo v sceno
    }
    tokens.length = 0;              // izprazni seznam aktivnih
    tokens.push(...allTokens);   // in vanj daj vse
    collected = 0;
    updateCounter();
}

export function allTokensCollected() {
    return total > 0 && collected === total;
}

export function getTotal() {
    return total;
}