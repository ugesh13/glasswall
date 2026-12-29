import { BufferAttribute, BufferGeometry } from "three";

const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const ARRAY: Record<number, new (b: ArrayBuffer, at: number, n: number) => Float32Array | Uint16Array | Uint32Array> = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array };
/** Names in the file and in the shaders. The ones with an underscore are written by the scripts in blender/. */
const NAME: Record<string, string> = { POSITION: "position", NORMAL: "normal", TEXCOORD_0: "uv", _MIDDLE: "aMiddle", _DICE: "aDice", _TINT: "aTint" };

interface Gltf {
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
  meshes: { name: string; primitives: { attributes: Record<string, number>; indices?: number }[] }[];
}

/** Reads the plain .glb files that the Blender scripts write: shapes only, no pictures, no animation, no compression.
 *  The loader that comes with three.js can do much more, but it is larger than the model itself. */
export function readModel(file: ArrayBuffer): Map<string, BufferGeometry> {
  const view = new DataView(file);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error("not a glb file");
  const length = view.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, length))) as Gltf;
  const start = 20 + length + 8;
  const read = (index: number): BufferAttribute => {
    const a = gltf.accessors[index]!, v = gltf.bufferViews[a.bufferView]!, size = SIZE[a.type], Type = ARRAY[a.componentType];
    if (!size || !Type || v.byteStride) throw new Error("this glb needs a full loader");
    return new BufferAttribute(new Type(file, start + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), a.count * size), size);
  };
  return new Map(gltf.meshes.map((mesh) => {
    const shape = new BufferGeometry(), part = mesh.primitives[0]!;
    for (const [name, index] of Object.entries(part.attributes)) if (NAME[name]) shape.setAttribute(NAME[name], read(index));
    if (part.indices !== undefined) shape.setIndex(read(part.indices));
    return [mesh.name, shape];
  }));
}
