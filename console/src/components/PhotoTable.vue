<script lang="ts" setup>
import type { Photo } from "@/api/generated";
import { QK_PHOTO_GROUPS, useGroupsFetch } from "@/composables/useGroupsFetch";
import { useInlineEdit } from "@/composables/useInlineEdit";
import { QK_PHOTOS } from "@/composables/usePhotosFetch";
import { QK_PHOTO_TAGS, usePhotoTags } from "@/composables/usePhotoTags";
import { utils } from "@halo-dev/ui-shared";
import { useQueryClient } from "@tanstack/vue-query";
import { computed } from "vue";

defineProps<{
  photos: Photo[];
  isSelected: (photo: Photo) => boolean;
  informationOnly: boolean;
}>();

const emit = defineEmits<{
  (e: "toggleSelect", photo: Photo, checked: boolean): void;
  (e: "openEdit", photo: Photo): void;
  (e: "preview", photo: Photo): void;
}>();

const queryClient = useQueryClient();

const { data: groups } = useGroupsFetch();

// O(1) group lookup, recomputed only when groups change.
const groupNameMap = computed(() => {
  const map = new Map<string, string>();
  for (const g of groups.value || []) {
    map.set(g.metadata.name, g.spec.displayName || g.metadata.name);
  }
  return map;
});

const groupLabel = (groupName?: string) => {
  if (!groupName) return "";
  return groupNameMap.value.get(groupName) || groupName;
};

const { tagOptions } = usePhotoTags();

// Inline editing lives in the table since the grid view does not need it.
const { editingCell, editingValue, editingTags, start, commit, cancel } = useInlineEdit({
  onSaved: () => {
    queryClient.invalidateQueries({ queryKey: [QK_PHOTOS] });
    queryClient.invalidateQueries({ queryKey: [QK_PHOTO_TAGS] });
    queryClient.invalidateQueries({ queryKey: [QK_PHOTO_GROUPS] });
  },
});
</script>

<template>
  <div class=":uno: bg-surface overflow-x-auto">
    <table class=":uno: text-sm min-w-[920px] w-full table-fixed">
      <thead class=":uno: text-xs text-foreground-muted tracking-normal font-medium text-left bg-surface-subtle uppercase">
        <tr>
          <th v-if="utils.permission.has(['plugin:photos:manage'])" class=":uno: px-3 py-3 w-11"></th>
          <th class=":uno: px-3 py-3 w-20">{{ informationOnly ? "预览" : "缩略图" }}</th>
          <th class=":uno: px-3 py-3 w-[28%]">名称</th>
          <th class=":uno: px-3 py-3 w-36">分组</th>
          <th class=":uno: px-3 py-3 w-40">拍摄时间</th>
          <th class=":uno: px-3 py-3 w-36">相机</th>
          <th class=":uno: px-3 py-3 w-[22%]">标签</th>
          <th class=":uno: px-3 py-3 w-20">操作</th>
        </tr>
      </thead>
      <tbody class=":uno: divide-border divide-y">
        <tr
          v-for="photo in photos"
          :key="photo.metadata.name"
          v-memo="[
            informationOnly,
            isSelected(photo),
            !!photo.metadata.deletionTimestamp,
            editingCell?.photoName === photo.metadata.name ? editingCell.field : null,
            editingValue,
            editingTags,
            photo,
          ]"
          :class="{
            ':uno: bg-primary-soft shadow-[inset_3px_0_0_var(--ui-color-primary)]': isSelected(photo),
            ':uno: bg-danger/10 opacity-70': photo.metadata.deletionTimestamp,
          }"
          class=":uno: group transition-colors hover:bg-surface-subtle"
        >
          <!-- Checkbox -->
          <td v-if="utils.permission.has(['plugin:photos:manage'])" class=":uno: px-3 py-2 align-middle">
            <input
              :checked="isSelected(photo)"
              :disabled="!!photo.metadata.deletionTimestamp"
              class=":uno: border-border-strong rounded h-4 w-4 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              type="checkbox"
              @change="
                (e) => {
                  const checked = (e.target as HTMLInputElement).checked;
                  emit('toggleSelect', photo, checked);
                }
              "
            />
          </td>

          <!-- Thumbnail / on-demand preview -->
          <td class=":uno: px-3 py-2 align-middle">
            <button
              v-if="informationOnly"
              type="button"
              class=":uno: text-sm text-primary px-1.5 py-0.5 rounded hover:bg-primary-soft"
              @click="emit('preview', photo)"
            >
              预览
            </button>
            <div
              v-else
              class=":uno: border border-border rounded-md bg-surface-muted h-11 w-16 cursor-pointer overflow-hidden"
              @click="emit('openEdit', photo)"
            >
              <img
                :src="utils.attachment.getThumbnailUrl(photo.spec.url, 'S')"
                :alt="photo.spec.displayName"
                class=":uno: h-full w-full object-cover"
                loading="lazy"
              />
            </div>
          </td>

          <!-- Name (inline editable) -->
          <td class=":uno: px-3 py-2 align-middle">
            <div v-if="editingCell?.photoName === photo.metadata.name && editingCell?.field === 'displayName'">
              <input
                :data-edit-field="`displayName-${photo.metadata.name}`"
                :value="editingValue"
                class=":uno: text-sm text-foreground px-2 outline-none border border-primary rounded-md bg-surface h-8 w-full ring-2 ring-primary/10"
                type="text"
                @input="editingValue = ($event.target as HTMLInputElement).value"
                @blur="commit(photo, 'displayName')"
                @keydown.enter="commit(photo, 'displayName')"
                @keydown.esc="cancel"
              />
            </div>
            <div
              v-else
              :class="[
                ':uno: max-w-full truncate text-foreground font-medium',
                utils.permission.has(['plugin:photos:manage']) ? ':uno: cursor-pointer hover:text-primary' : '',
              ]"
              @click="utils.permission.has(['plugin:photos:manage']) && start(photo, 'displayName')"
            >
              {{ photo.spec.displayName }}
            </div>
          </td>

          <!-- Group (inline editable) -->
          <td class=":uno: px-3 py-2 align-middle">
            <div v-if="editingCell?.photoName === photo.metadata.name && editingCell?.field === 'groupName'">
              <select
                :data-edit-field="`groupName-${photo.metadata.name}`"
                :value="editingValue"
                class=":uno: text-sm text-foreground px-2 outline-none border border-primary rounded-md bg-surface h-8 w-full ring-2 ring-primary/10"
                @change="
                  (e) => {
                    editingValue = (e.target as HTMLSelectElement).value;
                    commit(photo, 'groupName');
                  }
                "
                @keydown.esc="cancel"
              >
                <option value="">无分组</option>
                <option v-for="g in groups" :key="g.metadata.name" :value="g.metadata.name">
                  {{ g.spec.displayName }}
                </option>
              </select>
            </div>
            <div
              v-else
              :class="[
                ':uno: max-w-full truncate',
                photo.spec.groupName ? ':uno: text-foreground-secondary' : ':uno: text-foreground-subtle',
                utils.permission.has(['plugin:photos:manage']) ? ':uno: cursor-pointer hover:text-primary' : '',
              ]"
              @click="utils.permission.has(['plugin:photos:manage']) && start(photo, 'groupName')"
            >
              <template v-if="photo.spec.groupName">
                {{ groupLabel(photo.spec.groupName) }}
              </template>
              <template v-else>未分组</template>
            </div>
          </td>

          <!-- DateTimeOriginal -->
          <td class=":uno: text-foreground-muted px-3 py-2 align-middle whitespace-nowrap">
            {{ utils.date.format(photo.exif?.dateTimeOriginal) }}
          </td>

          <!-- Camera -->
          <td class=":uno: text-foreground-muted px-3 py-2 align-middle">
            <span v-if="photo.exif?.make || photo.exif?.model" class=":uno: block whitespace-nowrap truncate">
              {{ photo.exif?.make }} {{ photo.exif?.model }}
            </span>
            <span v-else class=":uno: text-foreground-subtle">-</span>
          </td>

          <!-- Tags (inline editable) -->
          <td class=":uno: px-3 py-2 align-middle">
            <div v-if="editingCell?.photoName === photo.metadata.name && editingCell?.field === 'tags'">
              <div :data-edit-field="`tags-${photo.metadata.name}`" class=":uno: min-w-[180px]">
                <FormKit
                  v-model="editingTags"
                  type="select"
                  :multiple="true"
                  :searchable="true"
                  :allowCreate="true"
                  :options="tagOptions"
                  placeholder="输入标签"
                />
              </div>
              <div class=":uno: mt-1 flex gap-2">
                <button
                  class=":uno: text-xs text-primary font-medium px-1.5 py-0.5 rounded hover:bg-primary-soft"
                  @click="commit(photo, 'tags')"
                >
                  保存
                </button>
                <button
                  class=":uno: text-xs text-foreground-muted px-1.5 py-0.5 rounded hover:bg-surface-muted"
                  @click="cancel"
                >
                  取消
                </button>
              </div>
            </div>
            <div
              v-else
              :class="[
                ':uno: min-h-7 flex items-center gap-1',
                utils.permission.has(['plugin:photos:manage']) ? ':uno: cursor-pointer' : '',
              ]"
              @click="utils.permission.has(['plugin:photos:manage']) && start(photo, 'tags')"
            >
              <span
                v-for="tag in (photo.spec.tags || []).slice(0, 2)"
                :key="tag"
                class=":uno: text-xs text-primary px-2 py-0.5 rounded bg-primary-soft max-w-[88px] truncate"
              >
                {{ tag }}
              </span>
              <span
                v-if="(photo.spec.tags || []).length > 2"
                class=":uno: text-xs text-foreground-muted px-1.5 py-0.5 rounded bg-surface-muted"
              >
                +{{ photo.spec.tags!.length - 2 }}
              </span>
              <span v-if="!photo.spec.tags?.length" class=":uno: text-foreground-subtle">-</span>
            </div>
          </td>
          <td class=":uno: px-3 py-2 align-middle">
            <button
              type="button"
              class=":uno: text-sm text-primary px-1.5 py-0.5 rounded hover:bg-primary-soft"
              @click="emit('openEdit', photo)"
            >
              {{ utils.permission.has(["plugin:photos:manage"]) ? "编辑" : "查看" }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
