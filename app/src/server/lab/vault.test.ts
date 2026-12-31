import { expect, it } from "vitest";
import { labDatabase } from "../../../tests/fixtures/lab-database";
import { savedSettings, updateSettings, withSettings } from "./vault";

it("keeps installation secrets encrypted, rejects a stale editor and reopens with the same key", async () => {
  const { DB, sqlite } = labDatabase();
  const env = { DB, BETTER_AUTH_SECRET: "unit-test-vault".repeat(3) };
  const values = {
    GOOGLE_CLIENT_SECRET: "fixture-secret",
    GOOGLE_CLIENT_ID: "test.apps.googleusercontent.com",
  };
  await withSettings(async () => {
    expect(await updateSettings(env, "google", values, 0)).toBe(true);
    expect(
      await updateSettings(env, "google", { GOOGLE_CLIENT_SECRET: "stale" }, 0),
    ).toBe(false);
  });
  const raw = String(
    sqlite.prepare("SELECT value FROM lab_settings").get()?.value,
  );
  expect(raw).not.toContain("fixture-secret");
  const fresh = await savedSettings({ ...env }, "google");
  expect(fresh.values).toEqual(values);
  await expect(
    savedSettings({ ...env, BETTER_AUTH_SECRET: "wrong".repeat(10) }, "google"),
  ).rejects.toThrow();
  sqlite.exec("UPDATE lab_settings SET verified_at=123");
  expect(await updateSettings(env, "google", values, fresh.revision)).toBe(
    true,
  );
  expect(
    sqlite.prepare("SELECT verified_at FROM lab_settings").get()?.verified_at,
  ).toBeNull();
  const next = await savedSettings(env, "google");
  expect(next.revision).toBeGreaterThan(fresh.revision);
  expect(await updateSettings(env, "google", null, next.revision)).toBe(true);
  expect((await savedSettings(env, "google")).revision).toBe(0);
});
