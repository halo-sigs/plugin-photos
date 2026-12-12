<script lang="ts" setup>
import { photosConsoleApiClient } from "@/api";
import type { PhotoGroup } from "@/api/generated";
import { ALL_GROUPS, UNGROUPED, useGroupSelection } from "@/composables/useGroupSelection";
import { QK_PHOTO_GROUPS, useGroupsFetch } from "@/composables/useGroupsFetch";
import { QK_PHOTOS } from "@/composables/usePhotosFetch";
import { QK_PHOTO_TAGS } from "@/composables/usePhotoTags";
import { Dialog, IconAddCircle, IconMore, Toast, VDropdown, VDropdownItem, VStatusDot } from "@halo-dev/components";
import { utils } from "@halo-dev/ui-shared";
import { useQueryClient } from "@tanstack/vue-query";
import { defineAsyncComponent, ref } from "vue";
import GroupFilterItem from "./GroupFilterItem.vue";

const GroupEditingModal = defineAsyncComponent(() => import("@/components/GroupEditingModal.vue"));
const GroupCreationModal = defineAsyncComponent(() => import("@/components/GroupCreationModal.vue"));

const queryClient = useQueryClient();

const { data: groups } = useGroupsFetch();

const { selectedGroup } = useGroupSelection();

const editingModalVisible = ref(false);
const creationModalVisible = ref(false);
const updateGroup = ref<PhotoGroup>();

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
      queryClient.invalidateQueries({ queryKey: [QK_PHOTO_GROUPS] });
      queryClient.invalidateQueries({ queryKey: [QK_PHOTOS] });
      queryClient.invalidateQueries({ queryKey: [QK_PHOTO_TAGS] });
      Toast.success("删除分组成功");
    },
  });
};
</script>
<template>
  <div class=":uno: mb-4 px-4 py-3 rounded-md bg-surface">
    <div class=":uno: flex flex-wrap gap-2 min-h-10 items-center">
      <GroupFilterItem
        :selected="selectedGroup === ALL_GROUPS"
        displayName="全部分组"
        @click="selectedGroup = ALL_GROUPS"
      />

      <GroupFilterItem
        :selected="selectedGroup === UNGROUPED"
        displayName="未分组"
        @click="selectedGroup = UNGROUPED"
      />

      <GroupFilterItem
        v-for="group in groups"
        :key="group.metadata.name"
        :selected="selectedGroup === group.metadata.name"
        :display-name="group.spec.displayName"
        @click="selectedGroup = group.metadata.name"
      >
        <span
          :class="
            selectedGroup === group.metadata.name
              ? ':uno: bg-surface text-primary'
              : ':uno: bg-surface-muted text-foreground-muted'
          "
          class=":uno: text-xs leading-none px-1.5 py-0.5 rounded"
        >
          {{ group.status?.photoCount || 0 }}
        </span>
        <VStatusDot v-if="group.metadata.deletionTimestamp" class=":uno: ml-0.5" state="warning" animate />
        <VDropdown v-else-if="utils.permission.has(['plugin:photos:manage'])">
          <IconMore
            class=":uno: text-foreground-subtle ml-0.5 rounded opacity-60 h-4 w-4 transition-opacity hover:text-foreground-secondary hover:bg-surface-muted hover:opacity-100"
            @click.stop
          />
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
      </GroupFilterItem>
      <button
        v-if="utils.permission.has(['plugin:photos:manage'])"
        class=":uno: text-sm text-foreground-muted font-medium px-2.5 py-1.5 border border-border-strong rounded-md border-dashed bg-surface inline-flex gap-1.5 min-h-9 cursor-pointer transition-all items-center hover:text-foreground-secondary hover:border-foreground-subtle"
        @click="creationModalVisible = true"
      >
        <IconAddCircle class=":uno: h-4 w-4" />
        新建分组
      </button>
    </div>
  </div>

  <GroupEditingModal
    v-if="editingModalVisible && updateGroup"
    :group="updateGroup"
    @close="editingModalVisible = false"
  />

  <GroupCreationModal v-if="creationModalVisible" @close="creationModalVisible = false" />
</template>
