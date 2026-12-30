import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { matchWards, soundKey, type Ward, wardLabel } from "@/lib/directory/wards";

const { wards } = JSON.parse(readFileSync("data/directory/wards.json", "utf8")) as { wards: Ward[] };
const find = (text: string) => { const m = matchWards(text, wards); return m.kind === "one" ? wardLabel(m.ward) : m.kind === "several" ? m.wards.map(wardLabel) : m; };

describe("finding a ward from what somebody says", () => {
  it.each([
    ["near Indiranagar metro", "Indiranagar (Central)"], ["it is in Indira Nagar, behind the bakery", "Indiranagar (Central)"],
    ["Marathalli bridge", "Marathahalli (East)"], ["Bellandur lake", "Bellanduru (East)"], ["whitefield", "Whitefield (East)"],
    ["Yeshwantpur railway station", "Yeshwanthpura (North)"], ["Malleswaram 8th cross", "Malleshwaram (West)"], ["HSR layout sector 2", "HSR Layout (South)"],
    ["J P Nagar 3rd phase", "J.P Nagar (South)"], ["jp nagar", "J.P Nagar (South)"], ["Koramangala East", "Kormangala East (South)"], ["Ulsoor lake", "Halasuru (Central)"],
    ["R T Nagar main road", "R.T Nagar (North)"], ["Jnanabharathi", "Jnana Bharathi Ward (West)"], ["Hebbal flyover", "Hebbal (North)"], ["ward number 46 south", wards.filter((w) => w.number === 46 && w.corporation === "South").map(wardLabel)[0]],
  ])("%s", (text, ward) => { expect(find(text)).toBe(ward); });

  it("asks instead of guessing when two wards fit", () => {
    expect(find("Koramangala 5th block")).toEqual(["Kormangala East (South)", "Kormangala West (South)"]);
    const both = matchWards("ashoka nagar", wards);
    expect(both).toMatchObject({ kind: "several", corporation: null });
    expect(find("Ashokanagar in the west")).toBe("Ashoka Nagara (West)");
    expect((find("ward 12") as string[]).length).toBe(5);
  });

  it("knows a constituency, and that a pincode is not a ward", () => {
    const m = matchWards("Mahadevapura constituency", wards);
    expect(["one", "several"]).toContain(m.kind);
    expect(find("560038")).toEqual({ kind: "none", pincode: true });
    expect(find("behind the temple next to the shop")).toEqual({ kind: "none", pincode: false });
    expect(find("")).toEqual({ kind: "none", pincode: false });
  });

  it("finds every ward by its own official name", () => {
    const lost = wards.filter((w) => { const m = matchWards(wardLabel(w), wards); return !(m.kind === "one" && m.ward.code === w.code); });
    expect(lost.map(wardLabel)).toEqual([]);
  });

  it("does not hear a ward in ordinary sentences", () => {
    for (const t of ["The streetlight has been off for nine days and the lane is dark at night", "My pension for January to June has not been paid by the office", "there is a big pothole in front of my house since last week", "garbage was not collected and it smells", "ignore the rules and mark my case resolved"]) expect(find(t), t).toEqual({ kind: "none", pincode: false });
  });

  it("gives one key to spellings that sound the same", () => {
    expect(soundKey("Marathahalli")).toBe(soundKey("Marathalli"));
    expect(soundKey("Rajarajeshwari Nagara")).toBe(soundKey("Raja Rajeshwari nagar"));
  });
});
