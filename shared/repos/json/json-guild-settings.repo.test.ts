import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import os from "os";
import { JsonGuildSettingsRepo } from "./json-guild-settings.repo.js";

describe("JsonGuildSettingsRepo", () => {
  let tmpDir: string;
  let repo: JsonGuildSettingsRepo;
  const originalCwd = process.cwd;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dorx-gs-test-"));
    process.cwd = () => tmpDir;
    fs.mkdirSync(path.join(tmpDir, "discord_bot", "data"), { recursive: true });
    repo = new JsonGuildSettingsRepo();
  });

  afterEach(() => {
    process.cwd = originalCwd;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("read-after-write per guild", async () => {
    await repo.save("g1", { plan: "pro", language: "ar" });
    const data = await repo.getByGuildId("g1");
    expect(data).toEqual({ plan: "pro", language: "ar" });
  });

  it("delete removes guild", async () => {
    await repo.save("g1", { plan: "pro" });
    await repo.delete("g1");
    const data = await repo.getByGuildId("g1");
    expect(data).toBeNull();
  });
});
