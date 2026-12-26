import { vec3 } from "gl-matrix";
import type { Scene } from "../Scene.ts";
import { Camera } from "../components/Camera.ts";
import { Transform, TransformType } from "../components/Transform.ts";
import { getGroundHeight } from "./Terrain.ts";
import { getPlayerPosition, getPlayerYaw } from "./Player.ts";

//Kamera tretje osebe. Kamera vedno stoji za dinom

// ------Nastavitve ------ //
const CAM_DISTANCE = 7;            // razdalja kamere od tarče/igralca
const CHEST_HEIGHT = 2;            // kamera gleda v prsi, ne v noge
const MIN_ABOVE_GROUND = 0.5;      // kamera mora biti saj 0.5 nad dunom


// ------ Stanje kamere ------ //
let cameraTransform: Transform;
let pitch = 0.4;                   // kot kamere nad obzorjem RADIANi

const FOLLOW_SPEED = 8 // kako hitro camera ujame pravo pozicijo
const LOOK_SPEED = 15 // kako hitro pogleda v tocko 

let camPos: vec3 | null = null
let lookPos: vec3 | null = null

// Poišče kamero v sceni in jo nastavi
export function setupCamera(scene: Scene) {
    const cameraEntity = scene.getEntitiesByComponent(Camera)[0];
    if (!cameraEntity) throw Error("No camera in scene!");

    cameraTransform = cameraEntity.getComponent(Transform)!;
    cameraTransform.transformType = TransformType.LookAt;   //kamera vedno gleda v tarčo
    cameraTransform.up = vec3.fromValues(0, 1, 0);          // glTF je Yup

    const camera = cameraEntity.getComponent(Camera)!;
    camera.fovy = 75 * Math.PI / 180;// 75° / navpicni zorni kot 
    camera.far = 1000;             // vidi do 1000 enot daleč
}

// Pokliče se vsako sličico PO !!! updatePlayer
export function updateCamera(dt: number) {

    // kam gleda igralec 
    const yaw = getPlayerYaw();
    const forward = vec3.fromValues(Math.sin(yaw), 0, Math.cos(yaw));//sin2 +cos2=1

    //kamera na krogli okoli igralca 
    const p = getPlayerPosition();
    const target = vec3.fromValues(p[0], p[1] + CHEST_HEIGHT, p[2]);// gleda v prsa  

    const horizontal = Math.cos(pitch) * CAM_DISTANCE;   // kako daleč zadaj
    const vertical   = Math.sin(pitch) * CAM_DISTANCE;   // kako visoko nad prsmi

    const desired =  vec3.fromValues(
        target[0] - forward[0] * horizontal,
        target[1] + vertical,
        target[2] - forward[2] * horizontal);
    
    if(!camPos || !lookPos){
        camPos = vec3.clone(desired)
        lookPos = vec3.clone(target)
    }

    //linear Interpolation 
    vec3.lerp(camPos, camPos, desired, 1 -Math.exp(-FOLLOW_SPEED * dt));
    vec3.lerp(lookPos, lookPos, target, 1 - Math.exp(-LOOK_SPEED * dt));

    const minY = getGroundHeight(camPos[0], camPos[2]) + MIN_ABOVE_GROUND;
    if(camPos[1] < minY) camPos[1] = minY


    cameraTransform.location = vec3.clone(camPos); // clone da now vektor
    cameraTransform.target = vec3.clone(lookPos);
}

// ko igralec ponovno zacne igro kamero ponovno postavi za dinom

export function resetCamera() {
    camPos = null;
    lookPos = null;
}