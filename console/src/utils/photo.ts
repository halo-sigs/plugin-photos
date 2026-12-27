export function formatCameraName(make?: string, model?: string): string {
  const cleanMake = make?.trim() || "";
  const cleanModel = model?.trim() || "";

  if (!cleanMake && !cleanModel) {
    return "";
  }
  if (!cleanMake) {
    return cleanModel;
  }
  if (!cleanModel) {
    return cleanMake;
  }
  if (cleanModel.toLowerCase().startsWith(cleanMake.toLowerCase())) {
    return cleanModel;
  }
  return `${cleanMake} ${cleanModel}`;
}

export function formatFocalLength(focalLength?: number, focalLengthIn35mm?: number): string {
  if (focalLength === undefined || focalLength === null || Number.isNaN(focalLength)) {
    return "";
  }
  const formatted = Number(focalLength.toFixed(2));
  if (
    focalLengthIn35mm !== undefined &&
    focalLengthIn35mm !== null &&
    !Number.isNaN(focalLengthIn35mm) &&
    Math.round(focalLengthIn35mm) !== Math.round(focalLength)
  ) {
    return `${formatted}mm（等效 ${Math.round(focalLengthIn35mm)}mm）`;
  }
  return `${formatted}mm`;
}

export function formatFNumber(fNumber?: number): string {
  if (fNumber === undefined || fNumber === null || Number.isNaN(fNumber)) {
    return "";
  }
  return `f/${Number(fNumber.toFixed(1))}`;
}

export function isPhotoDisplayNameEmpty(displayName?: string): boolean {
  return !displayName?.trim();
}

export function formatPhotoDisplayName(displayName?: string): string {
  return displayName?.trim() || "未命名";
}
