import {vec3} from "gl-matrix";



// Osno poravnan očrtan okvir(AABB)- najmanjši in največji X, Y, Z
export interface AABB {
    min: vec3;
    max: vec3;
}

//ali se skatli sekata; cactus, datatoken, Player
export function aabbVsAabb(a: AABB, b: AABB): boolean {
    return a.min[0] <= b.max[0] && a.max[0] >= b.min[0]
        && a.min[1] <= b.max[1] && a.max[1] >= b.min[1]
        && a.min[2] <= b.max[2] && a.max[2] >= b.min[2];
}

// za koliko odriniti ; player(ovire)
export function pushOutXZ(a: AABB, b: AABB): [number, number] {
    // koliko more poriniti s
    const toPlusX  = b.max[0] - a.min[0];   
    const toMinusX = a.max[0] - b.min[0];   
    const toPlusZ  = b.max[2] - a.min[2];
    const toMinusZ = a.max[2] - b.min[2];


    // porine po krajsi poti 
    const pushX = toPlusX < toMinusX ? toPlusX : -toMinusX;   
    const pushZ = toPlusZ < toMinusZ ? toPlusZ : -toMinusZ; 

    // po osi z manjšim prekrivanjem
    return Math.abs(pushX) < Math.abs(pushZ) ? [pushX, 0] : [0, pushZ];
}

