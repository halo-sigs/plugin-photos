<script lang="ts" setup>
import { useGroupsFetch } from "@/composables/useGroupsFetch";
import { usePhotoTags } from "@/composables/usePhotoTags";
import type { PhotoFormState } from "@/types";
import { formatFNumber, formatFocalLength } from "@/utils/photo";
import { utils } from "@halo-dev/ui-shared";
import { computed, nextTick, ref } from "vue";
import PhotoUrlInput from "./PhotoUrlInput.vue";

defineProps<{
  name?: string;
  formState?: PhotoFormState;
}>();

const emit = defineEmits<{
  (event: "submit", data: PhotoFormState): void;
}>();

const { tagOptions } = usePhotoTags();

const { data: groups } = useGroupsFetch();

const groupOptions = computed(() => {
  return [
    { label: "未分组", value: "" },
    ...(groups.value?.map((g) => ({
      label: g.spec.displayName || g.metadata?.name,
      value: g.metadata?.name,
    })) || []),
  ];
});

const annotationsForm = ref();
const formStackClass = "formkit-stack";

async function onSubmit(data: PhotoFormState) {
  await annotationsForm.value?.handleSubmit();
  await nextTick();
  const { customAnnotations, annotations, customFormInvalid, specFormInvalid } = annotationsForm.value || {};
  if (customFormInvalid || specFormInvalid) {
    return;
  }
  emit("submit", {
    ...data,
    annotations: {
      ...annotations,
      ...customAnnotations,
    },
  });
}
</script>
<template>
  <FormKit
    id="photo-form"
    name="photo-form"
    :config="{ validationVisibility: 'submit' }"
    :preserve="true"
    type="form"
    @submit="onSubmit"
  >
    <div class=":uno: gap-4 grid md:gap-6 md:grid-cols-4">
      <div class=":uno: md:col-span-1">
        <div class=":uno: top-0 sticky">
          <span class=":uno: text-base text-foreground font-medium">常规</span>
        </div>
      </div>
      <div :class="[formStackClass, ':uno: divide-border divide-y md:col-span-3']">
        <div>
          <PhotoUrlInput :value="formState?.url" />
        </div>
        <FormKit
          name="displayName"
          label="名称"
          type="text"
          validation="required"
          :value="formState?.displayName"
        ></FormKit>
        <FormKit
          name="groupName"
          label="分组"
          type="select"
          :options="groupOptions"
          :value="formState?.groupName"
        ></FormKit>
        <FormKit name="description" label="描述" type="textarea" :value="formState?.description"></FormKit>
        <FormKit
          name="tags"
          label="标签"
          type="select"
          :multiple="true"
          :searchable="true"
          :allowCreate="true"
          :options="tagOptions"
          placeholder="输入标签"
          :value="formState?.tags"
        ></FormKit>
      </div>
    </div>
  </FormKit>

  <!-- EXIF Info Display -->
  <div v-if="formState?.exif" class=":uno: py-5">
    <div class=":uno: border-t border-border"></div>
  </div>

  <div v-if="formState?.exif" class=":uno: gap-4 grid md:gap-6 md:grid-cols-4">
    <div class=":uno: md:col-span-1">
      <div class=":uno: top-0 sticky">
        <span class=":uno: text-base text-foreground font-medium">EXIF 信息</span>
      </div>
    </div>
    <div class=":uno: md:col-span-3">
      <div class=":uno: text-sm gap-2 grid grid-cols-1 sm:grid-cols-2">
        <div v-if="formState.exif?.make" class=":uno: px-3 py-2 rounded-md bg-surface-subtle">
          <span class=":uno: text-xs text-foreground-muted block">相机品牌</span>{{ formState.exif.make }}
        </div>
        <div v-if="formState.exif?.model" class=":uno: px-3 py-2 rounded-md bg-surface-subtle">
          <span class=":uno: text-xs text-foreground-muted block">相机型号</span>{{ formState.exif.model }}
        </div>
        <div v-if="formState.exif?.lensModel" class=":uno: px-3 py-2 rounded-md bg-surface-subtle">
          <span class=":uno: text-xs text-foreground-muted block">镜头</span>{{ formState.exif.lensModel }}
        </div>
        <div v-if="formState.exif?.dateTimeOriginal" class=":uno: px-3 py-2 rounded-md bg-surface-subtle tabular-nums">
          <span class=":uno: text-xs text-foreground-muted block">拍摄时间</span
          >{{ utils.date.format(formState.exif.dateTimeOriginal) }}
        </div>
        <div v-if="formState.exif?.fNumber" class=":uno: px-3 py-2 rounded-md bg-surface-subtle tabular-nums">
          <span class=":uno: text-xs text-foreground-muted block">光圈</span>{{ formatFNumber(formState.exif.fNumber) }}
        </div>
        <div v-if="formState.exif?.exposureTime" class=":uno: px-3 py-2 rounded-md bg-surface-subtle tabular-nums">
          <span class=":uno: text-xs text-foreground-muted block">快门速度</span>{{ formState.exif.exposureTime }}s
        </div>
        <div v-if="formState.exif?.iso" class=":uno: px-3 py-2 rounded-md bg-surface-subtle tabular-nums">
          <span class=":uno: text-xs text-foreground-muted block">ISO</span>{{ formState.exif.iso }}
        </div>
        <div v-if="formState.exif?.focalLength" class=":uno: px-3 py-2 rounded-md bg-surface-subtle tabular-nums">
          <span class=":uno: text-xs text-foreground-muted block">焦距</span
          >{{ formatFocalLength(formState.exif.focalLength, formState.exif.focalLengthIn35mm) }}
        </div>
        <div
          v-if="formState.exif?.imageWidth && formState.exif?.imageHeight"
          class=":uno: px-3 py-2 rounded-md bg-surface-subtle tabular-nums"
        >
          <span class=":uno: text-xs text-foreground-muted block">尺寸</span>{{ formState.exif.imageWidth }} ×
          {{ formState.exif.imageHeight }}
        </div>
        <div
          v-if="formState.exif?.gpsLatitude && formState.exif?.gpsLongitude"
          class=":uno: px-3 py-2 rounded-md bg-surface-subtle tabular-nums sm:col-span-2"
        >
          <span class=":uno: text-xs text-foreground-muted block">位置</span
          >{{ formState.exif.gpsLatitude?.toFixed(6) }},
          {{ formState.exif.gpsLongitude?.toFixed(6) }}
        </div>
      </div>
    </div>
  </div>
  <div class=":uno: py-5">
    <div class=":uno: border-t border-border"></div>
  </div>
  <div class=":uno: gap-4 grid md:gap-6 md:grid-cols-4">
    <div class=":uno: md:col-span-1">
      <div class=":uno: top-0 sticky">
        <span class=":uno: text-base text-foreground font-medium">元数据</span>
      </div>
    </div>
    <div class=":uno: md:col-span-3">
      <AnnotationsForm
        :key="name"
        ref="annotationsForm"
        :value="formState?.annotations || {}"
        kind="Photo"
        group="core.halo.run"
      />
    </div>
  </div>
</template>
