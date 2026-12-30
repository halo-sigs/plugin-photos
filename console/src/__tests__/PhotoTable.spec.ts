import PhotoTable from "@/components/PhotoTable.vue";
import { utils } from "@halo-dev/ui-shared";
import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { formKit, photos, vueQuery } from "./fixtures";

function mountTable(informationOnly = true) {
  return mount(PhotoTable, {
    props: { photos, isSelected: () => false, informationOnly },
    global: { plugins: [vueQuery(), formKit] },
  });
}

describe("PhotoTable", () => {
  it("renders metadata without creating images or resolving thumbnails", () => {
    const wrapper = mountTable();

    expect(wrapper.text()).toContain("山间日出");
    expect(wrapper.text()).toContain("Test Camera");
    expect(wrapper.text()).toContain("风景");
    expect(wrapper.findAll("img")).toHaveLength(0);
    expect(utils.attachment.getThumbnailUrl).not.toHaveBeenCalled();
  });

  it("keeps preview, edit and selection actions available without loading images", async () => {
    const wrapper = mountTable();
    const row = wrapper.get("tbody tr:nth-child(2)");
    const buttons = row.findAll("button");

    await buttons.find((button) => button.text() === "预览")!.trigger("click");
    expect(wrapper.emitted("preview")).toEqual([[photos[1]]]);
    await buttons.find((button) => button.text() === "编辑")!.trigger("click");
    expect(wrapper.emitted("openEdit")).toEqual([[photos[1]]]);
    await row.get("input[type=checkbox]").setValue(true);
    expect(wrapper.emitted("toggleSelect")).toEqual([[photos[1], true]]);
    expect(wrapper.findAll("img")).toHaveLength(0);
  });

  it("updates memoized rows when image visibility changes", async () => {
    const wrapper = mountTable(false);
    expect(wrapper.findAll("img")).toHaveLength(photos.length);
    expect(wrapper.get("img").attributes("src")).toBe(`${photos[0]!.spec.url}?width=400`);

    await wrapper.setProps({ informationOnly: true });
    expect(wrapper.findAll("img")).toHaveLength(0);
    expect(wrapper.findAll("button").filter((button) => button.text() === "预览")).toHaveLength(photos.length);

    await wrapper.setProps({ informationOnly: false });
    expect(wrapper.findAll("img")).toHaveLength(photos.length);
  });

  it("falls back to the original image when a table thumbnail fails", async () => {
    const wrapper = mountTable(false);
    const image = wrapper.get("img");

    await image.trigger("error");

    expect(utils.attachment.handleThumbnailError).toHaveBeenCalledWith(expect.any(Event), photos[0]!.spec.url);
    expect(image.attributes("src")).toBe(photos[0]!.spec.url);
  });

  it("renders visible edit boundaries for inline name and group editing", async () => {
    const wrapper = mountTable();
    const row = wrapper.get("tbody tr:nth-child(2)");
    const nameCell = row.get("td:nth-child(3)");
    const groupCell = row.get("td:nth-child(4)");

    await nameCell.get("div > div").trigger("click");
    await flushPromises();

    const nameEditor = nameCell.get('[data-inline-edit="displayName"]');
    expect(nameEditor.find("input").element).toHaveProperty("value", "海边落日");
    expect(nameEditor.classes()).toEqual(
      expect.arrayContaining(["border", "border-primary", "bg-surface", "ring-2", "ring-primary/20"]),
    );

    await nameEditor.get("input").trigger("keydown", { key: "Escape" });
    await flushPromises();
    expect(nameCell.find('[data-inline-edit="displayName"]').exists()).toBe(false);

    await groupCell.get("div").trigger("click");
    await flushPromises();

    const groupEditor = groupCell.get('[data-inline-edit="groupName"]');
    const select = groupEditor.get("select");
    expect(select.element).toHaveProperty("value", "");
    expect(select.findAll("option").map((option) => option.text())).toContain("未分组");
    expect(groupEditor.classes()).toEqual(
      expect.arrayContaining(["border", "border-primary", "bg-surface", "ring-2", "ring-primary/20"]),
    );

    await select.trigger("blur");
    await flushPromises();
    expect(groupCell.find('[data-inline-edit="groupName"]').exists()).toBe(false);
  });

  it("deduplicates camera brand, falls back for empty name, and skips unchanged inline edits", async () => {
    const { photosCoreApiClient } = await import("@/api");
    const patchPhoto = vi.mocked(photosCoreApiClient.photo.patchPhoto);
    patchPhoto.mockClear();

    const customPhotos = [
      {
        ...photos[0]!,
        metadata: { name: "photo-empty-name" },
        spec: { ...photos[0]!.spec, displayName: "" },
        exif: { make: "Canon", model: "Canon EOS RP" },
      },
    ];
    const wrapper = mount(PhotoTable, {
      props: { photos: customPhotos, isSelected: () => false, informationOnly: true },
      global: { plugins: [vueQuery(), formKit] },
    });

    expect(wrapper.text()).toContain("未命名");
    expect(wrapper.text()).toContain("Canon EOS RP");
    expect(wrapper.text()).not.toContain("Canon Canon EOS RP");

    const row = wrapper.get("tbody tr");
    const nameCell = row.get("td:nth-child(3)");
    await nameCell.get("div > div").trigger("click");
    await flushPromises();
    const input = nameCell.get("input");
    await input.trigger("blur");
    await new Promise((r) => setTimeout(r, 350));
    expect(patchPhoto).not.toHaveBeenCalled();
  });

  it("allows viewers to preview and view details without management controls", async () => {
    vi.mocked(utils.permission.has).mockReturnValue(false);
    try {
      const wrapper = mountTable();
      const row = wrapper.get("tbody tr");
      expect(row.find("input[type=checkbox]").exists()).toBe(false);
      await row
        .findAll("button")
        .find((button) => button.text() === "查看")!
        .trigger("click");
      expect(wrapper.emitted("openEdit")).toEqual([[photos[0]]]);
      expect(row.findAll("button").some((button) => button.text() === "预览")).toBe(true);
      expect(wrapper.findAll("img")).toHaveLength(0);
    } finally {
      vi.mocked(utils.permission.has).mockReturnValue(true);
    }
  });
});
