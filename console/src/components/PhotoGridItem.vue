<script lang="ts" setup>
import type { Photo } from "@/api/generated";
import { IconCheckboxFill } from "@halo-dev/components";
import { utils } from "@halo-dev/ui-shared";

const props = defineProps<{
  photo: Photo;
  selectMode: boolean;
  isSelected: boolean;
}>();

const emit = defineEmits<{
  (e: "select"): void;
  (e: "openEdit"): void;
}>();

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
    :class="{
      ':uno: border-primary shadow-sm ring-2 ring-primary/20': isSelected,
      ':uno: border-danger/40 ring-2 ring-danger/10': photo.metadata.deletionTimestamp,
    }"
    class=":uno: group border border-border rounded-md bg-surface-muted cursor-pointer transition-all relative overflow-hidden hover:border-border-strong hover:shadow-md hover:-translate-y-0.5"
    @click="handleClick"
  >
    <!-- Image -->
    <div class=":uno: bg-surface-muted w-full aspect-[4/3] overflow-hidden">
      <img
        :key="photo.metadata.name"
        :alt="photo.spec.displayName"
        :src="utils.attachment.getThumbnailUrl(photo.spec.url, 'S')"
        class=":uno: size-full transition-transform duration-300 object-cover group-hover:scale-105"
        loading="lazy"
        decoding="async"
      />
    </div>

    <!-- Name overlay -->
    <div
      class=":uno: px-2.5 pb-2 pt-8 inset-x-0 bottom-0 absolute from-scrim-strong to-transparent via-scrim bg-gradient-to-t"
    >
      <p class=":uno: text-xs text-white leading-5 font-medium truncate">
        {{ photo.spec.displayName }}
      </p>
      <p v-if="photo.exif?.dateTimeOriginal" class=":uno: text-[10px] text-white/70 leading-4 truncate">
        {{ new Date(photo.exif.dateTimeOriginal).toLocaleDateString("zh-CN") }}
      </p>
    </div>

    <!-- Deleting badge -->
    <div
      v-if="photo.metadata.deletionTimestamp"
      class=":uno: bg-surface/70 flex items-center inset-0 justify-center absolute backdrop-blur-[1px]"
    >
      <span class=":uno: text-xs text-danger-foreground font-medium px-2.5 py-1 rounded-full bg-danger shadow-sm">
        删除中...
      </span>
    </div>

    <!-- Batch select checkbox -->
    <div
      v-if="!photo.metadata.deletionTimestamp && utils.permission.has(['plugin:photos:manage'])"
      class=":uno: left-2 top-2 absolute z-10"
    >
      <div
        :class="[
          ':uno: flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border transition-all',
          {
            ':uno: border-primary bg-primary opacity-100 shadow-sm': isSelected,
            ':uno: border-white/80 bg-scrim opacity-0 backdrop-blur-sm group-hover:opacity-100 hover:bg-scrim-strong':
              !isSelected,
            ':uno: !opacity-100': selectMode,
          },
        ]"
        @click.stop="emit('select')"
      >
        <IconCheckboxFill v-if="isSelected" class=":uno: text-white h-3.5 w-3.5" />
      </div>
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
        class=":uno: text-[10px] text-white leading-none px-1.5 py-0.5 rounded bg-scrim backdrop-blur-sm"
      >
        +{{ photo.spec.tags.length - 2 }}
      </span>
    </div>
  </div>
</template>
