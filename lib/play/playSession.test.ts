import { afterEach, expect, it, vi } from "vitest";
import { createMatch } from "./engine";
import { clearPlaySession, readPlaySession, writePlaySession } from "./playSession";

afterEach(() => vi.unstubAllGlobals());

it("keeps legacy bot games intact when a 3D match is saved or ended", () => {
  const storage = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  const classic = {
    match: createMatch("1v1", "double_six", 100, "classic"),
    botBrain: "pimc", animMs: 300, botDelayMs: 500,
  };
  storage.set("olympus-play-session", JSON.stringify(classic));
  const immersive = {
    ...classic, match: createMatch("2v2", "double_nine", 150, "wash"),
    botBrain: "table_sense" as const,
  };
  expect(readPlaySession("3d")).toBeNull();
  writePlaySession(immersive, "3d");
  expect(readPlaySession("3d")).toEqual(immersive);
  expect(readPlaySession("classic")).toEqual(classic);
  clearPlaySession("3d");
  expect(readPlaySession("3d")).toBeNull();
  expect(readPlaySession()).toEqual(classic);
});
