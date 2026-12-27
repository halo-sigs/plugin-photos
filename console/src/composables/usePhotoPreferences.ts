import { createSharedComposable, useLocalStorage } from "@vueuse/core";
import { computed } from "vue";

export type PhotoViewMode = "grid" | "list" | "information";
export type PhotoGalleryViewMode = Exclude<PhotoViewMode, "information">;

export const usePhotoPreferences = createSharedComposable(() => {
  // Read the saved preference before image components can mount.
  const informationOnly = useLocalStorage("plugin:photos:informationOnly", false);
  const storedViewMode = useLocalStorage<PhotoGalleryViewMode>("plugin:photos:viewMode", "grid");

  const viewMode = computed<PhotoViewMode>({
    get: () => (informationOnly.value ? "information" : storedViewMode.value === "list" ? "list" : "grid"),
    set: (mode) => {
      if (mode === "information") {
        informationOnly.value = true;
        return;
      }

      informationOnly.value = false;
      storedViewMode.value = mode;
    },
  });

  return { informationOnly, viewMode };
});
