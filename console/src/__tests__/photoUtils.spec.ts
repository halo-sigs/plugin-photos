import {
  formatCameraName,
  formatFNumber,
  formatFocalLength,
  formatPhotoDisplayName,
  isPhotoDisplayNameEmpty,
} from "@/utils/photo";
import { describe, expect, it } from "vitest";

describe("photo formatting utilities", () => {
  it("deduplicates camera make when model already starts with make", () => {
    expect(formatCameraName("Canon", "Canon EOS RP")).toBe("Canon EOS RP");
    expect(formatCameraName("canon", "Canon EOS R5")).toBe("Canon EOS R5");
    expect(formatCameraName("Apple", "iPhone Air")).toBe("Apple iPhone Air");
    expect(formatCameraName(undefined, "Test Camera")).toBe("Test Camera");
    expect(formatCameraName("Sony", undefined)).toBe("Sony");
    expect(formatCameraName("", "")).toBe("");
  });

  it("formats focal length with clean rounding and optional 35mm equivalent", () => {
    expect(formatFocalLength(5.960000038146973, 26)).toBe("5.96mm（等效 26mm）");
    expect(formatFocalLength(42.0, 42)).toBe("42mm");
    expect(formatFocalLength(50.0)).toBe("50mm");
    expect(formatFocalLength(undefined)).toBe("");
  });

  it("formats f-number cleanly", () => {
    expect(formatFNumber(1.6)).toBe("f/1.6");
    expect(formatFNumber(8.0)).toBe("f/8");
    expect(formatFNumber(undefined)).toBe("");
  });

  it("provides fallback displayName for empty values", () => {
    expect(isPhotoDisplayNameEmpty("")).toBe(true);
    expect(isPhotoDisplayNameEmpty("   ")).toBe(true);
    expect(isPhotoDisplayNameEmpty("山间日出")).toBe(false);
    expect(formatPhotoDisplayName("")).toBe("未命名");
    expect(formatPhotoDisplayName("  海边落日  ")).toBe("海边落日");
  });
});
