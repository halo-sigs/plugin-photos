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
      template:
        "<button type='button' :disabled='disabled || loading'><slot name='icon' /><slot /></button>",
    },
    VModal: {
      props: ["title"],
      emits: ["close"],
      template:
        "<section role='dialog' :aria-label='title'><button type='button' @click=\"$emit('close')\">关闭预览</button><slot /><slot name='footer' /></section>",
    },
    VCard: slots,
    VSpace: slots,
    VPageHeader: slots,
    VPageShell: slots,
    VDropdown: slots,
    VDropdownItem: slots,
    VEmpty: slots,
    VLoading: slots,
    VAlert: slots,
    VTag: { template: "<span><slot /></span>" },
    VSegmentedControl: {
      props: ["modelValue", "options"],
      emits: ["update:modelValue"],
      template:
        "<div><button v-for='option in options' :key='option.value' type='button' :aria-label='option.ariaLabel' @click=\"$emit('update:modelValue', option.value)\">{{ option.ariaLabel }}</button></div>",
    },
    VSwitch: {
      props: ["modelValue", "label"],
      emits: ["update:modelValue", "change"],
      template:
        "<label><input type='checkbox' :checked='modelValue' @change='onChange' /><slot name='label'>{{ label }}</slot></label>",
      setup(
        _props: unknown,
        { emit }: { emit: (event: string, value: boolean) => void },
      ) {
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
      props: ["selectable", "selectedCount", "itemCount", "refreshing"],
      emits: ["select-all-change", "refresh", "clear-filters"],
      template:
        "<div><slot name='selection' /><slot name='batchActions' /><slot name='search' /><slot name='filters' /><slot name='actions' /></div>",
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
    IconArrowLeft: icon,
    IconArrowRight: icon,
    IconExternalLinkLine: icon,
    IconGrid: icon,
    IconList: icon,
    IconRefreshLine: icon,
    IconCheckboxFill: icon,
    Dialog: { warning: vi.fn() },
    Toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
  };
});

vi.mock("@halo-dev/ui-shared", () => ({
  utils: {
    attachment: { getThumbnailUrl: vi.fn((url: string) => `${url}?width=400`) },
    permission: { has: vi.fn(() => true) },
    date: { format: (value?: string) => value || "-" },
  },
}));

vi.mock("@/api", () => ({
  photosCoreApiClient: { photo: { patchPhoto: vi.fn() } },
  photosConsoleApiClient: { photo: { listPhotos: vi.fn() } },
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
