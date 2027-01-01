import { vec3, quat } from "gl-matrix";
import type { Scene } from "../Scene.ts";
import type { Entity } from "../Entity.ts";
import { Transform } from "../components/Transform.ts";
import { isKeyDown } from "../systems/InputSystem.ts";
import { loadModel } from "./loadGlb.ts";
import { getGroundHeight, isOnTerrain, isPartOf, probeGround, PLAYER_NAME } from "./Terrain.ts";
import type { AABB } from "./Collisions.ts";
import { aabbVsAabb, pushOutXZ } from "./Collisions.ts";
import { getObstacles } from "./Obstacles.ts";
import { Mesh } from "../components/Mesh.ts";
import { animateMorph } from "../components/MorphAnimation.ts"

// ------ Nastavitve ------ //

const WALK_SPEED = 25;
const TURN_SPEED = 2.5;
const RUN_SPEED = 35;
const JUMP_SPEED = 25;          // hitrost skoka gor
const GRAVITY = 50;            // kako hitro pade nazaj dol
const MAX_SLOPE_DEG = 45; // najbolj strmo kar lahko prehodi
const MAX_SLOPE= Math.tan(MAX_SLOPE_DEG * Math.PI / 180);// tooSteep
const PROBE = 0.5 // koliko naprej merimo 
const PLAYER_RADIUS = 0.9;
const PLAYER_HEIGHT = 2.5;
const MAX_MOVE = 0.4;          // largest horizontal move per sub-step
const LEDGE_HEIGHT = 1;        // a bigger drop than this makes him fall (same as STEP_HEIGHT)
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
export async function loadPlayer(s: Scene, mapEntities: Entity[]) {
    scene = s;

    const { root, entities } = await loadModel("data/01-Dino.gltf", scene);
    player = root;
    animated = entities.find(e => e.getComponent(Mesh)?.morphAnimation);

    playerTransform = player.getComponent(Transform)!;
    const [x, , z] = PLAYER_SPAWN;
    playerTransform.location = vec3.fromValues(x, getGroundHeight(x, z), z);
    playerTransform.scale = vec3.fromValues(1,1,1);
}


// Height of the ground near the player's feet (ignores overhangs above him)
function floorAt(x: number, z: number, feetY: number): number {
    // look a bit higher than the feet, so that steep slopes are still measured
    return probeGround(x, z, feetY + 1, PLAYER_HEIGHT).floor;
}

/*
function tooSteep(fromX: number, fromZ: number, toX: number, toZ: number, feetY: number): boolean {
    const dx = toX - fromX;
    const dz = toZ - fromZ;
    const dist = Math.hypot(dx, dz);
    if(dist === 0) return false;  ///ne premika se ni klanca

    const aheadX = fromX + (dx / dist) * PROBE;
    const aheadZ = fromZ + (dz / dist) * PROBE;

    const rise = floorAt(aheadX, aheadZ, feetY) - floorAt(fromX, fromZ, feetY);
    return rise/PROBE > MAX_SLOPE;
}
 */

// helper function for calculating steepness
// without feetY it uses the highest surface (used for spawning)
export function isSteepAt(x: number, z: number, slope: number, feetY?: number): boolean {
    const h = (px: number, pz: number) =>
        feetY === undefined ? getGroundHeight(px, pz) : floorAt(px, pz, feetY);
    const gx = (h(x + PROBE, z) - h(x - PROBE, z)) / (2 * PROBE);
    const gz = (h(x, z + PROBE) - h(x, z - PROBE)) / (2 * PROBE);
    return Math.hypot(gx, gz) > slope;
}

// Can the player move horizontally from (x, z) to (toX, toZ)?
function canMove(x: number, z: number, toX: number, toZ: number, feetY: number): boolean {
    if(!isOnTerrain(toX, toZ)) return false;

    const target = probeGround(toX, toZ, feetY, PLAYER_HEIGHT);
    if(target.blocked) return false;                    // rock, or not enough headroom
    if(!onGround && target.floor <= feetY) return true; // jumping above the ground

    const uphill = floorAt(toX, toZ, feetY) > floorAt(x, z, feetY) + 0.001;
    return !(uphill && isSteepAt(toX, toZ, MAX_SLOPE, feetY));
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
    const forwardX = Math.sin(yaw);
    const forwardZ = Math.cos(yaw);

    let [x, y, z] = playerTransform.location;

    // --- jump ---
    if (isKeyDown("Space") && onGround && !isSteepAt(x, z, MAX_SLOPE, y)) {
        velocityY = JUMP_SPEED;
        onGround = false;
    }

    // Move in small sub-steps, so a slow frame can't skip through rocks or slopes
    const distance = moveSpeed * dt;
    const steps = Math.max(1, Math.ceil(distance / MAX_MOVE));
    const stepDt = dt / steps;
    const stepLength = distance / steps;

    for (let i = 0; i < steps; i++) {
        //----- horizontal: try the full move, then only X or only Z (slide along edges)
        const newX = x + forwardX * stepLength;
        const newZ = z + forwardZ * stepLength;

        if (canMove(x, z, newX, newZ, y)) {
            x = newX;
            z = newZ;
        } else if (canMove(x, z, newX, z, y)) {
            x = newX;
        } else if (canMove(x, z, x, newZ, y)) {
            z = newZ;
        }

        // --- trki z ovirami: AABB proti AABB, odziv = razmik ---
        playerTransform.location = vec3.fromValues(x, y, z);
        for (const box of getObstacles()) {
            const me = getPlayerAABB();
            if (aabbVsAabb(me, box)) {
                const [pushX, pushZ] = pushOutXZ(me, box);
                x += pushX;
                z += pushZ;
                playerTransform.location = vec3.fromValues(x, y, z);
            }
        }

        // --- vertical ---
        const { floor, ceiling } = probeGround(x, z, y, PLAYER_HEIGHT);

        // walked off a ledge
        if (onGround && y - floor > LEDGE_HEIGHT) {
            onGround = false;
            velocityY = 0;
        }

        if (onGround) {
            //hoja noge vedno na površini
            y = floor;
        } else {
            // v zraku gravitacija in pristanek, ko doseže tla
            velocityY -= GRAVITY * stepDt;
            y += velocityY * stepDt;

            // bumped his head
            if (y + PLAYER_HEIGHT > ceiling) {
                y = ceiling - PLAYER_HEIGHT;
                velocityY = Math.min(velocityY, 0);
            }

            if (y <= floor) {
                y = floor;
                velocityY = 0;
                onGround = true;
            }
        }
    }

    playerTransform.location = vec3.fromValues(x, y, z);
    playerTransform.rotation = quat.setAxisAngle(quat.create(), [0, 1, 0], yaw);

    if (Math.random() < 0.02) {
        console.log("animated:", animated?.name, "onGround:", onGround);
    }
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
    const [x, , z] = PLAYER_SPAWN;
    playerTransform.location = vec3.fromValues(x, getGroundHeight(x, z), z);
    playerTransform.rotation = quat.setAxisAngle(quat.create(), [0, 1, 0], yaw);
}