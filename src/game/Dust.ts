import { vec3 } from "gl-matrix";
import type { Scene } from "../Scene.ts";
import { Transform } from "../components/Transform.ts";
import { loadModel } from "./loadGlb.ts";
import { getGroundHeight } from "./Terrain.ts";
import { getPlayerPosition, getPlayerYaw, isPlayerOnGround } from "./Player.ts";

const MAX_PARTICLES = 30; // stevilo delcev
const SPAWN_RATE = 25; // delci na sekundo ko se premika 
const LIFE = 0.3;  // zivljenje delca v sekundah
const SIZE = 0.1; // zacetna velikost
const GRAVITY = 4; // teza da gre gor oz da leti 
const BEHIND =  0.4; // koliko od dinota se spawnajo delci 
const SPREAD = 1; // randomizirano stransko spawnanje delcev


interface Particle {
    t: Transform;
    vel: vec3;
    age: number;
    alive: boolean;
}

const particles: Particle[] = [];
let spawnAcc = 0; 

// More se klicat pred craateBUffer

export async function loadDust(scene: Scene){
    for(let i = 0; i < MAX_PARTICLES; i++){
        const{root} = await loadModel("data/token.glb", scene);
        const t =  root.getComponent(Transform)!;
        t.scale = vec3.fromValues(0, 0, 0);
        particles.push({t, vel: vec3.create(), age:0, alive:false})
    }
}

function spawn() {
    const p = particles.find((p) => !p.alive);
    if(!p) return;  // ce je polno preskoci 

    const pos = getPlayerPosition();
    const yaw = getPlayerYaw();
    const x = pos[0] - Math.sin(yaw) * BEHIND + (Math.random() -0.5) * SPREAD;
    const z = pos[2] - Math.cos(yaw) * BEHIND + (Math.random() -0.5) * SPREAD;

    p.t.location = vec3.fromValues(x, getGroundHeight(x, z) + 0.1, z);
    p.vel = vec3.fromValues(
        (Math.random() - 0.5) *1.5, 
        1.5 + Math.random() * 1.5,
        (Math.random() - 0.5) * 1.5);
    p.age = 0;
    p.alive = true;
}


export function updateDust(dt: number){
    if(isPlayerOnGround()) {
        spawnAcc += SPAWN_RATE * dt;
        while(spawnAcc >= 1) {
            spawn(); spawnAcc -= 1;
        }
    }

    for(const p of particles){
        if(!p.alive) continue;

        p.age += dt;
        if(p.age >= LIFE) {
            p.alive = false;
            p.t.scale = vec3.fromValues(0, 0, 0);
            continue;
        }

        p.vel[1] -= GRAVITY * dt;
        const l = p.t.location;
        p.t.location = vec3.fromValues(
            l[0] +p.vel[0] * dt,
            l[1] +p.vel[1] * dt,
            l[2] +p.vel[2] * dt);

        const s = SIZE * (1 - p.age / LIFE);
        p.t.scale = vec3.fromValues(s, s, s);
    }
}

export function resetDust(){
    for(const p of particles) {
        p.alive = false;
        p.t.scale = vec3.fromValues(0 ,0 , 0);
    }
    spawnAcc = 0;
}