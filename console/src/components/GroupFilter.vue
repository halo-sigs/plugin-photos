<script lang="ts" setup>
import { photosConsoleApiClient } from "@/api";
import type { PhotoGroup } from "@/api/generated";
import { ALL_GROUPS, UNGROUPED, useGroupSelection } from "@/composables/useGroupSelection";
import { QK_PHOTO_GROUPS, useGroupsFetch } from "@/composables/useGroupsFetch";
import { QK_PHOTOS } from "@/composables/usePhotosFetch";
import { QK_PHOTO_TAGS } from "@/composables/usePhotoTags";
import {
  Dialog,
  IconAddCircle,
  IconMore,
  Toast,
  VButton,
  VDropdown,
  VDropdownItem,
  VStatusDot,
} from "@halo-dev/components";
import { utils } from "@halo-dev/ui-shared";
import { useQuery, useQueryClient } from "@tanstack/vue-query";
import { useResizeObserver } from "@vueuse/core";
import { computed, defineAsyncComponent, nextTick, onMounted, ref, useTemplateRef, watch } from "vue";
import GroupFilterItem from "./GroupFilterItem.vue";

const GroupEditingModal = defineAsyncComponent(() => import("@/components/GroupEditingModal.vue"));
const GroupCreationModal = defineAsyncComponent(() => import("@/components/GroupCreationModal.vue"));

const queryClient = useQueryClient();

const { data: groups } = useGroupsFetch();

const { selectedGroup } = useGroupSelection();

const { data: ungroupedCount } = useQuery<number>({
  queryKey: [QK_PHOTO_GROUPS, "ungroupedCount"],
  queryFn: async () => {
    const { data } = await photosConsoleApiClient.photo.listPhotos({
      page: 1,
      size: 1,
      ungrouped: true,
    });
    return data.total;
  },
});

const allCount = computed(() => {
  const groupedCount = (groups.value || []).reduce((total, group) => total + (group.status?.photoCount || 0), 0);
  return groupedCount + (ungroupedCount.value || 0);
});

const editingModalVisible = ref(false);
const creationModalVisible = ref(false);
const updateGroup = ref<PhotoGroup>();

const tabsContainer = useTemplateRef<HTMLElement>("tabsContainer");
const canScrollLeft = ref(false);
const canScrollRight = ref(false);

function updateScrollHints() {
  const el = tabsContainer.value;
  if (!el) return;
  canScrollLeft.value = el.scrollLeft > 2;
  canScrollRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
}

useResizeObserver(tabsContainer, updateScrollHints);

watch(
  () => groups.value?.length,
  () => {
    nextTick(updateScrollHints);
  },
);

onMounted(() => {
  nextTick(updateScrollHints);
});

function handleOpenGroupModal(group: PhotoGroup) {
  updateGroup.value = group;
  editingModalVisible.value = true;
}

const handleDeleteGroup = async (group: PhotoGroup, deletePhotos: boolean, withAttachment: boolean) => {
  const photoCount = group.status?.photoCount || 0;
  let title: string;
  let description: string;
  if (!deletePhotos) {
    title = "确定要仅删除该分组吗？";
    description = `该分组下的 ${photoCount} 张图片将变为未分组，该操作不可恢复。`;
  } else if (withAttachment) {
    title = "确定要删除该分组、图片及附件吗？";
    description = `将同时删除该分组下的 ${photoCount} 张图片及对应附件文件，该操作不可恢复。`;
  } else {
    title = "确定要删除该分组及图片吗？";
    description = `将同时删除该分组下的 ${photoCount} 张图片，该操作不可恢复。`;
  }
  Dialog.warning({
    title,
    description,
    confirmType: "danger",
    onConfirm: async () => {
      await photosConsoleApiClient.group.deletePhotoGroup({
        name: group.metadata.name,
        deletePhotos,
        withAttachment,
      });
      if (selectedGroup.value === group.metadata.name) {
        selectedGroup.value = ALL_GROUPS;
      }
      queryClient.invalidateQueries({ queryKey: [QK_PHOTO_GROUPS] });
      queryClient.invalidateQueries({ queryKey: [QK_PHOTOS] });
      queryClient.invalidateQueries({ queryKey: [QK_PHOTO_TAGS] });
      Toast.success("删除分组成功");
    },
  });
};
</script>
<template>
  <div class=":uno: rounded-t-base flex h-11 min-w-0 w-full items-stretch overflow-hidden">
    <div class=":uno: flex flex-1 min-w-0 items-stretch relative overflow-hidden">
      <div
        v-if="canScrollLeft"
        aria-hidden="true"
        class=":uno: w-6 pointer-events-none inset-y-0 left-0 absolute z-10 from-surface to-transparent bg-gradient-to-r"
      />
      <div
        ref="tabsContainer"
        data-group-tabs
        class=":uno: flex flex-1 min-w-0 items-stretch overflow-x-auto overflow-y-hidden"
        role="group"
        aria-label="按分组筛选"
        @scroll.passive="updateScrollHints"
      >
        <GroupFilterItem
          :selected="selectedGroup === ALL_GROUPS"
          displayName="全部"
          :count="allCount"
          @select="selectedGroup = ALL_GROUPS"
        />

        <GroupFilterItem
          :selected="selectedGroup === UNGROUPED"
          displayName="未分组"
          :count="ungroupedCount || 0"
          @select="selectedGroup = UNGROUPED"
        />

        <GroupFilterItem
          v-for="group in groups"
          :key="group.metadata.name"
          :selected="selectedGroup === group.metadata.name"
          :display-name="group.spec.displayName"
          :count="group.status?.photoCount || 0"
          @select="selectedGroup = group.metadata.name"
        >
          <VStatusDot v-if="group.metadata.deletionTimestamp" class=":uno: ml-0.5" state="warning" animate />
          <template #actions>
            <div
              v-if="utils.permission.has(['plugin:photos:manage'])"
              data-group-actions
              class=":uno: inline-flex items-center"
            >
              <VDropdown placement="bottom-end" :distance="4">
                <button
                  type="button"
                  :aria-label="`管理分组 ${group.spec.displayName}`"
                  class=":uno: hover:bg-surface-active text-foreground-muted outline-none border-0 rounded-md bg-transparent shrink-0 inline-grid h-6 w-6 transition-colors place-items-center hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset"
                >
                  <IconMore class=":uno: h-4 w-4" aria-hidden="true" />
                </button>
                <template #popper>
                  <VDropdownItem @click="handleOpenGroupModal(group)">修改</VDropdownItem>
                  <VDropdown>
                    <VDropdownItem type="danger">删除</VDropdownItem>
                    <template #popper>
                      <VDropdownItem type="danger" @click="handleDeleteGroup(group, false, false)">
                        仅删除分组（图片变为未分组）
                      </VDropdownItem>
                      <VDropdownItem type="danger" @click="handleDeleteGroup(group, true, false)">
                        删除分组及图片
                      </VDropdownItem>
                      <VDropdownItem type="danger" @click="handleDeleteGroup(group, true, true)">
                        删除分组、图片及附件
                      </VDropdownItem>
                    </template>
                  </VDropdown>
                </template>
              </VDropdown>
            </div>
          </template>
        </GroupFilterItem>
      </div>
      <div
        v-if="canScrollRight"
        aria-hidden="true"
        class=":uno: w-6 pointer-events-none inset-y-0 right-0 absolute z-10 from-surface to-transparent bg-gradient-to-l"
      />
    </div>

    <div
      v-if="utils.permission.has(['plugin:photos:manage'])"
      class=":uno: px-1.5 border-l border-border flex shrink-0 items-center"
    >
      <VButton variant="ghost" size="sm" aria-label="新建分组" @click="creationModalVisible = true">
        <template #icon>
          <IconAddCircle />
        </template>
        <span class=":uno: hidden sm:inline">新建分组</span>
      </VButton>
    </div>
  </div>

  <GroupEditingModal
    v-if="editingModalVisible && updateGroup"
    :group="updateGroup"
    @close="editingModalVisible = false"
  />

  <GroupCreationModal v-if="creationModalVisible" @close="creationModalVisible = false" />
</template>
<style scoped>
[data-group-tabs] {
  scrollbar-width: none;
}

[data-group-tabs]::-webkit-scrollbar {
  display: none;
}
</style>
