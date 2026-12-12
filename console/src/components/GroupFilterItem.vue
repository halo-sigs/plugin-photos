<script lang="ts" setup>
defineProps<{
  selected: boolean;
  displayName: string;
}>();
</script>
<template>
  <button
    type="button"
    :class="[
      ':uno: relative inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border text-sm font-medium transition-all select-none px-2.5 py-1.5',
      {
        ':uno: border-primary/30 bg-primary-soft text-primary shadow-sm': selected,
        ':uno: border-border bg-surface text-foreground-secondary hover:border-border-strong hover:bg-surface-subtle':
          !selected,
      },
    ]"
  >
    <span class=":uno: max-w-[12rem] truncate">{{ displayName }}</span>
    <slot />
  </button>
</template>
