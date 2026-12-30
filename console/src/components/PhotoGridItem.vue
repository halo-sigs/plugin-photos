<script lang="ts" setup>
import type { Photo } from "@/api/generated";
import { formatPhotoDisplayName, isPhotoDisplayNameEmpty } from "@/utils/photo";
import { IconCheck } from "@halo-dev/components";
import { utils } from "@halo-dev/ui-shared";
import { computed } from "vue";

const props = defineProps<{
  photo: Photo;
  selectMode: boolean;
  isSelected: boolean;
}>();

const emit = defineEmits<{
  (e: "select"): void;
  (e: "openEdit"): void;
}>();

const displayName = computed(() => formatPhotoDisplayName(props.photo.spec.displayName));
const isEmptyName = computed(() => isPhotoDisplayNameEmpty(props.photo.spec.displayName));

function handleClick() {
  if (props.selectMode) {
    emit("select");
  } else {
    emit("openEdit");
  }
}
</script>
<template>
  <div
    data-photo-grid-item
    role="button"
    tabindex="0"
    :aria-label="selectMode ? `${isSelected ? '取消选择' : '选择'} ${displayName}` : `编辑 ${displayName}`"
    :class="{
      ':uno: border-primary shadow-sm ring-2 ring-primary/20': isSelected,
      ':uno: border-danger/40 ring-2 ring-danger/10': photo.metadata.deletionTimestamp,
    }"
    class=":uno: group border border-border rounded-md bg-surface-muted cursor-pointer transition-[transform,box-shadow,border-color] relative overflow-hidden focus-visible:outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-primary hover:shadow-md motion-reduce:transition-none hover:-translate-y-0.5 motion-reduce:hover:translate-y-0"
    @click="handleClick"
    @keydown.enter.self="handleClick"
    @keydown.space.self.prevent="handleClick"
  >
    <!-- Image -->
    <div class=":uno: bg-surface-muted w-full aspect-[4/3] overflow-hidden">
      <img
        :key="photo.metadata.name"
        :alt="displayName"
        :src="utils.attachment.getThumbnailUrl(photo.spec.url, 'S')"
        @error="utils.attachment.handleThumbnailError($event, photo.spec.url)"
        class=":uno: size-full transition-transform duration-300 object-cover group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        loading="lazy"
        decoding="async"
      />
    </div>

    <!-- Name overlay -->
    <div
      class=":uno: px-2.5 pb-2 pt-8 inset-x-0 bottom-0 absolute from-scrim-strong to-transparent via-scrim bg-gradient-to-t"
    >
      <p
        :class="[
          ':uno: text-xs leading-5 font-medium truncate',
          isEmptyName ? ':uno: text-white/75 italic' : ':uno: text-white',
        ]"
      >
        {{ displayName }}
      </p>
      <p v-if="photo.exif?.dateTimeOriginal" class=":uno: text-[10px] text-white/70 leading-4 truncate tabular-nums">
        {{ new Date(photo.exif.dateTimeOriginal).toLocaleDateString("zh-CN") }}
      </p>
    </div>

    <!-- Deleting badge -->
    <div
      v-if="photo.metadata.deletionTimestamp"
      class=":uno: bg-surface/70 flex items-center inset-0 justify-center absolute backdrop-blur-[1px]"
    >
      <span class=":uno: text-xs text-danger-foreground font-medium px-2.5 py-1 rounded-full bg-danger shadow-sm">
        删除中…
      </span>
    </div>

    <!-- Batch select checkbox -->
    <div
      v-if="!photo.metadata.deletionTimestamp && utils.permission.has(['plugin:photos:manage'])"
      class=":uno: left-2 top-2 absolute z-10"
    >
      <button
        type="button"
        data-photo-select-button
        :aria-label="`${isSelected ? '取消选择' : '选择'} ${displayName}`"
        :aria-pressed="isSelected"
        :class="[
          ':uno: flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border p-0 transition-[opacity,background-color,border-color] focus-visible:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-primary',
          {
            ':uno: border-primary bg-primary text-white opacity-100 shadow-sm': isSelected,
            ':uno: border-white/80 bg-scrim opacity-0 backdrop-blur-sm group-hover:opacity-100 hover:bg-scrim-strong':
              !isSelected,
            ':uno: !opacity-100': selectMode,
          },
        ]"
        @click.stop="emit('select')"
      >
        <IconCheck v-if="isSelected" class=":uno: h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>

    <!-- Tags mini badges -->
    <div
      v-if="photo.spec.tags?.length"
      class=":uno: flex flex-wrap gap-1 max-w-[58%] right-2 top-2 justify-end absolute"
    >
      <span
        v-for="tag in photo.spec.tags.slice(0, 2)"
        :key="tag"
        class=":uno: text-[10px] text-white leading-none px-1.5 py-0.5 rounded bg-scrim max-w-[6rem] truncate backdrop-blur-sm"
      >
        {{ tag }}
      </span>
      <span
        v-if="photo.spec.tags.length > 2"
        class=":uno: text-[10px] text-white leading-none px-1.5 py-0.5 rounded bg-scrim backdrop-blur-sm tabular-nums"
      >
        +{{ photo.spec.tags.length - 2 }}
      </span>
    </div>
  </div>
</template>
<style scoped>
@media (hover: none) {
  [data-photo-select-button] {
    opacity: 0.9;
  }
}
</style>
