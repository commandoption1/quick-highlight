import { Classic } from "@caido/primevue";
import type { Caido, RequestFull } from "@caido/sdk-frontend";
import PrimeVue from "primevue/config";
import { createApp } from "vue";

import { SDKPlugin } from "./plugins/sdk";
import {
  DEFAULT_RULES,
  type HighlightRule,
  matchesShortcut,
  type PluginStorage,
} from "./types";
import App from "./views/App.vue";

const PAGE_PATH = "/quick-highlight";

export let isRecordingShortcut = false;
export const setRecordingShortcut = (val: boolean) => {
  isRecordingShortcut = val;
};

export const getRules = (sdk: Caido): HighlightRule[] => {
  const data = (sdk.storage.get() ?? undefined) as PluginStorage | undefined;
  if (data !== undefined && Array.isArray(data.rules)) {
    return data.rules;
  }
  return DEFAULT_RULES;
};

const getRowCells = (row: HTMLElement): Element[] => {
  if (
    row.children.length === 1 &&
    row.firstElementChild !== null &&
    row.firstElementChild.children.length > 1
  ) {
    return Array.from(row.firstElementChild.children);
  }
  return Array.from(row.children);
};

const getSearchSelectedIds = (selected: RequestFull): string[] => {
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>('[data-is-selected="true"]'),
  ).filter((el) => el.getClientRects().length > 0);

  if (candidates.length <= 1) {
    return [selected.id];
  }

  const matchingIdRows = candidates.filter((row) =>
    getRowCells(row).some((cell) => cell.textContent?.trim() === selected.id),
  );
  const mainRow =
    matchingIdRows.find((row) =>
      (row.textContent ?? "").includes(selected.host),
    ) ?? matchingIdRows[0];

  if (mainRow === undefined) {
    return [selected.id];
  }

  let tableContainer = mainRow.parentElement ?? undefined;
  let tableSelectedRows: HTMLElement[] = [];

  for (let depth = 0; depth < 4 && tableContainer !== undefined; depth++) {
    const currentContainer = tableContainer;
    const matching = candidates.filter(
      (row) =>
        currentContainer.contains(row) && row.tagName === mainRow.tagName,
    );
    if (matching.length > 1) {
      tableSelectedRows = matching;
      break;
    }
    tableContainer = tableContainer.parentElement ?? undefined;
  }

  if (tableSelectedRows.length <= 1) {
    return [selected.id];
  }

  const mainCells = getRowCells(mainRow);
  const rowCellsList = tableSelectedRows.map((row) => getRowCells(row));
  if (rowCellsList.some((cells) => cells.length !== mainCells.length)) {
    return [selected.id];
  }

  for (let colIdx = 0; colIdx < mainCells.length; colIdx++) {
    if (mainCells[colIdx]?.textContent?.trim() !== selected.id) {
      continue;
    }
    const ids = rowCellsList.map(
      (cells) => cells[colIdx]?.textContent?.trim() ?? "",
    );
    if (
      ids.every((id) => /^[1-9]\d*$/.test(id)) &&
      new Set(ids).size === tableSelectedRows.length
    ) {
      return ids;
    }
  }

  return [selected.id];
};

const getSelectedRequestIds = (sdk: Caido): string[] => {
  const page = sdk.window.getContext().page;
  if (page === undefined) {
    return [];
  }

  if (page.kind === "HTTPHistory") {
    if (page.selection.kind === "Selected") {
      return Array.from(
        new Set([page.selection.main, ...page.selection.secondary]),
      );
    }
    const selected = sdk.httpHistory.getSelectedRequest();
    return selected !== undefined ? [selected.id] : [];
  }

  if (page.kind === "Search") {
    const selected = sdk.search.getSelectedRequest();
    if (selected === undefined) {
      return [];
    }
    return getSearchSelectedIds(selected);
  }

  if (page.kind === "Sitemap") {
    if (page.requestSelection.kind === "Selected") {
      return Array.from(
        new Set([
          page.requestSelection.main,
          ...page.requestSelection.secondary,
        ]),
      );
    }
  }

  return [];
};

const isEditableTarget = (
  sdk: Caido,
  target: EventTarget | undefined,
): boolean => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") {
    return true;
  }
  if (target.isContentEditable) {
    const activeEditor = sdk.window.getActiveEditor();
    if (activeEditor !== undefined && activeEditor.isReadOnly()) {
      return false;
    }
    return true;
  }
  return false;
};

const getCurrentHighlightColor = async (
  sdk: Caido,
  requestId: string,
): Promise<string | undefined> => {
  const res = await sdk.graphql.request({ id: requestId });
  const color = res.request?.metadata.color;
  return color !== undefined && color !== null ? color : undefined;
};

const areAllHighlightedWithColor = async (
  sdk: Caido,
  requestIds: string[],
  color: string,
): Promise<boolean> => {
  if (requestIds.length === 0) {
    return false;
  }
  const targetColor = color.toLowerCase();
  for (const id of requestIds) {
    const currentColor = await getCurrentHighlightColor(sdk, id);
    if (
      currentColor === undefined ||
      currentColor.toLowerCase() !== targetColor
    ) {
      return false;
    }
  }
  return true;
};

const applyHighlight = async (
  sdk: Caido,
  requestIds: string[],
  color: string | undefined,
): Promise<void> => {
  for (const id of requestIds) {
    await sdk.graphql.updateRequestMetadata({
      id,
      input: { color: color ?? null },
    });
  }
};

export const init = (sdk: Caido) => {
  window.addEventListener(
    "keydown",
    async (e: KeyboardEvent) => {
      if (isRecordingShortcut) return;
      if (isEditableTarget(sdk, e.target ?? undefined)) return;

      const rules = getRules(sdk);
      const matched = rules.find((rule) => matchesShortcut(e, rule.shortcut));
      if (matched === undefined) return;

      const requestIds = getSelectedRequestIds(sdk);
      if (requestIds.length === 0) return;

      e.preventDefault();
      e.stopPropagation();

      try {
        let nextColor = matched.color;

        if (
          matched.color !== undefined &&
          (await areAllHighlightedWithColor(sdk, requestIds, matched.color))
        ) {
          nextColor = undefined;
        }

        await applyHighlight(sdk, requestIds, nextColor);

        const countLabel =
          requestIds.length > 1 ? ` (${requestIds.length} requests)` : "";
        sdk.window.showToast(
          nextColor !== undefined
            ? `Highlighted: ${matched.name}${countLabel}`
            : `Cleared highlight${countLabel}`,
          { variant: "success" },
        );
      } catch {
        sdk.window.showToast("Failed to update highlight color", {
          variant: "error",
        });
      }
    },
    true,
  );

  const root = document.createElement("div");
  root.id = "plugin--quick-highlight";
  root.className = "h-full overflow-y-auto";

  const app = createApp(App);
  app.use(PrimeVue, { unstyled: true, pt: Classic });
  app.use(SDKPlugin, sdk);
  app.mount(root);

  sdk.navigation.addPage(PAGE_PATH, { body: root });
  sdk.sidebar.registerItem("Quick Highlight", PAGE_PATH, {
    icon: "fas fa-highlighter",
  });
};
