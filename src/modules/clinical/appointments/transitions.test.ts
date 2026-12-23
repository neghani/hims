import { describe, expect, it } from "vitest";
import { canCancel } from "./transitions";
import { AppointmentStatus } from "@/generated/prisma/client";
import { cancelAppointmentSchema } from "./schemas";

describe("canCancel", () => {
  it("allows SCHEDULED and CHECKED_IN", () => {
    expect(canCancel(AppointmentStatus.SCHEDULED)).toBe(true);
    expect(canCancel(AppointmentStatus.CHECKED_IN)).toBe(true);
  });

  it("denies terminal states", () => {
    expect(canCancel(AppointmentStatus.IN_CONSULTATION)).toBe(false);
    expect(canCancel(AppointmentStatus.COMPLETED)).toBe(false);
    expect(canCancel(AppointmentStatus.CANCELLED)).toBe(false);
    expect(canCancel(AppointmentStatus.NO_SHOW)).toBe(false);
  });
});

describe("cancelAppointmentSchema", () => {
  it("requires a reason of at least 3 characters", () => {
    expect(() => cancelAppointmentSchema.parse({ reason: "  " })).toThrow();
    expect(() => cancelAppointmentSchema.parse({ reason: "ab" })).toThrow();
    expect(
      cancelAppointmentSchema.parse({ reason: " patient moved to another city " }),
    ).toEqual({ reason: "patient moved to another city" });
  });
});
