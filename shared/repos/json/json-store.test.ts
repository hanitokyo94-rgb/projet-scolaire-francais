import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import os from "os";
import { JsonStore } from "./json-store.js";

describe("JsonStore", () => {
  let tmpDir: string;
  let store: JsonStore<{ items: string[] }>;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dorx-test-"));
    store = new JsonStore(path.join(tmpDir, "data.json"), { items: [] });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("reads default when file missing", async () => {
    const data = await store.read();
    expect(data).toEqual({ items: [] });
  });

  it("persists and reads back", async () => {
    await store.write({ items: ["a", "b"] });
    const data = await store.read();
    expect(data).toEqual({ items: ["a", "b"] });
  });

  it("mutate applies change atomically", async () => {
    await store.mutate((d) => {
      d.items.push("x");
      return d;
    });
    const data = await store.read();
    expect(data.items).toContain("x");
  });

  it("caches reads", async () => {
    await store.write({ items: ["cached"] });
    const r1 = await store.read();
    fs.writeFileSync(path.join(tmpDir, "data.json"), JSON.stringify({ items: ["changed"] }));
    const r2 = await store.read();
    expect(r2).toEqual(r1);
  });

  it("invalidate busts cache", async () => {
    await store.write({ items: ["a"] });
    await store.read();
    fs.writeFileSync(path.join(tmpDir, "data.json"), JSON.stringify({ items: ["b"] }));
    store.invalidate();
    const data = await store.read();
    expect(data).toEqual({ items: ["b"] });
  });
});
