struct VertexInput {
    @location(0) position: vec3f,
    @location(1) normal: vec3f,
    @location(2) uv: vec2f,
    @location(3) tangent: vec3f,
    @location(6) color: vec3f,
}

struct SkinnedVertexInput {
    @location(0) position: vec3f,
    @location(1) normal: vec3f,
    @location(2) uv: vec2f,
    @location(3) tangent: vec3f,
    @location(4) joints: vec4u,
    @location(5) weights: vec4f,
    @location(6) color: vec3f,
}

struct VertexOutput {
   @builtin(position) position: vec4f, 
   @location(0) uv: vec2f,
   @location(1) color: vec3f,
   @location(2) normal: vec3f,
   @location(3) toCamera: vec3f,
}

struct Camera {
    view: mat4x4f,
    projection: mat4x4f
}

struct Model {
    matrix: mat4x4f,
}

@group(0) @binding(0) var<uniform> camera: Camera;
@group(1) @binding(0) var<uniform> model: Model;

struct MaterialData {
    color: vec4f,
    emissive: vec4f,
}

@group(2) @binding(0) var<uniform> material: MaterialData;
@group(2) @binding(1) var baseTexture: texture_2d<f32>;
@group(2) @binding(2) var textureSampler: sampler;
@group(3) @binding(0) var<storage, read> jointMatrices: array<mat4x4f>;

// ------ sonce ------- /// 
const LIGHT_DIR   = vec3f(0.2, -1.0 , 0.3);// smer
const LIGHT_COLOR = vec3f(1.4, 1.3, 1.15);// barve 
const AMBIENT     = vec3f(0.45, 0.45, 0.5); // light in shadows

// ------ material phong ------ // 
const KD = 1.0; // diffuse strength
const KS = 0.15; // specular strength
const SHININESS = 16.0; // highlights

const EXPOSURE = 0.8;

fn aces(x: vec3f) -> vec3f{
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14),
     vec3f(0.0), vec3f(1.0));
}

fn cameraPosition() -> vec3f {
    let r = mat3x3f(camera.view[0].xyz, camera.view[1].xyz, camera.view[2].xyz);
    return -(transpose(r) * camera.view[3].xyz);
}


@vertex
fn vertex(input: VertexInput) -> VertexOutput {
    let world = model.matrix * vec4f(input.position, 1.0);

    var output: VertexOutput;

    output.position = camera.projection * camera.view * world;
    output.uv = input.uv;
    output.color = input.color;
    output.normal = (model.matrix * vec4f(input.normal, 0.0)).xyz; 
    output.toCamera = cameraPosition() - world.xyz;
    return output;
}

@vertex
fn vertexSkinned(input: SkinnedVertexInput) -> VertexOutput {
    let skin =
        input.weights.x * jointMatrices[input.joints.x] +
        input.weights.y * jointMatrices[input.joints.y] +
        input.weights.z * jointMatrices[input.joints.z] +
        input.weights.w * jointMatrices[input.joints.w];

    let world = model.matrix * skin * vec4f(input.position, 1.0);

    var output: VertexOutput;
    output.position = camera.projection * camera.view * world;
    output.uv = input.uv;
    output.color = input.color;
    output.normal = (model.matrix * skin * vec4f(input.normal, 0.0)).xyz;
    output.toCamera =  cameraPosition() - world.xyz;
    return output;
}

@fragment
fn fragment(input: VertexOutput) -> @location(0) vec4f {
    let tex = textureSample(baseTexture, textureSampler, input.uv);
    let albedo = pow(tex.rgb, vec3f(2.2)) * input.color;   // to linear space

    let n = normalize(input.normal);      // normal
    let l = normalize(-LIGHT_DIR);        // towards light: l = −d
    let v = normalize(input.toCamera);    // towards viewer
    let r = reflect(-l, n);               // r = 2(l·n)n − l

    let nl = max(dot(n, l), 0.0);         // Lambert (diffuse)

    var spec = 0.0;                       // specular (r·v)^p
    if (nl > 0.0) {
        spec = pow(max(dot(r, v), 0.0), SHININESS);
    }

    // Phong: c = c_a·k_a + c_l·(k_d·(n·l) + k_s·(r·v)^p)
    let c = AMBIENT * albedo + LIGHT_COLOR * (KD * albedo * nl + KS * spec);

    let rim = pow(1.0 -max(dot(n, v), 0.0), 3.0);
    let glow = material.emissive.rgb * (1.0 + 2.0 *rim);

    let hdr = c * (1.0 - material.emissive.a) + glow;
    let screen = pow(aces(EXPOSURE * hdr), vec3f(1.0/2.2));

    let SKY = vec3f(0.80, 0.88, 0.95);                        // same as clearValue
    let dist = length(input.toCamera);                        // distance from camera
    let haze = clamp((dist - 30.0) / 150.0, 0.0, 0.7);        // 0 near, up to 70 % far away                  // gamma first
    return vec4f(mix(screen, SKY, haze), tex.a);              // blend toward the sky
}