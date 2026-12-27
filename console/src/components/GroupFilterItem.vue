<script lang="ts" setup>
defineProps<{
  selected: boolean;
  displayName: string;
  count?: number;
}>();

const emit = defineEmits<{
  (event: "select"): void;
}>();
</script>
<template>
  <div
    data-group-tab
    :data-selected="selected"
    :class="[
      ':uno: relative flex h-full shrink-0 items-center pl-1.5 pr-0.5 transition-colors first:pl-2.5',
      selected ? ':uno: bg-primary/5' : ':uno: hover:bg-surface-hover',
    ]"
  >
    <button
      type="button"
      :aria-pressed="selected"
      :class="[
        ':uno: inline-flex h-full cursor-pointer items-center gap-1.5 border-0 bg-transparent px-1 text-[13px] whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-inset',
        selected
          ? ':uno: font-semibold text-foreground'
          : ':uno: font-medium text-foreground-secondary hover:text-foreground',
      ]"
      @click="emit('select')"
    >
      <span class=":uno: max-w-[12rem] truncate">{{ displayName }}</span>
      <span
        v-if="count !== undefined"
        :class="selected ? ':uno: bg-primary-soft text-foreground' : ':uno: bg-surface-muted text-foreground-secondary'"
        class=":uno: text-[11px] leading-none font-medium px-1.5 rounded-full inline-flex h-[19px] min-w-[19px] items-center justify-center tabular-nums"
      >
        {{ count }}
      </span>
      <slot />
    </button>
    <slot name="actions" />
    <span
      v-if="selected"
      class=":uno: rounded-t bg-primary h-0.5 pointer-events-none inset-x-1 bottom-0 absolute"
      aria-hidden="true"
    />
  </div>
</template>
<style scoped>
[data-group-tab] :slotted([data-group-actions]) {
  opacity: 0;
  transition: opacity 0.12s;
}

[data-group-tab]:hover :slotted([data-group-actions]),
[data-group-tab]:focus-within :slotted([data-group-actions]),
[data-group-tab][data-selected="true"] :slotted([data-group-actions]) {
  opacity: 1;
}
</style>
