import { beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/src/db/client";
import { getProfileDetail, listProfiles } from "@/src/db/profile-queries";
import { seedDatabase } from "@/src/db/seed";
import { createTestD1Harness, type TestD1Harness } from "./d1-test-harness";

describe("Profile leaderboard and detail queries", () => {
  let harness: TestD1Harness;

  beforeEach(async () => {
    harness = createTestD1Harness();
    const db = createDb(harness.d1);
    await seedDatabase(db);
    harness.resetQueryCount();
  });

  it("lists profiles sorted by trackedStarsSum descending within D1 query budget", async () => {
    const db = createDb(harness.d1);
    const result = await listProfiles(db, { sort: "tracked-stars", page: 1, pageSize: 10 });

    expect(result.items.length).toBe(6);
    expect(result.totalCount).toBe(6);
    expect(result.hasNextPage).toBe(false);
    for (let i = 1; i < result.items.length; i += 1) {
      expect(result.items[i - 1]!.trackedStarsSum).toBeGreaterThanOrEqual(
        result.items[i]!.trackedStarsSum,
      );
    }
    expect(result.items[0]!.handle).toBe("sindresorhus");
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);
  });

  it("lists profiles sorted by followers descending", async () => {
    const db = createDb(harness.d1);
    const result = await listProfiles(db, { sort: "followers", page: 1, pageSize: 10 });

    expect(result.items.length).toBe(6);
    for (let i = 1; i < result.items.length; i += 1) {
      expect(result.items[i - 1]!.followers).toBeGreaterThanOrEqual(
        result.items[i]!.followers,
      );
    }
    expect(result.items[0]!.handle).toBe("sindresorhus");
    expect(result.items[1]!.handle).toBe("vercel");
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);
  });

  it("filters profiles by accountType and paginates results", async () => {
    const db = createDb(harness.d1);

    const users = await listProfiles(db, { accountType: "User", page: 1, pageSize: 10 });
    expect(users.items.length).toBe(1);
    expect(users.totalCount).toBe(1);
    expect(users.items.every((p) => p.accountType === "User")).toBe(true);

    const orgsPage1 = await listProfiles(db, {
      accountType: "Organization",
      page: 1,
      pageSize: 2,
    });
    expect(orgsPage1.items.length).toBe(2);
    expect(orgsPage1.totalCount).toBe(5);
    expect(orgsPage1.hasNextPage).toBe(true);
    expect(orgsPage1.items.every((p) => p.accountType === "Organization")).toBe(true);

    const orgsPage3 = await listProfiles(db, {
      accountType: "Organization",
      page: 3,
      pageSize: 2,
    });
    expect(orgsPage3.items.length).toBe(1);
    expect(orgsPage3.hasNextPage).toBe(false);
  });

  it("loads profile detail case-insensitively with owned repositories sorted by stars DESC", async () => {
    const db = createDb(harness.d1);
    const detail = await getProfileDetail(db, "VeRcEl");

    expect(detail).not.toBeNull();
    expect(detail!.profile.handle).toBe("vercel");
    expect(detail!.profile.accountType).toBe("Organization");
    expect(detail!.repositories.length).toBe(2);
    expect(detail!.repositories[0]!.name).toBe("next.js");
    expect(detail!.repositories[1]!.name).toBe("ai");
    expect(detail!.repositories[0]!.stars).toBeGreaterThanOrEqual(
      detail!.repositories[1]!.stars,
    );
    expect(detail!.repositories[0]!.categories?.length).toBeGreaterThanOrEqual(1);
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);
  });

  it("returns null for unknown or empty profile handles within query budget", async () => {
    const db = createDb(harness.d1);
    const missing = await getProfileDetail(db, "does-not-exist-handle");
    expect(missing).toBeNull();

    const blank = await getProfileDetail(db, "   ");
    expect(blank).toBeNull();
    expect(harness.getQueryCount()).toBeLessThanOrEqual(3);
  });
});
