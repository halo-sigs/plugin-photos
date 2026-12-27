import { photosConsoleApiClient } from "@/api";
import type { PhotoGroup } from "@/api/generated";
import GroupFilter from "@/components/GroupFilter.vue";
import { utils } from "@halo-dev/ui-shared";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { AxiosHeaders } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { vueQuery } from "./fixtures";

const groupState = vi.hoisted(() => ({ groups: [] as PhotoGroup[] }));

vi.mock("@/composables/useGroupsFetch", async () => {
  const { computed } = await import("vue");
  return {
    QK_PHOTO_GROUPS: "test:groups",
    useGroupsFetch: () => ({ data: computed(() => groupState.groups) }),
  };
});

const listPhotos = vi.mocked(photosConsoleApiClient.photo.listPhotos);

function group(name: string, displayName: string, photoCount: number): PhotoGroup {
  return {
    apiVersion: "core.halo.run/v1alpha1",
    kind: "PhotoGroup",
    metadata: { name },
    spec: { displayName, priority: 0 },
    status: { photoCount },
  };
}

async function mountGroupFilter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/photos", component: GroupFilter }],
  });
  await router.push("/photos");
  await router.isReady();
  const wrapper = mount(GroupFilter, {
    global: { plugins: [router, vueQuery()] },
  });
  await vi.waitFor(() => expect(wrapper.text()).toContain("全部"));
  return { wrapper, router };
}

function tab(wrapper: VueWrapper, name: string) {
  return wrapper.findAll("button[aria-pressed]").find((button) => button.text().includes(name))!;
}

function tabCount(wrapper: VueWrapper, name: string) {
  const spans = tab(wrapper, name).findAll("span");
  return spans[spans.length - 1]!.text();
}

beforeEach(() => {
  groupState.groups = [group("nature", "自然", 4), group("travel", "旅行", 2)];
  listPhotos.mockResolvedValue({
    data: {
      items: [],
      page: 1,
      size: 1,
      total: 1,
      totalPages: 1,
      first: true,
      last: true,
      hasNext: false,
      hasPrevious: false,
    },
    status: 200,
    statusText: "OK",
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
});

describe("GroupFilter", () => {
  it("renders the flat tab bar with counts and group management actions", async () => {
    const { wrapper } = await mountGroupFilter();

    await vi.waitFor(() => expect(tabCount(wrapper, "全部")).toBe("7"));
    expect(tabCount(wrapper, "未分组")).toBe("1");
    expect(tabCount(wrapper, "自然")).toBe("4");
    expect(tabCount(wrapper, "旅行")).toBe("2");
    expect(listPhotos).toHaveBeenCalledWith(expect.objectContaining({ size: 1, ungrouped: true }));
    expect(tab(wrapper, "全部").attributes("aria-pressed")).toBe("true");
    expect(wrapper.find('button[aria-label="新建分组"]').exists()).toBe(true);
    expect(wrapper.find('button[aria-label="管理分组 自然"]').exists()).toBe(true);
    expect(wrapper.find('button[aria-label="管理分组 未分组"]').exists()).toBe(false);
  });

  it("updates the selected group route query when tabs are clicked", async () => {
    const { wrapper, router } = await mountGroupFilter();

    await tab(wrapper, "未分组").trigger("click");
    await flushPromises();
    expect(tab(wrapper, "未分组").attributes("aria-pressed")).toBe("true");
    expect(tab(wrapper, "全部").attributes("aria-pressed")).toBe("false");
    expect(router.currentRoute.value.query.group).toBe("__ungrouped__");

    await tab(wrapper, "自然").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query.group).toBe("nature");

    await tab(wrapper, "全部").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query.group).toBeUndefined();
  });

  it("resets selectedGroup to all when deleting the currently selected group", async () => {
    const { Dialog } = await import("@halo-dev/components");
    const deletePhotoGroup = vi.mocked(photosConsoleApiClient.group.deletePhotoGroup);
    deletePhotoGroup.mockResolvedValue({} as never);
    vi.mocked(Dialog.warning).mockImplementation((options) => {
      void options?.onConfirm?.();
      return undefined;
    });

    const { wrapper, router } = await mountGroupFilter();
    await tab(wrapper, "自然").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query.group).toBe("nature");

    const deleteOnlyBtn = wrapper.findAll("button").find((b) => b.text().includes("仅删除分组（图片变为未分组）"))!;
    await deleteOnlyBtn.trigger("click");
    await flushPromises();

    expect(deletePhotoGroup).toHaveBeenCalledWith({
      name: "nature",
      deletePhotos: false,
      withAttachment: false,
    });
    expect(router.currentRoute.value.query.group).toBeUndefined();
  });

  it("hides creation and group management controls without manage permission", async () => {
    vi.mocked(utils.permission.has).mockReturnValue(false);
    try {
      const { wrapper } = await mountGroupFilter();
      expect(wrapper.find('button[aria-label="新建分组"]').exists()).toBe(false);
      expect(wrapper.find('button[aria-label="管理分组 自然"]').exists()).toBe(false);
    } finally {
      vi.mocked(utils.permission.has).mockReturnValue(true);
    }
  });
});
