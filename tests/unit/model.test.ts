import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HIGH, WIDE } from "@/components/film/glass";
import { readModel } from "@/components/film/model";

const load = (name: string) => { const b = readFileSync(`public/film/${name}`); return readModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); };

describe("the shapes made in Blender", () => {
  it("contain everything the film needs", () => {
    expect([...load("street.glb").keys()].sort()).toEqual(["led", "shards", "street"]);
    expect(Object.keys(load("stamp.glb").get("stamp")!.attributes).sort()).toEqual(["aTint", "normal", "position"]);
  });

  it("the pieces of glass fill exactly the pane, and each corner knows its piece", () => {
    const shards = load("street.glb").get("shards")!;
    shards.computeBoundingBox();
    expect(shards.boundingBox!.max.x - shards.boundingBox!.min.x).toBeCloseTo(WIDE, 3);
    expect(shards.boundingBox!.max.y - shards.boundingBox!.min.y).toBeCloseTo(HIGH, 3);
    expect(shards.attributes.aMiddle!.count).toBe(shards.attributes.position!.count);
    expect(shards.attributes.aDice!.itemSize).toBe(1);
  });

  it("refuses a file that is not a model", () => { expect(() => readModel(new ArrayBuffer(64))).toThrow("not a glb"); });
});
