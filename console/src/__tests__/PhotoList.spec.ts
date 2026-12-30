import { photosConsoleApiClient } from "@/api";
import PhotoGridItem from "@/components/PhotoGridItem.vue";
import PhotoTable from "@/components/PhotoTable.vue";
import PhotoList from "@/views/PhotoList.vue";
import { utils } from "@halo-dev/ui-shared";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { AxiosHeaders } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { formKit, photos, vueQuery } from "./fixtures";

vi.mock("@/components/GroupFilter.vue", () => ({ default: { template: "<div />" } }));

const listPhotos = vi.mocked(photosConsoleApiClient.photo.listPhotos);

beforeEach(() => {
  listPhotos.mockResolvedValue({
    data: {
      items: photos,
      page: 1,
      size: 60,
      total: 120,
      totalPages: 2,
      first: true,
      last: false,
      hasNext: true,
      hasPrevious: false,
    },
    status: 200,
    statusText: "OK",
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
});

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/photos", component: PhotoList }],
  });
  await router.push("/photos");
  await router.isReady();
  const wrapper = mount(PhotoList, {
    global: {
      plugins: [router, vueQuery(), formKit],
      stubs: {
        SearchInput: true,
        FilterDropdown: true,
        FilterCleanButton: true,
        AnnotationsForm: true,
      },
    },
  });
  await vi.waitFor(() => expect(wrapper.text()).toContain("山间日出"));
  return { wrapper, router };
}

function viewButton(wrapper: VueWrapper, value: string) {
  return wrapper.get(`[aria-label="显示方式"] [data-value="${value}"]`);
}

describe("PhotoList view modes", () => {
  it("defaults to grid view with thumbnails and page header actions", async () => {
    const { wrapper } = await mountView();
    expect(viewButton(wrapper, "grid").attributes("data-state")).toBe("checked");
    expect(wrapper.findComponent(PhotoGridItem).exists()).toBe(true);
    expect(wrapper.findComponent(PhotoTable).exists()).toBe(false);
    expect(wrapper.findAll("img")).toHaveLength(photos.length);
    expect(utils.attachment.getThumbnailUrl).toHaveBeenCalled();
    expect(listPhotos).toHaveBeenCalledWith(expect.objectContaining({ page: 1, size: 60 }));
    expect(wrapper.get("[data-page-header-actions]").text()).toContain("新增");
    expect(wrapper.get("[data-page-header-actions]").text()).toContain("跳转到前台");
    expect(wrapper.get("[data-list-toolbar]").text()).not.toContain("新增");
  });

  it("falls back to the original image when a grid thumbnail fails", async () => {
    const { wrapper } = await mountView();
    const image = wrapper.get("img");
    expect(image.attributes("src")).toBe(`${photos[0]!.spec.url}?width=400`);

    await image.trigger("error");

    expect(utils.attachment.handleThumbnailError).toHaveBeenCalledWith(expect.any(Event), photos[0]!.spec.url);
    expect(image.attributes("src")).toBe(photos[0]!.spec.url);
  });

  it("switches between grid, list and information modes and persists the choice", async () => {
    const { wrapper } = await mountView();

    await viewButton(wrapper, "information").trigger("click");
    expect(wrapper.findComponent(PhotoTable).exists()).toBe(true);
    expect(wrapper.findAll("img")).toHaveLength(0);
    expect(localStorage.getItem("plugin:photos:informationOnly")).toBe("true");
    expect(localStorage.getItem("plugin:photos:viewMode")).toBe("grid");
    wrapper.unmount();

    const second = await mountView();
    expect(viewButton(second.wrapper, "information").attributes("data-state")).toBe("checked");

    await viewButton(second.wrapper, "list").trigger("click");
    expect(second.wrapper.findComponent(PhotoTable).exists()).toBe(true);
    expect(second.wrapper.findAll("img")).toHaveLength(photos.length);
    expect(localStorage.getItem("plugin:photos:informationOnly")).toBe("false");
    expect(localStorage.getItem("plugin:photos:viewMode")).toBe("list");
    second.wrapper.unmount();

    const third = await mountView();
    expect(viewButton(third.wrapper, "list").attributes("data-state")).toBe("checked");
    expect(third.wrapper.findAll("img")).toHaveLength(photos.length);
  });

  it("restores legacy saved gallery preferences", async () => {
    localStorage.setItem("plugin:photos:informationOnly", "false");
    localStorage.setItem("plugin:photos:viewMode", "list");

    const { wrapper } = await mountView();
    expect(viewButton(wrapper, "list").attributes("data-state")).toBe("checked");
    expect(wrapper.findAll("img")).toHaveLength(photos.length);

    await viewButton(wrapper, "information").trigger("click");
    expect(localStorage.getItem("plugin:photos:viewMode")).toBe("list");

    await viewButton(wrapper, "grid").trigger("click");
    expect(wrapper.findComponent(PhotoGridItem).exists()).toBe(true);
    expect(localStorage.getItem("plugin:photos:viewMode")).toBe("grid");
  });

  it("shows batch actions in the action bar after selecting rows and clears selection on route filter changes", async () => {
    localStorage.setItem("plugin:photos:informationOnly", "true");
    const { wrapper, router } = await mountView();

    expect(wrapper.find("[data-action-bar]").exists()).toBe(false);

    await wrapper.get("tbody tr").get("input[type=checkbox]").setValue(true);
    const actionBar = wrapper.get("[data-action-bar]");
    expect(actionBar.get("[data-action-bar-count]").text()).toBe("1");
    expect(actionBar.text()).toContain("删除");
    expect(actionBar.text()).toContain("移动到分组");
    expect(actionBar.text()).toContain("未分组");
    expect(actionBar.text()).toContain("添加标签");
    expect(actionBar.text()).toContain("重新读取 EXIF");
    expect(actionBar.text()).not.toContain("取消选择");

    await actionBar.get("[data-action-bar-toggle]").trigger("click");
    expect(wrapper.get("[data-action-bar-count]").text()).toBe(String(photos.length));

    await router.replace({ path: "/photos", query: { group: "__ungrouped__" } });
    await flushPromises();
    expect(wrapper.find("[data-action-bar]").exists()).toBe(false);
  });

  it("previews only the selected photo in information mode and removes it when closed", async () => {
    localStorage.setItem("plugin:photos:informationOnly", "true");
    vi.mocked(utils.attachment.getThumbnailUrl).mockClear();
    const { wrapper } = await mountView();
    const row = wrapper.get("tbody tr:nth-child(2)");
    await row
      .findAll("button")
      .find((button) => button.text() === "预览")!
      .trigger("click");
    await vi.waitFor(() => expect(wrapper.find("img").exists()).toBe(true));
    expect(wrapper.findAll("img")).toHaveLength(1);
    expect(wrapper.get("img").attributes("src")).toBe(photos[1]!.spec.url);
    expect(wrapper.get("[role=dialog]").attributes("aria-label")).toBe("海边落日");
    expect(utils.attachment.getThumbnailUrl).not.toHaveBeenCalled();

    await wrapper.get("[role=dialog] [data-modal-close]").trigger("click");
    expect(wrapper.findAll("img")).toHaveLength(0);
  });

  it("opens the real editing form in information mode and keeps prev/next bounded without closing", async () => {
    localStorage.setItem("plugin:photos:informationOnly", "true");
    const { wrapper } = await mountView();
    await wrapper
      .get("tbody tr")
      .findAll("button")
      .find((button) => button.text() === "编辑")!
      .trigger("click");
    await vi.waitFor(() => expect(wrapper.find("input[name=url]").exists()).toBe(true));
    expect(wrapper.get("input[name=url]").element).toHaveProperty("value", photos[0]!.spec.url);
    expect(wrapper.findAll("img")).toHaveLength(0);

    const navActions = wrapper.get("[data-modal-actions]").findAll("span");
    const prevAction = navActions[0]!;
    const nextAction = navActions[2]!;

    await prevAction.trigger("click");
    expect(wrapper.find("input[name=url]").exists()).toBe(true);

    await nextAction.trigger("click");
    await flushPromises();
    expect(wrapper.get("input[name=url]").element).toHaveProperty("value", photos[1]!.spec.url);

    await prevAction.trigger("click");
    await flushPromises();
    expect(wrapper.get("input[name=url]").element).toHaveProperty("value", photos[0]!.spec.url);

    await wrapper
      .findAll("button")
      .find((button) => button.text() === "预览图片")!
      .trigger("click");
    await vi.waitFor(() => expect(wrapper.find("img").exists()).toBe(true));
    expect(wrapper.findAll("img")).toHaveLength(1);
    expect(wrapper.get("img").attributes("src")).toBe(photos[0]!.spec.url);
  });

  it("keeps pagination and filters from creating image elements in information mode", async () => {
    localStorage.setItem("plugin:photos:informationOnly", "true");
    vi.mocked(utils.attachment.getThumbnailUrl).mockClear();
    const { wrapper, router } = await mountView();
    await router.replace({ path: "/photos", query: { page: "2" } });
    await vi.waitFor(() => expect(listPhotos).toHaveBeenCalledWith(expect.objectContaining({ page: "2" })));
    await flushPromises();
    expect(wrapper.findAll("img")).toHaveLength(0);

    await router.replace({ path: "/photos", query: { tag: "风景", group: "__ungrouped__" } });
    await vi.waitFor(() =>
      expect(listPhotos).toHaveBeenCalledWith(expect.objectContaining({ tag: "风景", ungrouped: true })),
    );
    await flushPromises();
    expect(wrapper.findAll("img")).toHaveLength(0);
    expect(utils.attachment.getThumbnailUrl).not.toHaveBeenCalled();
  });
});
