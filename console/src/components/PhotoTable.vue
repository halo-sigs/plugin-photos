<script lang="ts" setup>
import type { Photo } from "@/api/generated";
import { QK_PHOTO_GROUPS, useGroupsFetch } from "@/composables/useGroupsFetch";
import { useInlineEdit } from "@/composables/useInlineEdit";
import { QK_PHOTOS } from "@/composables/usePhotosFetch";
import { QK_PHOTO_TAGS, usePhotoTags } from "@/composables/usePhotoTags";
import {
  createTableColumnHelper,
  IconArrowDownLine,
  VButton,
  VTable,
  VTag,
  type RowSelectionState,
  type TableColumn,
} from "@halo-dev/components";
import { utils } from "@halo-dev/ui-shared";
import { useQueryClient } from "@tanstack/vue-query";
import { computed } from "vue";

const props = defineProps<{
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

const canManage = utils.permission.has(["plugin:photos:manage"]);

// Inline editing lives in the table since the grid view does not need it.
const { editingCell, editingValue, editingTags, start, commit, cancel } = useInlineEdit({
  onSaved: () => {
    queryClient.invalidateQueries({ queryKey: [QK_PHOTOS] });
    queryClient.invalidateQueries({ queryKey: [QK_PHOTO_TAGS] });
    queryClient.invalidateQueries({ queryKey: [QK_PHOTO_GROUPS] });
  },
});

const column = createTableColumnHelper<Photo>();

const columns = computed<TableColumn<Photo>[]>(() => {
  const result: TableColumn<Photo>[] = [];

  if (canManage) {
    result.push(column.display({ id: "__select", header: "", meta: { width: 44 } }));
  }

  result.push(
    column.display({
      id: "thumbnail",
      header: props.informationOnly ? "预览" : "缩略图",
      meta: { width: 80 },
    }),
    column.display({ id: "displayName", header: "名称", meta: { width: "28%", minWidth: 180 } }),
    column.display({ id: "groupName", header: "分组", meta: { width: 144, minWidth: 120 } }),
    column.display({ id: "dateTimeOriginal", header: "拍摄时间", meta: { width: 160 } }),
    column.display({ id: "camera", header: "相机", meta: { width: 144 } }),
    column.display({ id: "tags", header: "标签", meta: { width: "22%", minWidth: 180 } }),
    column.display({ id: "actions", header: "操作", meta: { width: 80 } }),
  );

  return result;
});

const rowSelection = computed<RowSelectionState>(() => {
  const selection: RowSelectionState = {};
  for (const photo of props.photos) {
    if (props.isSelected(photo)) {
      selection[photo.metadata.name] = true;
    }
  }
  return selection;
});

const getRowKey = (photo: Photo) => photo.metadata.name;

const toggleSelection = (photo: Photo, checked: boolean) => {
  if (photo.metadata.deletionTimestamp) return;
  emit("toggleSelect", photo, checked);
};
</script>

<template>
  <VTable :data="photos" :columns="columns" :row-key="getRowKey" :row-selection="rowSelection" empty-text="暂无图片">
    <template #cell-__select="{ original }">
      <input
        :aria-label="`选择 ${original.spec.displayName}`"
        :checked="isSelected(original)"
        :disabled="!!original.metadata.deletionTimestamp"
        class=":uno: border-border-strong rounded h-4 w-4 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        type="checkbox"
        @change="toggleSelection(original, ($event.target as HTMLInputElement).checked)"
      />
    </template>

    <template #cell-thumbnail="{ original }">
      <VButton v-if="informationOnly" color="primary" variant="ghost" size="xs" @click="emit('preview', original)">
        预览
      </VButton>
      <div
        v-else
        class=":uno: border border-border rounded-md bg-surface-muted h-11 w-16 cursor-pointer overflow-hidden"
        @click="emit('openEdit', original)"
      >
        <img
          :alt="original.spec.displayName"
          :src="utils.attachment.getThumbnailUrl(original.spec.url, 'S')"
          class=":uno: h-full w-full object-cover"
          loading="lazy"
        />
      </div>
    </template>

    <template #cell-displayName="{ original }">
      <div v-if="editingCell?.photoName === original.metadata.name && editingCell?.field === 'displayName'">
        <div
          data-inline-edit="displayName"
          class=":uno: border border-primary rounded-md bg-surface flex h-8 w-full ring-2 ring-primary/20 transition-shadow items-center focus-within:ring-primary/30"
        >
          <input
            :data-edit-field="`displayName-${original.metadata.name}`"
            :value="editingValue"
            class=":uno: text-sm text-foreground px-2 outline-none border-0 bg-transparent flex-1 h-full min-w-0 w-full"
            type="text"
            @input="editingValue = ($event.target as HTMLInputElement).value"
            @blur="commit(original, 'displayName')"
            @keydown.enter="commit(original, 'displayName')"
            @keydown.esc="cancel"
          />
        </div>
      </div>
      <div v-else class=":uno: flex gap-2 min-w-0 items-center">
        <div
          :class="[
            ':uno: min-w-0 flex-1 truncate text-foreground font-medium',
            canManage ? ':uno: cursor-pointer hover:text-primary' : '',
          ]"
          @click="canManage && start(original, 'displayName')"
        >
          {{ original.spec.displayName }}
        </div>
        <VTag v-if="original.metadata.deletionTimestamp" color="danger" size="xs" variant="soft"> 删除中 </VTag>
      </div>
    </template>

    <template #cell-groupName="{ original }">
      <div v-if="editingCell?.photoName === original.metadata.name && editingCell?.field === 'groupName'">
        <div
          data-inline-edit="groupName"
          class=":uno: border border-primary rounded-md bg-surface flex h-8 w-full ring-2 ring-primary/20 transition-shadow items-center relative focus-within:ring-primary/30"
        >
          <select
            :data-edit-field="`groupName-${original.metadata.name}`"
            :value="editingValue"
            class=":uno: text-sm text-foreground pl-2 pr-7 appearance-none outline-none border-0 bg-transparent h-full min-w-0 w-full"
            @change="
              (e) => {
                editingValue = (e.target as HTMLSelectElement).value;
                commit(original, 'groupName');
              }
            "
            @keydown.esc="cancel"
          >
            <option value="">无分组</option>
            <option v-for="g in groups" :key="g.metadata.name" :value="g.metadata.name">
              {{ g.spec.displayName }}
            </option>
          </select>
          <IconArrowDownLine
            class=":uno: text-foreground-muted h-4 w-4 pointer-events-none right-2 absolute"
            aria-hidden="true"
          />
        </div>
      </div>
      <div
        v-else
        :class="[
          ':uno: max-w-full truncate',
          original.spec.groupName ? ':uno: text-foreground-secondary' : ':uno: text-foreground-subtle',
          canManage ? ':uno: cursor-pointer hover:text-primary' : '',
        ]"
        @click="canManage && start(original, 'groupName')"
      >
        <template v-if="original.spec.groupName">
          {{ groupLabel(original.spec.groupName) }}
        </template>
        <template v-else>未分组</template>
      </div>
    </template>

    <template #cell-dateTimeOriginal="{ original }">
      <span class=":uno: whitespace-nowrap">{{ utils.date.format(original.exif?.dateTimeOriginal) }}</span>
    </template>

    <template #cell-camera="{ original }">
      <span v-if="original.exif?.make || original.exif?.model" class=":uno: max-w-full block truncate">
        {{ original.exif?.make }} {{ original.exif?.model }}
      </span>
      <span v-else class=":uno: text-foreground-subtle">-</span>
    </template>

    <template #cell-tags="{ original }">
      <div v-if="editingCell?.photoName === original.metadata.name && editingCell?.field === 'tags'">
        <div :data-edit-field="`tags-${original.metadata.name}`" class=":uno: min-w-[180px]">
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
          <VButton color="primary" variant="ghost" size="xs" @click="commit(original, 'tags')"> 保存 </VButton>
          <VButton variant="ghost" size="xs" @click="cancel"> 取消 </VButton>
        </div>
      </div>
      <div
        v-else
        :class="[':uno: min-h-7 flex items-center gap-1', canManage ? ':uno: cursor-pointer' : '']"
        @click="canManage && start(original, 'tags')"
      >
        <VTag
          v-for="tag in (original.spec.tags || []).slice(0, 2)"
          :key="tag"
          color="primary"
          size="xs"
          variant="soft"
          :max-width="'88px'"
        >
          {{ tag }}
        </VTag>
        <VTag v-if="(original.spec.tags || []).length > 2" size="xs" variant="soft">
          +{{ original.spec.tags!.length - 2 }}
        </VTag>
        <span v-if="!original.spec.tags?.length" class=":uno: text-foreground-subtle">-</span>
      </div>
    </template>

    <template #cell-actions="{ original }">
      <VButton color="primary" variant="ghost" size="xs" @click="emit('openEdit', original)">
        {{ canManage ? "编辑" : "查看" }}
      </VButton>
    </template>
  </VTable>
</template>
