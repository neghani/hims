import { mkdtemp, rm, access, stat, readFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  LocalFileStorage,
  getFileStorage,
  resetFileStorage,
} from "./storage";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "hims-uploads-"));
});

afterEach(async () => {
  resetFileStorage();
  await rm(dir, { recursive: true, force: true });
});

describe("LocalFileStorage", () => {
  it("round-trips bytes under a generated key", async () => {
    const storage = new LocalFileStorage(dir);
    const data = Buffer.from("lab report bytes");
    const key = await storage.save(data, "pdf");

    expect(key).toMatch(/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.pdf$/);
    const back = await storage.read(key);
    expect(back.equals(data)).toBe(true);
    await access(path.join(dir, key));
  });

  it("rejects traversal keys", async () => {
    const storage = new LocalFileStorage(dir);
    await expect(storage.read("../escape.txt")).rejects.toThrow(
      "Invalid storage key",
    );
    await expect(storage.read("/etc/passwd")).rejects.toThrow(
      "Invalid storage key",
    );
  });

  it("creates date subdirectories and keeps original names out of paths", async () => {
    const storage = new LocalFileStorage(dir);
    const key = await storage.save(Buffer.from("x"), "png");
    const segments = key.split("/");
    expect(segments).toHaveLength(3);
    expect(segments[2].endsWith(".png")).toBe(true);
    expect(key.includes("report-final")).toBe(false);
  });

  it("getConfiguredStorage requires UPLOAD_DIR", () => {
    const previous = process.env.UPLOAD_DIR;
    delete process.env.UPLOAD_DIR;
    expect(() => getFileStorage()).toThrow("UPLOAD_DIR is not configured");
    process.env.UPLOAD_DIR = dir;
    expect(getFileStorage().read).toBeTypeOf("function");
    if (previous !== undefined) process.env.UPLOAD_DIR = previous;
  });

  it("writes files under the configured base dir", async () => {
    process.env.UPLOAD_DIR = dir;
    resetFileStorage();
    const storage = getFileStorage();
    const key = await storage.save(Buffer.from("hello"), "jpg");
    const saved = await stat(path.join(dir, key));
    expect(saved.isFile()).toBe(true);
    const bytes = await readFile(path.join(dir, key));
    expect(bytes.toString()).toBe("hello");
  });
});
