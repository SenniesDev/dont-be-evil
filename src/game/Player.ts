import { vec3, quat } from "gl-matrix";
import type { Scene } from "../Scene.ts";
import type { Entity } from "../Entity.ts";
import { Transform } from "../components/Transform.ts";
import { isKeyDown } from "../systems/InputSystem.ts";
import { loadModel } from "./loadGlb.ts";
import { getGroundHeight, isOnTerrain, isPartOf, PLAYER_NAME } from "./Terrain.ts";
import type { AABB } from "./Collisions.ts";
import { aabbVsAabb, pushOutXZ } from "./Collisions.ts";
import { getObstacles } from "./Obstacles.ts";
import { Mesh } from "../components/Mesh.ts";
import { animateMorph } from "../components/MorphAnimation.ts"
import { BasicMaterial } from "../data/Material.ts";

// ------ Nastavitve ------ //

const WALK_SPEED = 25;
const TURN_SPEED = 2.5;
const RUN_SPEED = 35;
const JUMP_SPEED = 25;          // hitrost skoka gor
const GRAVITY = 50;            // kako hitro pade nazaj dol
const MAX_SLOPE_DEG = 50 // najbolj strmo kar lahko prehodi
const MAX_SLOPE= Math.tan(MAX_SLOPE_DEG * Math.PI / 180);// tooSteep
const PROBE = 0.2 // koliko naprej merimo 
const PLAYER_RADIUS = 0.9;
const PLAYER_HEIGHT = 2.5;
export const PLAYER_SPAWN = [0, 0, 0];

// ------ Stanje igralca (samo za to datoteko) ------ //
let scene: Scene;
let player: Entity;
let playerTransform: Transform;
let yaw = 0;                   // smer, v katero gleda (radiani)
let velocityY = 0;             // trenutna hitrost skoka
let onGround = true;
let animated: Entity | undefined;

// Naloži možička in ga postavi na začetek
export async function loadPlayer(s: Scene, entities: Entity[]) {
    scene = s;
    player = entities.find(e => !e.parent && e.name?.startsWith(PLAYER_NAME))!;
    const mesh = player.getComponent(Mesh)!;

    // texture missing from the map file
    const blob = await fetch("data/textures/dino-reference.png").then(r => r.blob());
    const texture = await createImageBitmap(blob, { colorSpaceConversion: "none" });
    for (const prim of mesh.getPrimitivesByMaterial(BasicMaterial) ?? []) {
        (prim.material as BasicMaterial).baseTexture = texture;
    }

    // walk animation missing from the map file
    if (!mesh.morphAnimation) {
        const weights = [0, 0.618, 0.956, 1, 1, 1, 1, 0.382, 0.044, 0, 0, 0, 0];
        mesh.morphAnimation = { times: weights.map((_, i) => i / 24), weights };
    }
    animated = player;

    playerTransform = player.getComponent(Transform)!;
    const [x, y, z] = PLAYER_SPAWN;
    playerTransform.location = vec3.fromValues(x, y, z);
    playerTransform.scale = vec3.fromValues(1, 1, 1);
}


function tooSteep(fromX: number, fromZ: number, toX: number, toZ:number): boolean {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const dist = Math.hypot(dx, dz);
    if(dist === 0) return false;  ///ne premika se ni klanca

    const aheadX = fromX + (dx / dist) * PROBE;
    const aheadZ = fromZ + (dz / dist) * PROBE;

    const rise = getGroundHeight(aheadX, aheadZ) - getGroundHeight(fromX,fromZ)
    return rise/PROBE > MAX_SLOPE;
}

// helper function for calculating steepness
export function isSteepAt(x: number, z: number, slope: number): boolean {
    const gx = (getGroundHeight(x + PROBE, z) - getGroundHeight(x - PROBE, z)) / (2 * PROBE);
    const gz = (getGroundHeight(x, z + PROBE) - getGroundHeight(x, z - PROBE)) / (2 * PROBE);
    return Math.hypot(gx, gz) > slope;
}

// Pokliče se vsako sličico: miška, gibanje, skok, animacija
export function updatePlayer(dt: number) {
    //-------turning with A/D--------------//
    if(isKeyDown("KeyA")) yaw += TURN_SPEED * dt;
    if(isKeyDown("KeyD")) yaw -= TURN_SPEED * dt;

    //--------speed : Shift = faster ------//
    const isRunning = isKeyDown("ShiftLeft");
    const moveSpeed = isRunning ? RUN_SPEED : WALK_SPEED;

    //-------- always forward in the direction he is facin ------//
    const forward = vec3.fromValues(Math.sin(yaw), 0, Math.cos(yaw));
    const step = moveSpeed * dt;
    const loc = playerTransform.location

    let newX = loc[0] + forward[0] * step;
    let newZ = loc[2] + forward[2] * step;

    //------ X in z preverimo posebej , da drsi ob robu, namesto da se zatakne 
    if(!isOnTerrain(newX, loc[2])) newX = loc[0];
    if(!isOnTerrain(newX, newZ)) newZ = loc[2];

    //----- toSteep
    const nextY = loc[1] + (velocityY - GRAVITY * dt) * dt;
    const hitsGround = onGround || getGroundHeight(newX, newZ) > nextY;
    if (hitsGround && tooSteep(loc[0], loc[2], newX, newZ)) {
        newX = loc[0];
        newZ = loc[2];
    }

    playerTransform.location = vec3.fromValues(newX, loc[1], newZ);

        // --- trki z ovirami: AABB proti AABB, odziv = razmik ---
    for (const box of getObstacles()) {
        const me = getPlayerAABB();
        if (aabbVsAabb(me, box)) {
            const [pushX, pushZ] = pushOutXZ(me, box);// se se ne uporablja 
            const l = playerTransform.location;
            playerTransform.location = vec3.fromValues(l[0] + pushX, l[1], l[2] + pushZ);
        }
    }



    const loc2 = playerTransform.location;

    // --- skakanje in višina tal ---
    if (isKeyDown("Space") && onGround && !isSteepAt(loc2[0], loc2[2], MAX_SLOPE)) {
        velocityY = JUMP_SPEED;
        onGround = false;
    }

    const groundY = getGroundHeight(loc2[0], loc2[2]);

    if (onGround) {
        //hoja noge vedno na površini dun
        playerTransform.location = vec3.fromValues(loc2[0], groundY, loc2[2]);
    } else {
        // v zraku gravitacija in pristanek, ko doseže tla
        velocityY -= GRAVITY * dt;
        let y = loc[1] + velocityY * dt;
        if (y <= groundY) {
            y = groundY;
            velocityY = 0;
            onGround = true;
        }
        playerTransform.location = vec3.fromValues(loc2[0], y, loc2[2]);
    }
    playerTransform.rotation = quat.setAxisAngle(quat.create(), [0, 1, 0], yaw);

    // Animation
    if(animated && onGround) animateMorph(animated, isRunning ? dt * 1.4 : dt) // running speed affects animation speed
}

//Kamera rabi te podatke,da ve kam naj gleda
export function getPlayerPosition() {
    return playerTransform.location;
}

export function getPlayerYaw() {
    return yaw;
}

export function isPlayerOnGround() {
    return onGround;
}

// AABB igralca škatla okoli njegove kapsule
const playerBox: AABB = { min: vec3.create(), max: vec3.create() }; // Reusing bounding box - less lagspikes

export function getPlayerAABB(): AABB {
    const p = playerTransform.location;
    vec3.set(playerBox.min, p[0] - PLAYER_RADIUS, p[1], p[2] - PLAYER_RADIUS);
    vec3.set(playerBox.max, p[0] + PLAYER_RADIUS, p[1] + PLAYER_HEIGHT, p[2] + PLAYER_RADIUS);
    return playerBox;
}

// Z novo igro - dino nazaj na začetek
export function resetPlayer() {
    yaw = 0;
    velocityY = 0;
    onGround = true;
    playerTransform.location = vec3.fromValues(0, getGroundHeight(0, 0), 0);
    playerTransform.rotation = quat.setAxisAngle(quat.create(), [0, 1, 0], yaw);
}