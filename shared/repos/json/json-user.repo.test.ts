import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import os from "os";
import { JsonUserRepo } from "./json-user.repo.js";

describe("JsonUserRepo", () => {
  let tmpDir: string;
  let repo: JsonUserRepo;
  const originalCwd = process.cwd;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dorx-user-test-"));
    process.cwd = () => tmpDir;
    fs.mkdirSync(path.join(tmpDir, "JSON"), { recursive: true });
    repo = new JsonUserRepo();
  });

  afterEach(() => {
    process.cwd = originalCwd;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("read-after-write consistency", async () => {
    await repo.save({ id: "u1", discordId: "d1", username: "test" });
    const found = await repo.getByDiscordId("d1");
    expect(found).toMatchObject({ id: "u1", discordId: "d1" });
  });

  it("saveMany overwrites all", async () => {
    await repo.saveMany([
      { id: "a", discordId: "da" },
      { id: "b", discordId: "db" },
    ]);
    const all = await repo.getAll();
    expect(all).toHaveLength(2);
  });
});
