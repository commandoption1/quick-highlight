import { Classic } from "@caido/primevue";
import PrimeVue from "primevue/config";
import { createApp } from "vue";

import App from "./views/App.vue";
import { SDKPlugin } from "./plugins/sdk";
import type { Caido } from "@caido/sdk-frontend";
import {
  DEFAULT_RULES,
  matchesShortcut,
  type HighlightRule,
  type PluginStorage,
} from "./types";

const PAGE_PATH = "/quick-highlight";

export let isRecordingShortcut = false;
export const setRecordingShortcut = (val: boolean) => {
  isRecordingShortcut = val;
};

export const getRules = (sdk: Caido): HighlightRule[] => {
  const data = sdk.storage.get() as PluginStorage | null;
  if (data?.rules && Array.isArray(data.rules)) {
    return data.rules;
  }
  return DEFAULT_RULES;
};

const getSelectedRequestId = (sdk: Caido): string | null => {
  const historyReq = (sdk.httpHistory as any)?.getSelectedRequest?.();
  if (historyReq?.id) return String(historyReq.id);

  const searchReq = (sdk.search as any)?.getSelectedRequest?.();
  if (searchReq?.id) return String(searchReq.id);

  return null;
};

const graphqlRequest = async (query: string, variables: Record<string, unknown>) => {
  const authRaw = localStorage.getItem("CAIDO_AUTHENTICATION");
  const token = authRaw ? JSON.parse(authRaw).accessToken : null;

  const res = await fetch("/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(json.errors[0].message);
  }
  return json.data;
};

const getCurrentHighlightColor = async (
  sdk: Caido,
  requestId: string
): Promise<string | null> => {
  if (typeof (sdk.graphql as any)?.request === "function") {
    const res = await (sdk.graphql as any).request({ id: requestId });
    return res?.request?.metadata?.color ?? null;
  }

  const data = await graphqlRequest(
    `
      query GetRequestColor($id: ID!) {
        request(id: $id) {
          metadata { color }
        }
      }
    `,
    { id: requestId }
  );
  return data?.request?.metadata?.color ?? null;
};

const applyHighlight = async (
  sdk: Caido,
  requestId: string,
  color: string | null
) => {
  if (typeof (sdk.graphql as any)?.updateRequestMetadata === "function") {
    return (sdk.graphql as any).updateRequestMetadata({
      id: requestId,
      input: { color },
    });
  }

  return graphqlRequest(
    `
      mutation UpdateRequestMetadata($id: ID!, $input: UpdateRequestMetadataInput!) {
        updateRequestMetadata(id: $id, input: $input) {
          metadata { id color }
        }
      }
    `,
    { id: requestId, input: { color } }
  );
};

export const init = (sdk: Caido) => {
  window.addEventListener("keydown", async (e: KeyboardEvent) => {
    if (isRecordingShortcut) return;

    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable)
    ) {
      return;
    }

    const rules = getRules(sdk);
    const matched = rules.find((rule) => matchesShortcut(e, rule.shortcut));
    if (!matched) return;

    const requestId = getSelectedRequestId(sdk);
    if (!requestId) return;

    e.preventDefault();
    e.stopPropagation();

    try {
      let nextColor = matched.color;

      // Toggle off if the request already has this rule's color
      if (matched.color !== null) {
        const currentColor = await getCurrentHighlightColor(sdk, requestId);
        if (
          currentColor &&
          currentColor.toLowerCase() === matched.color.toLowerCase()
        ) {
          nextColor = null;
        }
      }

      await applyHighlight(sdk, requestId, nextColor);
      sdk.window.showToast(
        nextColor ? `Highlighted: ${matched.name}` : "Cleared highlight",
        { variant: "success" }
      );
    } catch (err) {
      console.error("[Quick Highlight] GraphQL error:", err);
      sdk.window.showToast("Highlight failed — check DevTools console", {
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
