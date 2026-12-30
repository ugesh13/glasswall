import { describe, expect, it } from "vitest";
import { networkOf } from "@/lib/api/limits";
import { budgetOf, decide, REFUSED } from "@/lib/services/audit-budget";

const b = budgetOf(500);
const used = (day: number, network = 0, browser = 0) => ({ day, network, browser });

describe("who may still have a live audit today", () => {
  it("gives 500 audits a day, at most 200 to one network and 60 to one browser, and keeps the last 100 for newcomers", () => {
    expect(b).toEqual({ day: 500, network: 200, browser: 60, reserve: 100, newcomer: 5 });
  });

  it("stops exactly at each limit, not one earlier or later", () => {
    expect(decide(used(499), b)).toBeNull();
    expect(decide(used(500), b)).toBe("day");
    expect(decide(used(300, 199), b)).toBeNull();
    expect(decide(used(300, 200), b)).toBe("network");
    expect(decide(used(300, 60, 59), b)).toBeNull();
    expect(decide(used(300, 60, 60), b)).toBe("browser");
  });

  it("keeps the last part of the day for browsers that had fewer than 5 audits", () => {
    expect(decide(used(399, 100, 30), b)).toBeNull();
    expect(decide(used(400, 100, 30), b)).toBe("reserve");
    expect(decide(used(400, 100, 5), b)).toBe("reserve");
    expect(decide(used(400, 100, 4), b)).toBeNull();
    expect(decide(used(499, 100, 0), b)).toBeNull();
  });

  it("still lets one audit through when the whole day is only one", () => {
    expect(decide(used(0), budgetOf(1))).toBeNull();
    expect(decide(used(1), budgetOf(1))).toBe("day");
  });

  it("never sounds like an approval, and always says when it starts again", () => {
    expect(REFUSED.day).toBe("Audit capacity for today is used. It resets at 05:30 IST. This case stays unproven, and was not approved.");
    for (const text of Object.values(REFUSED)) expect(text).toMatch(/It resets at 05:30 IST\. This case stays unproven, and was not approved\.$/);
  });
});

describe("which visitors count as one network", () => {
  it("counts an IPv4 address as it is, and an IPv6 connection by its first half", () => {
    expect(networkOf("203.0.113.7")).toBe("203.0.113.7");
    // A home or phone connection owns the whole /64 and can take a new address in it for every request.
    expect(networkOf("2405:201:d00a:1034:a1b2:c3d4:e5f6:1")).toBe(networkOf("2405:201:d00a:1034::99"));
    expect(networkOf("2405:201:d00a:1034::99")).not.toBe(networkOf("2405:201:d00a:1035::99"));
    expect(networkOf("2405:0201:D00A:1034::1")).toBe(networkOf("2405:201:d00a:1034::1"));
    expect(networkOf("2001:db8::1")).toBe(networkOf("2001:db8:0:0:5::1"));
    expect(networkOf("::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(networkOf("local")).toBe("local");
  });
});
