import { describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  UPLOAD_EXTENSIONS,
  UPLOAD_MIME_TYPES,
  orderLabTestSchema,
} from "./schemas";

describe("lab upload validation rules", () => {
  it("allows only PDF, PNG and JPEG", () => {
    expect(UPLOAD_MIME_TYPES).toEqual([
      "application/pdf",
      "image/png",
      "image/jpeg",
    ]);
    expect(UPLOAD_EXTENSIONS["application/pdf"]).toBe("pdf");
    expect(UPLOAD_EXTENSIONS["image/png"]).toBe("png");
    expect(UPLOAD_EXTENSIONS["image/jpeg"]).toBe("jpg");
    expect(UPLOAD_EXTENSIONS["text/html"]).toBeUndefined();
    expect(UPLOAD_EXTENSIONS["application/zip"]).toBeUndefined();
  });

  it("caps uploads at 10 MB", () => {
    expect(MAX_UPLOAD_BYTES).toBe(10 * 1024 * 1024);
  });
});

describe("orderLabTestSchema", () => {
  it("trims and requires patient + test code", () => {
    const parsed = orderLabTestSchema.parse({
      patientId: "pat_1",
      testCode: "  CBC ",
      notes: "  follow-up  ",
    });
    expect(parsed.testCode).toBe("CBC");
    expect(parsed.notes).toBe("follow-up");
  });

  it("rejects missing test code", () => {
    expect(() => orderLabTestSchema.parse({ patientId: "pat_1" })).toThrow();
  });
});
