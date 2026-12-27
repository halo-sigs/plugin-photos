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
    :data-has-actions="Boolean($slots.actions)"
    :class="[
      ':uno: relative flex h-full shrink-0 items-center transition-colors',
      selected ? ':uno: bg-primary/5' : ':uno: hover:bg-surface-hover',
    ]"
  >
    <button
      type="button"
      :aria-pressed="selected"
      :class="[
        ':uno: inline-flex h-full cursor-pointer items-center gap-1.5 border-0 bg-transparent px-2.5 text-[13px] whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-inset',
        selected
          ? ':uno: font-semibold text-foreground'
          : ':uno: font-medium text-foreground-secondary hover:text-foreground',
        selected && $slots.actions ? ':uno: pr-1' : '',
      ]"
      @click="emit('select')"
    >
      <span class=":uno: max-w-[12rem] truncate">{{ displayName }}</span>
      <span
        v-if="count !== undefined"
        data-group-count
        :class="selected ? ':uno: bg-primary-soft text-foreground' : ':uno: bg-surface-muted text-foreground-secondary'"
        class=":uno: text-[11px] leading-none font-medium px-1.5 rounded-full inline-flex h-[19px] min-w-[19px] transition-opacity items-center justify-center tabular-nums"
      >
        {{ count }}
      </span>
      <slot />
    </button>
    <div
      v-if="$slots.actions"
      data-group-actions-wrap
      :class="
        selected
          ? ':uno: pr-1.5 inline-flex items-center'
          : ':uno: right-1.5 inset-y-0 absolute inline-flex items-center'
      "
    >
      <slot name="actions" />
    </div>
    <span
      v-if="selected"
      class=":uno: rounded-t bg-primary h-0.5 pointer-events-none inset-x-1 bottom-0 absolute"
      aria-hidden="true"
    />
  </div>
</template>
<style scoped>
[data-group-tab][data-selected="false"] [data-group-actions-wrap] {
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s;
}

[data-group-tab][data-selected="false"]:hover [data-group-actions-wrap],
[data-group-tab][data-selected="false"]:focus-within [data-group-actions-wrap] {
  opacity: 1;
  pointer-events: auto;
}

[data-group-tab][data-selected="false"][data-has-actions="true"]:hover [data-group-count],
[data-group-tab][data-selected="false"][data-has-actions="true"]:focus-within [data-group-count] {
  opacity: 0;
}
</style>
