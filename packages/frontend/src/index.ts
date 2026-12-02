import { Classic } from "@caido/primevue";
import type { Caido } from "@caido/sdk-frontend";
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

type SelectableService = {
  getSelectedRequest?: () => { id?: string } | undefined;
};

type RequestColorResponse = {
  request?: {
    metadata?: {
      color?: string;
    };
  };
};

type GraphQLClient = {
  request?: (vars: { id: string }) => Promise<RequestColorResponse | undefined>;
  updateRequestMetadata?: (vars: {
    id: string;
    input: { color: unknown };
  }) => Promise<unknown>;
};

type GraphQLResponse<T> = {
  data?: T;
  errors?: Array<{ message: string }>;
};

export let isRecordingShortcut = false;
export const setRecordingShortcut = (val: boolean) => {
  isRecordingShortcut = val;
};

export const getRules = (sdk: Caido): HighlightRule[] => {
  const data = sdk.storage.get() as PluginStorage | undefined;
  if (data !== undefined && Array.isArray(data.rules)) {
    return data.rules;
  }
  return DEFAULT_RULES;
};

const getSelectedRequestId = (sdk: Caido): string | undefined => {
  const historyService = sdk.httpHistory as unknown as
    SelectableService | undefined;
  const historyId = historyService?.getSelectedRequest?.()?.id;
  if (historyId !== undefined && historyId !== "") {
    return String(historyId);
  }

  const searchService = sdk.search as unknown as SelectableService | undefined;
  const searchId = searchService?.getSelectedRequest?.()?.id;
  if (searchId !== undefined && searchId !== "") {
    return String(searchId);
  }

  return undefined;
};

const graphqlRequest = async <T>(
  query: string,
  variables: Record<string, unknown>,
): Promise<T | undefined> => {
  const authRaw = localStorage.getItem("CAIDO_AUTHENTICATION");
  let token: string | undefined;
  if (authRaw !== null && authRaw !== "") {
    const parsed = JSON.parse(authRaw) as { accessToken?: string };
    token = parsed.accessToken;
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token !== undefined && token !== "") {
    headers["Authorization"] = `Bearer ${token}`;
  }

  // eslint-disable-next-line compat/compat
  const res = await fetch("/graphql", {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });

  const json = (await res.json()) as GraphQLResponse<T>;
  if (json.errors !== undefined && json.errors.length > 0) {
    throw new Error(json.errors[0]?.message ?? "GraphQL error");
  }
  return json.data;
};

const getCurrentHighlightColor = async (
  sdk: Caido,
  requestId: string,
): Promise<string | undefined> => {
  const gql = sdk.graphql as unknown as GraphQLClient | undefined;
  if (typeof gql?.request === "function") {
    const res = await gql.request({ id: requestId });
    return res?.request?.metadata?.color ?? undefined;
  }

  const data = await graphqlRequest<RequestColorResponse>(
    `
      query GetRequestColor($id: ID!) {
        request(id: $id) {
          metadata { color }
        }
      }
    `,
    { id: requestId },
  );
  return data?.request?.metadata?.color ?? undefined;
};

const applyHighlight = async (
  sdk: Caido,
  requestId: string,
  color: string | undefined,
): Promise<void> => {
  const gql = sdk.graphql as unknown as GraphQLClient | undefined;
  if (typeof gql?.updateRequestMetadata === "function") {
    await gql.updateRequestMetadata({
      id: requestId,
      input: { color: color ?? null },
    });
    return;
  }

  await graphqlRequest(
    `
      mutation UpdateRequestMetadata($id: ID!, $input: UpdateRequestMetadataInput!) {
        updateRequestMetadata(id: $id, input: $input) {
          metadata { id color }
        }
      }
    `,
    // GraphQL expects JSON null to clear the highlight
    { id: requestId, input: { color: color ?? null } },
  );
};

export const init = (sdk: Caido) => {
  window.addEventListener("keydown", async (e: KeyboardEvent) => {
    if (isRecordingShortcut) return;

    const target = e.target instanceof HTMLElement ? e.target : undefined;
    if (
      target !== undefined &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable)
    ) {
      return;
    }

    const rules = getRules(sdk);
    const matched = rules.find((rule) => matchesShortcut(e, rule.shortcut));
    if (matched === undefined) return;

    const requestId = getSelectedRequestId(sdk);
    if (requestId === undefined) return;

    e.preventDefault();
    e.stopPropagation();

    try {
      let nextColor = matched.color;

      if (matched.color !== undefined) {
        const currentColor = await getCurrentHighlightColor(sdk, requestId);
        if (
          currentColor !== undefined &&
          currentColor.toLowerCase() === matched.color.toLowerCase()
        ) {
          nextColor = undefined;
        }
      }

      await applyHighlight(sdk, requestId, nextColor);
      sdk.window.showToast(
        nextColor !== undefined
          ? `Highlighted: ${matched.name}`
          : "Cleared highlight",
        { variant: "success" },
      );
    } catch {
      sdk.window.showToast("Failed to update highlight color", {
        variant: "error",
      });
    }
  });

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
