import { randomUUID } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

/**
 * Storage interface so a cloud (S3/GCS) adapter can replace the local
 * filesystem adapter without touching business code.
 */
export interface FileStorage {
  /** Persists bytes under a generated key and returns that key. */
  save(data: Buffer, extension?: string): Promise<string>;
  /** Reads bytes back by key. */
  read(key: string): Promise<Buffer>;
}

/**
 * Local filesystem adapter rooted at UPLOAD_DIR.
 * Keys are server-generated UUIDs — user-supplied filenames are never used
 * as paths. The date prefix keeps directories small and browse-friendly.
 */
export class LocalFileStorage implements FileStorage {
  constructor(private readonly baseDir: string) {}

  private resolve(key: string): string {
    // Defense in depth: reject any key that could escape the base dir.
    if (key.includes("..") || path.isAbsolute(key)) {
      throw new Error("Invalid storage key");
    }
    return path.join(this.baseDir, key);
  }

  async save(data: Buffer, extension?: string): Promise<string> {
    const now = new Date();
    const yyyy = String(now.getFullYear());
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const ext = extension ? `.${extension.replace(/^\./, "")}` : "";
    const key = path.posix.join(yyyy, mm, `${randomUUID()}${ext}`);
    const target = this.resolve(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data);
    return key;
  }

  async read(key: string): Promise<Buffer> {
    return readFile(this.resolve(key));
  }
}

let cached: FileStorage | undefined;

export function getFileStorage(): FileStorage {
  if (!cached) {
    cached = new LocalFileStorage(getUploadDir());
  }
  return cached;
}

function getUploadDir(): string {
  const dir = process.env.UPLOAD_DIR;
  if (!dir || dir.trim() === "") {
    throw new Error("UPLOAD_DIR is not configured");
  }
  return dir;
}

/** Reset for tests. */
export function resetFileStorage(): void {
  cached = undefined;
}
