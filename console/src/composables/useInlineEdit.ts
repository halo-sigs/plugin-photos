import { photosCoreApiClient } from "@/api";
import type { JsonPatchInner, Photo } from "@/api/generated";
import { Toast } from "@halo-dev/components";
import { nextTick, onScopeDispose, ref, shallowRef } from "vue";

export type InlineEditField = "displayName" | "groupName" | "tags";

export interface InlineEditCell {
  photoName: string;
  field: InlineEditField;
}

export interface UseInlineEditOptions {
  onSaved?: () => void;
  /** Debounce window in ms before persisting the edit. */
  debounceMs?: number;
}

export interface CommitOptions {
  /** Skip debounce and save right away (e.g. select change or explicit Save button). */
  immediate?: boolean;
}

/**
 * Inline cell editing state and actions. Tracks the active cell, the in-flight
 * value/tags buffer, and persists changes through the standard photo update
 * endpoint with dirty-checking and optional debounce so chained `enter`/`blur`
 * events do not race.
 */
export function useInlineEdit(options: UseInlineEditOptions = {}) {
  const { onSaved, debounceMs = 300 } = options;

  const editingCell = shallowRef<InlineEditCell | null>(null);
  const editingValue = shallowRef("");
  const editingTags = ref<string[]>([]);
  const isSaving = shallowRef(false);

  let originalValue = "";
  let originalTags: string[] = [];
  let saveTimeout: ReturnType<typeof setTimeout> | null = null;

  const clearPendingSave = () => {
    if (saveTimeout) {
      clearTimeout(saveTimeout);
      saveTimeout = null;
    }
  };

  onScopeDispose(clearPendingSave);

  const start = (photo: Photo, field: InlineEditField) => {
    clearPendingSave();
    editingCell.value = { photoName: photo.metadata.name, field };
    if (field === "tags") {
      const tags = [...(photo.spec.tags || [])];
      originalTags = [...tags];
      editingTags.value = tags;
    } else {
      const val = (photo.spec[field] as string) || "";
      originalValue = val;
      editingValue.value = val;
    }
    nextTick(() => {
      const input = document.querySelector(`[data-edit-field="${field}-${photo.metadata.name}"]`);
      if (input) {
        (input as HTMLElement).focus();
      }
    });
  };

  const executeCommit = async (photo: Photo, field: InlineEditField) => {
    if (editingCell.value?.photoName !== photo.metadata.name || editingCell.value.field !== field) {
      return;
    }

    if (field === "displayName") {
      const trimmed = editingValue.value.trim();
      if (!trimmed) {
        Toast.warning("图片名称不能为空");
        editingCell.value = null;
        return;
      }
      if (trimmed === originalValue.trim()) {
        editingCell.value = null;
        return;
      }
      editingValue.value = trimmed;
    } else if (field === "groupName") {
      if (editingValue.value === originalValue) {
        editingCell.value = null;
        return;
      }
    } else if (field === "tags") {
      const unchanged =
        editingTags.value.length === originalTags.length &&
        editingTags.value.every((tag, idx) => tag === originalTags[idx]);
      if (unchanged) {
        editingCell.value = null;
        return;
      }
    }

    const path = field === "tags" ? "/spec/tags" : `/spec/${field}`;
    const value = field === "tags" ? [...editingTags.value] : editingValue.value;
    const patch: Array<JsonPatchInner> = [{ op: "add", path, value }];

    isSaving.value = true;
    try {
      await photosCoreApiClient.photo.patchPhoto({
        name: photo.metadata.name,
        jsonPatchInner: patch,
      });
      onSaved?.();
    } catch (e) {
      console.error(e);
      Toast.error("保存失败");
    } finally {
      isSaving.value = false;
      editingCell.value = null;
    }
  };

  const commit = (photo: Photo, field: InlineEditField, commitOptions: CommitOptions = {}) => {
    if (editingCell.value?.photoName !== photo.metadata.name || editingCell.value.field !== field) {
      return;
    }
    clearPendingSave();
    if (commitOptions.immediate) {
      void executeCommit(photo, field);
      return;
    }
    saveTimeout = setTimeout(() => {
      saveTimeout = null;
      void executeCommit(photo, field);
    }, debounceMs);
  };

  const cancel = () => {
    if (isSaving.value) {
      return;
    }
    clearPendingSave();
    editingCell.value = null;
  };

  return {
    editingCell,
    editingValue,
    editingTags,
    isSaving,
    start,
    commit,
    cancel,
  };
}
