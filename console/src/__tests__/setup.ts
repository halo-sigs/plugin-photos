import { config, enableAutoUnmount } from "@vue/test-utils";
import { afterEach, beforeEach, vi } from "vitest";

// Halo provides these components and utilities at runtime. Keep their slots and
// events, while mounting the plugin's own components and FormKit inputs normally.
vi.mock("@halo-dev/components", () => {
  const slots = {
    template:
      "<div><slot name='header' /><slot name='toolbar' /><slot name='actions' /><slot name='icon' /><slot /><slot name='footer' /></div>",
  };
  const icon = { template: "<span />" };
  return {
    VButton: {
      props: ["disabled", "size", "type", "color", "variant", "label", "loading", "block"],
      template: "<button type='button' :disabled='disabled || loading'><slot name='icon' /><slot /></button>",
    },
    VModal: {
      props: ["title"],
      emits: ["close"],
      template:
        "<section role='dialog' :aria-label='title'><div data-modal-actions><slot name='actions' /></div><button type='button' data-modal-close @click=\"$emit('close')\">关闭预览</button><slot /><slot name='footer' /></section>",
    },
    VCard: {
      props: ["flush", "variant"],
      template: `
        <section class="v-card">
          <slot name="header" />
          <slot name="toolbar" />
          <slot name="actions" />
          <slot />
          <slot name="footer" />
        </section>
      `,
    },
    VSpace: slots,
    VPageHeader: {
      props: ["title"],
      template: `
        <header data-page-header>
          <slot name="icon" />
          <h1>{{ title }}</h1>
          <div data-page-header-actions><slot name="actions" /></div>
        </header>
      `,
    },
    VPageShell: {
      template: "<div><slot name='header' /><slot /></div>",
    },
    VDropdown: {
      props: ["shown", "placement", "distance"],
      emits: ["update:shown"],
      template: "<div><slot /><slot name='popper' :hide='() => $emit(\"update:shown\", false)' /></div>",
    },
    VDropdownDivider: { template: "<hr />" },
    VDropdownItem: {
      props: ["type", "disabled"],
      emits: ["click"],
      template: "<button type='button' :disabled='disabled' @click=\"$emit('click', $event)\"><slot /></button>",
    },
    VEmpty: slots,
    VLoading: slots,
    VAlert: slots,
    VTag: { template: "<span><slot /></span>" },
    VSegmentedControl: {
      props: ["modelValue", "options", "ariaLabel", "size"],
      emits: ["update:modelValue", "change"],
      template: `
        <div role="radiogroup" :aria-label="ariaLabel">
          <button
            v-for="option in options"
            :key="option.value"
            :aria-label="option.ariaLabel"
            :aria-checked="modelValue === option.value"
            :data-state="modelValue === option.value ? 'checked' : 'unchecked'"
            :data-value="option.value"
            type="button"
            @click="onClick(option.value)"
          >
            {{ option.label || option.ariaLabel }}
          </button>
        </div>
      `,
      setup(_props: unknown, { emit }: { emit: (event: string, value: unknown) => void }) {
        return {
          onClick(value: unknown) {
            emit("update:modelValue", value);
            emit("change", value);
          },
        };
      },
    },
    VSwitch: {
      props: ["modelValue", "label"],
      emits: ["update:modelValue", "change"],
      template:
        "<label><input type='checkbox' :checked='modelValue' @change='onChange' /><slot name='label'>{{ label }}</slot></label>",
      setup(_props: unknown, { emit }: { emit: (event: string, value: boolean) => void }) {
        return {
          onChange(event: Event) {
            const checked = (event.target as HTMLInputElement).checked;
            emit("update:modelValue", checked);
            emit("change", checked);
          },
        };
      },
    },
    VListToolbar: {
      props: ["selectable", "selectedCount", "itemCount", "refreshing", "batchActionsPlacement"],
      emits: ["select-all-change", "refresh", "clear-filters", "clear-selection"],
      template: `
        <div data-list-toolbar>
          <slot name="selection" />
          <input
            v-if="selectable"
            :checked="itemCount > 0 && selectedCount >= itemCount"
            aria-label="全选当前页"
            type="checkbox"
            @change="onSelectAllChange"
          />
          <slot name="search" />
          <slot name="filters" />
          <slot name="actions" />
          <div v-if="selectedCount > 0 && batchActionsPlacement === 'action-bar'" data-action-bar>
            <span data-action-bar-count>{{ selectedCount }}</span>
            <button
              type="button"
              data-action-bar-toggle
              @click="$emit('select-all-change', selectedCount < itemCount)"
            >
              {{ selectedCount < itemCount ? "全选" : "取消全选" }}
            </button>
            <slot name="batchActions" />
            <button type="button" data-action-bar-close @click="$emit('clear-selection')">关闭</button>
          </div>
          <div v-else-if="selectedCount > 0">
            <slot name="batchActions" />
          </div>
        </div>
      `,
      setup(_props: unknown, { emit }: { emit: (event: string, value: boolean) => void }) {
        return {
          onSelectAllChange(event: Event) {
            emit("select-all-change", (event.target as HTMLInputElement).checked);
          },
        };
      },
    },
    VFilterDropdown: {
      props: ["modelValue", "options", "label"],
      emits: ["update:modelValue", "select", "search", "load-more"],
      template: "<div />",
    },
    VTable: {
      props: ["data", "columns", "rowKey", "rowSelection", "emptyText"],
      template: `
        <table>
          <tbody>
            <tr v-for="row in data" :key="typeof rowKey === 'function' ? rowKey(row) : row.metadata.name">
              <td v-for="column in columns" :key="column.id">
                <slot :name="'cell-' + column.id" :original="row" :value="undefined" />
              </td>
            </tr>
          </tbody>
        </table>
      `,
    },
    createTableColumnHelper: () => ({
      display: (definition: { id: string }) => definition,
      accessor: (accessor: string, definition: { id?: string }) => ({
        ...definition,
        id: definition.id || accessor,
        accessorKey: accessor,
      }),
      columns: (definitions: unknown[]) => definitions,
    }),
    VPagination: { props: ["page", "size", "total"], emits: ["update:page", "update:size"], template: "<div />" },
    IconAddCircle: icon,
    IconArrowDownLine: icon,
    IconArrowLeft: icon,
    IconArrowRight: icon,
    IconArrowUpLine: icon,
    IconCheck: icon,
    IconDeleteBin: icon,
    IconExternalLinkLine: icon,
    IconEye: icon,
    IconEyeOff: icon,
    IconFolder: icon,
    IconGrid: icon,
    IconList: icon,
    IconMore: icon,
    IconRefreshLine: icon,
    IconCheckboxFill: icon,
    Dialog: { warning: vi.fn() },
    Toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn(), info: vi.fn() },
  };
});

vi.mock("@halo-dev/ui-shared", () => ({
  utils: {
    attachment: {
      getThumbnailUrl: vi.fn((url: string) => `${url}?width=400`),
      handleThumbnailError: vi.fn((event: Event, originalUrl: string) => {
        const target = event.target as HTMLImageElement | null;
        if (!target || target.getAttribute("src") === originalUrl) {
          return;
        }
        target.src = originalUrl;
      }),
    },
    permission: { has: vi.fn(() => true) },
    date: { format: (value?: string) => value || "-" },
  },
}));

vi.mock("@/api", () => ({
  photosCoreApiClient: { photo: { patchPhoto: vi.fn() } },
  photosConsoleApiClient: {
    photo: { listPhotos: vi.fn(), deletePhoto: vi.fn(), reextractExif: vi.fn() },
    group: { deletePhotoGroup: vi.fn() },
  },
}));

vi.mock("@/composables/useGroupsFetch", async () => {
  const { ref } = await import("vue");
  return { QK_PHOTO_GROUPS: "test:groups", useGroupsFetch: () => ({ data: ref([]) }) };
});

vi.mock("@/composables/usePhotoTags", async () => {
  const { ref } = await import("vue");
  return { QK_PHOTO_TAGS: "test:tags", usePhotoTags: () => ({ tagOptions: ref([]) }) };
});

config.global.directives.tooltip = {};
enableAutoUnmount(afterEach);
beforeEach(() => localStorage.clear());
