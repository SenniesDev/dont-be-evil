import { vec3 } from "gl-matrix";
import type { Scene } from "../Scene.ts";
import { Camera } from "../components/Camera.ts";
import { Transform, TransformType } from "../components/Transform.ts";
import { getGroundHeight } from "./Terrain.ts";
import { getPlayerPosition, getPlayerYaw } from "./Player.ts";

//Kamera tretje osebe. Kamera vedno stoji za dinom

// ------Nastavitve ------ //
const CAM_DISTANCE = 10;            // razdalja kamere od tarče/igralca
const CHEST_HEIGHT = 1;            // kamera gleda v prsi, ne v noge
const MIN_ABOVE_GROUND = 0.5;      // kamera mora biti saj 0.5 nad dunom


// ------ Stanje kamere ------ //
let cameraTransform: Transform;
let pitch = 0.4;                   // kot kamere nad obzorjem RADIANi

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
export function updateCamera() {

    // kam gleda igralec 
    const yaw = getPlayerYaw();
    const forward = vec3.fromValues(Math.sin(yaw), 0, Math.cos(yaw));//sin2 +cos2=1

    //kamera na krogli okoli igralca 
    const p = getPlayerPosition();
    const target = vec3.fromValues(p[0], p[1] + CHEST_HEIGHT, p[2]);// gleda v prsa  

    const horizontal = Math.cos(pitch) * CAM_DISTANCE;   // kako daleč zadaj
    const vertical   = Math.sin(pitch) * CAM_DISTANCE;   // kako visoko nad prsmi

    let camX = target[0] - forward[0] * horizontal;
    let camY = target[1] + vertical;
    let camZ = target[2] - forward[2] * horizontal;

    // --- kamera ne sme v dune
    const minY = getGroundHeight(camX, camZ) + MIN_ABOVE_GROUND;
    if (camY < minY) camY = minY;// nastavi na prejsnjo 

    cameraTransform.location = vec3.fromValues(camX, camY, camZ);
    cameraTransform.target = target;
}