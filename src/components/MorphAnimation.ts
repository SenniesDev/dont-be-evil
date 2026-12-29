import { Mesh } from "./Mesh.ts";
import type { Entity } from "../Entity.ts";
import { FLOATS_PER_VERTEX } from "../game/Terrain.ts";

let time = 0;

export function animateMorph(entity: Entity, dt: number) {
    const mesh = entity.getComponent(Mesh);
    const anim = mesh?.morphAnimation;
    if (!mesh || !anim) return;

    const { times, weights } = anim;
    time = (time + dt) % times[times.length - 1];
    let i = 1;
    while (i < times.length - 1 && times[i] < time) i++;
    const t = Math.min(Math.max((time - times[i - 1]) / (times[i] - times[i - 1]), 0), 1);
    const w = weights[i - 1] + (weights[i] - weights[i - 1]) * t;

    for (const prims of mesh.primitives.values()) {
        for (const prim of prims) {
            const m = prim.morph;
            if (!m) continue;
            for (let v = 0; v < m.positions.length / 3; v++) {
                const o = v * FLOATS_PER_VERTEX;
                for (let c = 0; c < 3; c++) {
                    prim.vertices[o + c] = m.base[o + c] + w * m.positions[v * 3 + c];
                    if (m.normals) prim.vertices[o + 3 + c] = m.base[o + 3 + c] + w * m.normals[v * 3 + c];
                }
            }
            prim.verticesDirty = true;
        }
    }
}