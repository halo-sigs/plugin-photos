<script lang="ts" setup>
import { photosConsoleApiClient, photosCoreApiClient } from "@/api";
import type { Photo } from "@/api/generated";
import AddButton from "@/components/AddButton.vue";
import GroupFilter from "@/components/GroupFilter.vue";
import PhotoGridItem from "@/components/PhotoGridItem.vue";
import PhotoTable from "@/components/PhotoTable.vue";
import { useBatchOperations } from "@/composables/useBatchOperations";
import { ALL_GROUPS, UNGROUPED, useGroupSelection } from "@/composables/useGroupSelection";
import { QK_PHOTO_GROUPS, useGroupsFetch } from "@/composables/useGroupsFetch";
import { usePhotoPreferences, type PhotoViewMode } from "@/composables/usePhotoPreferences";
import { usePhotoSelection } from "@/composables/usePhotoSelection";
import { QK_PHOTOS, usePhotosFetch } from "@/composables/usePhotosFetch";
import { QK_PHOTO_TAGS, usePhotoTags } from "@/composables/usePhotoTags";
import {
  Dialog,
  IconAddCircle,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUpLine,
  IconDeleteBin,
  IconExternalLinkLine,
  IconEyeOff,
  IconFolder,
  IconGrid,
  IconList,
  IconRefreshLine,
  Toast,
  VButton,
  VCard,
  VDropdown,
  VDropdownItem,
  VEmpty,
  VFilterDropdown,
  VListToolbar,
  VLoading,
  VPageHeader,
  VPageShell,
  VPagination,
  VSegmentedControl,
  VSpace,
  type SegmentedControlOption,
} from "@halo-dev/components";
import { utils } from "@halo-dev/ui-shared";
import { useQueryClient } from "@tanstack/vue-query";
import { useRouteQuery } from "@vueuse/router";
import { cloneDeep } from "es-toolkit";
import { computed, defineAsyncComponent, markRaw, ref, shallowRef, watch } from "vue";
import RiImage2Line from "~icons/ri/image-2-line";
import RiPriceTag3Line from "~icons/ri/price-tag-3-line";

const queryClient = useQueryClient();

// Modals are heavy and only render when their `v-if` flag flips on,
// so lazy-load them to keep the initial bundle small.
const PhotoEditingModal = defineAsyncComponent(() => import("@/components/PhotoEditingModal.vue"));
const PhotoPreviewModal = defineAsyncComponent(() => import("@/components/PhotoPreviewModal.vue"));
const PhotoUploadModal = defineAsyncComponent(() => import("@/components/PhotoUploadModal.vue"));

// ==================== Group selection (sentinel-aware) ====================
const { selectedGroup, resolveGroupForWrite } = useGroupSelection();

// ==================== View mode ====================

const viewModes: SegmentedControlOption<PhotoViewMode>[] = [
  {
    value: "grid",
    icon: markRaw(IconGrid),
    label: "网格",
    ariaLabel: "网格视图",
  },
  {
    value: "list",
    icon: markRaw(IconList),
    label: "列表",
    ariaLabel: "列表视图",
  },
  {
    value: "information",
    icon: markRaw(IconEyeOff),
    label: "信息",
    ariaLabel: "仅显示信息（不加载图片）",
  },
];

const { informationOnly, viewMode } = usePhotoPreferences();
const showTable = computed(() => viewMode.value !== "grid");

// ==================== Tags ====================
const { tagOptions } = usePhotoTags();

// ==================== Listing state ====================
const page = useRouteQuery<number>("page", 1);
const size = useRouteQuery<number>("size", 60);
const keyword = useRouteQuery<string>("keyword", "");
const tagFilter = useRouteQuery<string | undefined>("tag");
const sortOptions = [
  { label: "拍摄时间（新→旧）", value: "exif.dateTimeOriginal,desc" },
  { label: "拍摄时间（旧→新）", value: "exif.dateTimeOriginal,asc" },
  { label: "创建时间（新→旧）", value: "metadata.creationTimestamp,desc" },
  { label: "创建时间（旧→新）", value: "metadata.creationTimestamp,asc" },
];

const selectedSort = useRouteQuery<string | undefined>("sort", undefined);

const tagFilterValue = computed({
  get: () => tagFilter.value,
  set: (value: string | number | boolean | undefined) => {
    tagFilter.value = typeof value === "string" ? value : undefined;
  },
});

const selectedSortValue = computed({
  get: () => selectedSort.value,
  set: (value: string | number | boolean | undefined) => {
    selectedSort.value = typeof value === "string" ? value : undefined;
  },
});

// ==================== Modals & dialogs ====================
const selectedPhoto = shallowRef<Photo | undefined>();
const previewPhoto = shallowRef<Photo>();
const editingModal = shallowRef(false);
const uploadModal = shallowRef(false);

const { data: groups } = useGroupsFetch();

const {
  data: photos,
  isLoading,
  refetch,
  isFetching,
} = usePhotosFetch({
  page,
  size,
  keyword,
  selectedGroup,
  tagFilter,
  selectedSort,
});

// ==================== Selection ====================
const { selectedPhotos, selectedCount, isSelected, toggle, setAll, clear } = usePhotoSelection(
  computed(() => photos.value?.items || []),
);

// ==================== Batch operations ====================
const { isBatchOperating, runWithConcurrency } = useBatchOperations();

// ==================== Photo navigation ====================
const handleSelectPrevious = () => {
  if (!photos.value) return;
  const currentIndex = photos.value.items.findIndex(
    (photo) => photo.metadata.name === selectedPhoto.value?.metadata.name,
  );
  if (currentIndex > 0) {
    selectedPhoto.value = photos.value.items[currentIndex - 1];
    return;
  }
  if (currentIndex <= 0) {
    selectedPhoto.value = undefined;
  }
};

const handleSelectNext = () => {
  if (!photos.value) return;
  if (!selectedPhoto.value) {
    selectedPhoto.value = photos.value.items[0];
    return;
  }
  const currentIndex = photos.value.items.findIndex(
    (photo) => photo.metadata.name === selectedPhoto.value?.metadata.name,
  );
  if (currentIndex !== photos.value.items.length - 1) {
    selectedPhoto.value = photos.value.items[currentIndex + 1];
  }
};

// ==================== Batch handlers ====================
const handleDeleteInBatch = (withAttachment: boolean = false) => {
  const title = withAttachment
    ? `是否确认删除所选的 ${selectedCount.value} 张图片及其附件？`
    : `是否确认删除所选的 ${selectedCount.value} 张图片？`;
  Dialog.warning({
    title,
    description: "删除之后将无法恢复。",
    confirmType: "danger",
    onConfirm: async () => {
      isBatchOperating.value = true;
      try {
        const items = Array.from(selectedPhotos.value);
        await runWithConcurrency(items, (photo) =>
          photosConsoleApiClient.photo.deletePhoto({
            name: photo.metadata.name,
            withAttachment,
          }),
        );
        Toast.success(`已删除 ${items.length} 张图片`);
      } catch {
        Toast.error("部分图片删除失败，请重试");
      } finally {
        isBatchOperating.value = false;
        clear();
        refetchAll();
      }
    },
  });
};

const batchMoveGroup = shallowRef("");

const handleBatchMoveGroup = async () => {
  if (!batchMoveGroup.value) return;
  const items = Array.from(selectedPhotos.value);
  isBatchOperating.value = true;
  try {
    await runWithConcurrency(items, (photo) => {
      const update = cloneDeep(photo);
      update.spec.groupName = batchMoveGroup.value;
      return photosCoreApiClient.photo.updatePhoto({
        name: photo.metadata.name,
        photo: update,
      });
    });
    Toast.success(`已移动 ${items.length} 张图片到目标分组`);
    clear();
  } catch {
    Toast.error("部分图片移动失败，请重试");
  } finally {
    isBatchOperating.value = false;
    batchMoveGroup.value = "";
    refetchAll();
  }
};

const batchTags = ref<string[]>([]);
const handleBatchAddTags = async () => {
  if (!batchTags.value.length) return;
  const items = Array.from(selectedPhotos.value);
  isBatchOperating.value = true;
  try {
    await runWithConcurrency(items, (photo) => {
      const update = cloneDeep(photo);
      const existing = new Set(update.spec.tags || []);
      batchTags.value.forEach((tag) => existing.add(tag));
      update.spec.tags = Array.from(existing);
      return photosCoreApiClient.photo.updatePhoto({
        name: photo.metadata.name,
        photo: update,
      });
    });
    Toast.success(`已为 ${items.length} 张图片添加标签`);
    clear();
  } catch {
    Toast.error("部分标签添加失败，请重试");
  } finally {
    isBatchOperating.value = false;
    batchTags.value = [];
    refetchAll();
  }
};

const handleBatchReextractExif = async () => {
  const items = Array.from(selectedPhotos.value);
  isBatchOperating.value = true;
  try {
    await runWithConcurrency(items, (photo) =>
      photosConsoleApiClient.photo.reextractExif({
        name: photo.metadata.name,
      }),
    );
    Toast.success(`已重新读取 ${items.length} 张图片的 EXIF 信息`);
    clear();
  } catch {
    Toast.error("部分图片 EXIF 读取失败，请重试");
  } finally {
    isBatchOperating.value = false;
    refetchAll();
  }
};

function handleClearFilters() {
  keyword.value = "";
  tagFilter.value = "";
  selectedSort.value = undefined;
}

watch([keyword, tagFilter, selectedSort, selectedGroup], () => {
  page.value = 1;
});

// ==================== Refetch helpers ====================
const refetchAll = async () => {
  queryClient.invalidateQueries({ queryKey: [QK_PHOTOS] });
  queryClient.invalidateQueries({ queryKey: [QK_PHOTO_GROUPS] });
  queryClient.invalidateQueries({ queryKey: [QK_PHOTO_TAGS] });
  clear();
};

const handleOpenEditingModal = (photo?: Photo) => {
  selectedPhoto.value = photo;
  editingModal.value = true;
};

const onEditingModalClose = () => {
  editingModal.value = false;
  selectedPhoto.value = undefined;
};

// ==================== Computed ====================
const currentGroupName = computed(() => {
  if (selectedGroup.value === ALL_GROUPS) {
    return "全部";
  }
  if (selectedGroup.value === UNGROUPED) {
    return "未分组";
  }
  const group = groups.value?.find((g) => g.metadata.name === selectedGroup.value);
  return group?.spec.displayName || "全部";
});

const hasActiveFilters = computed(() => !!keyword.value || !!tagFilter.value);

const handleRouteToFront = () => {
  window.open("/photos", "_blank");
};

function onUploadModalClose() {
  uploadModal.value = false;
  queryClient.invalidateQueries({ queryKey: [QK_PHOTO_GROUPS] });
  queryClient.invalidateQueries({ queryKey: [QK_PHOTOS] });
}
</script>

<template>
  <VPageShell>
    <template #header>
      <VPageHeader title="图库">
        <template #icon>
          <RiImage2Line />
        </template>
        <template #actions>
          <VButton variant="ghost" @click="handleRouteToFront">
            <template #icon>
              <IconExternalLinkLine />
            </template>
            跳转到前台
          </VButton>
          <AddButton :default-group="resolveGroupForWrite(selectedGroup)" />
        </template>
      </VPageHeader>
    </template>

    <div class=":uno: flex flex-col gap-4">
      <VCard flush>
        <template #header>
          <GroupFilter />
        </template>
        <template #toolbar>
          <VListToolbar
            data-photo-list-toolbar
            :selectable="utils.permission.has(['plugin:photos:manage'])"
            :selected-count="selectedCount"
            :item-count="photos?.items?.length || 0"
            :refreshing="isFetching"
            batch-actions-placement="action-bar"
            @select-all-change="setAll"
            @refresh="refetch()"
            @clear-filters="handleClearFilters"
            @clear-selection="clear"
          >
            <template #search>
              <SearchInput v-model="keyword" />
            </template>

            <template #batchActions>
              <VDropdown placement="top">
                <VButton color="danger" variant="ghost" :disabled="isBatchOperating">
                  <template #icon>
                    <IconDeleteBin />
                  </template>
                  <span class=":uno: inline-flex gap-1 items-center">
                    删除
                    <IconArrowUpLine class=":uno: opacity-70 h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </VButton>
                <template #popper>
                  <VDropdownItem type="danger" @click="handleDeleteInBatch(false)"> 仅删除图片 </VDropdownItem>
                  <VDropdownItem type="danger" @click="handleDeleteInBatch(true)"> 删除图片及附件 </VDropdownItem>
                </template>
              </VDropdown>
              <VDropdown placement="top">
                <VButton color="primary" variant="soft" :disabled="isBatchOperating">
                  <template #icon>
                    <IconFolder />
                  </template>
                  <span class=":uno: inline-flex gap-1 items-center">
                    移动到分组
                    <IconArrowUpLine class=":uno: opacity-70 h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </VButton>
                <template #popper>
                  <VDropdownItem
                    v-for="g in groups"
                    :key="g.metadata.name"
                    @click="
                      batchMoveGroup = g.metadata.name;
                      handleBatchMoveGroup();
                    "
                  >
                    {{ g.spec.displayName }}
                  </VDropdownItem>
                </template>
              </VDropdown>
              <VDropdown placement="top">
                <VButton variant="ghost" :disabled="isBatchOperating">
                  <template #icon>
                    <RiPriceTag3Line />
                  </template>
                  <span class=":uno: inline-flex gap-1 items-center">
                    添加标签
                    <IconArrowUpLine class=":uno: opacity-70 h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </VButton>
                <template #popper>
                  <div class=":uno: p-2 min-w-[200px]">
                    <FormKit
                      v-model="batchTags"
                      type="select"
                      :multiple="true"
                      :searchable="true"
                      :allowCreate="true"
                      :options="tagOptions"
                      placeholder="输入标签"
                    />
                    <VButton color="primary" class=":uno: mt-2 w-full" @click="handleBatchAddTags"> 确认添加 </VButton>
                  </div>
                </template>
              </VDropdown>
              <VButton variant="ghost" :disabled="isBatchOperating" @click="handleBatchReextractExif">
                <template #icon>
                  <IconRefreshLine />
                </template>
                重新读取 EXIF
              </VButton>
            </template>

            <template #filters>
              <VFilterDropdown
                v-model="tagFilterValue"
                label="标签"
                show-clear-option
                clear-label="全部"
                :options="tagOptions"
              />
              <VFilterDropdown
                v-model="selectedSortValue"
                label="排序"
                show-clear-option
                clear-label="默认"
                :options="sortOptions"
              />
            </template>

            <template #actions>
              <VSegmentedControl v-model="viewMode" aria-label="显示方式" :options="viewModes" size="sm" />
              <VButton variant="ghost" size="sm" label="刷新" :loading="isFetching" @click="() => refetch()">
                <template #icon>
                  <IconRefreshLine />
                </template>
              </VButton>
            </template>
          </VListToolbar>
        </template>
        <!-- Content -->
        <VLoading v-if="isLoading" class=":uno: py-16" />

        <Transition v-else-if="!photos?.items?.length" appear name="fade">
          <div class=":uno: px-4 flex min-h-[420px] items-center justify-center">
            <VEmpty
              :message="
                hasActiveFilters ? '没有符合当前筛选条件的图片。' : `当前分组「${currentGroupName}」还没有图片。`
              "
              title="当前没有图片"
            >
              <template #actions>
                <VSpace>
                  <VButton @click="() => refetch()">刷新</VButton>
                  <VButton
                    v-if="utils.permission.has(['plugin:photos:manage'])"
                    color="primary"
                    @click="uploadModal = true"
                  >
                    <template #icon>
                      <IconAddCircle class=":uno: h-4 w-4" />
                    </template>
                    上传图片
                  </VButton>
                </VSpace>
              </template>
            </VEmpty>
          </div>
        </Transition>

        <div v-else :class="showTable ? '' : ':uno: p-4'">
          <div
            v-if="!showTable"
            class=":uno: gap-3 grid grid-cols-2 2xl:grid-cols-7 lg:grid-cols-5 md:grid-cols-4 sm:grid-cols-3 xl:grid-cols-6"
          >
            <PhotoGridItem
              v-for="photo in photos.items"
              :key="photo.metadata.name"
              :photo="photo"
              :select-mode="selectedCount > 0"
              :is-selected="isSelected(photo)"
              @select="toggle(photo)"
              @open-edit="handleOpenEditingModal(photo)"
            />
          </div>

          <PhotoTable
            v-else
            :photos="photos.items"
            :is-selected="isSelected"
            :information-only="informationOnly"
            @toggle-select="toggle"
            @open-edit="handleOpenEditingModal"
            @preview="previewPhoto = $event"
          />
        </div>

        <template #footer>
          <VPagination
            v-model:page="page"
            v-model:size="size"
            :total="photos?.total || 0"
            :size-options="[30, 60, 120, 240]"
          />
        </template>
      </VCard>
    </div>
  </VPageShell>

  <PhotoPreviewModal
    v-if="previewPhoto"
    :url="previewPhoto.spec.url"
    :title="previewPhoto.spec.displayName"
    @close="previewPhoto = undefined"
  />

  <PhotoEditingModal v-if="editingModal && selectedPhoto" :photo="selectedPhoto" @close="onEditingModalClose">
    <template #append-actions>
      <span @click="handleSelectPrevious">
        <IconArrowLeft />
      </span>
      <span @click="handleSelectNext">
        <IconArrowRight />
      </span>
    </template>
  </PhotoEditingModal>

  <PhotoUploadModal
    v-if="uploadModal"
    :default-group="resolveGroupForWrite(selectedGroup)"
    @close="onUploadModalClose"
  />
</template>

<style scoped>
@media (max-width: 559px) {
  :deep([data-photo-list-toolbar]) {
    row-gap: 0.5rem;
    flex-wrap: wrap;
  }

  :deep([data-photo-list-toolbar] > div:not([data-list-toolbar-selection]):not(:last-child)) {
    min-width: 10rem;
  }

  :deep([data-photo-list-toolbar] > div:last-child) {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
