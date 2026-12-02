const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5050"
).replace(/\/+$/, "");
const ANTHROPIC_KEY_STORAGE = "cs_auditor_anthropic_key";

export async function checkBackendHealth() {
  const res = await fetch(`${API_URL}/health`);
  if (!res.ok) {
    throw new Error(`Health check failed (${res.status})`);
  }
  return res.json();
}

export function getStoredAnthropicKey() {
  return sessionStorage.getItem(ANTHROPIC_KEY_STORAGE) || "";
}

export function setStoredAnthropicKey(key) {
  if (key && key.trim()) {
    sessionStorage.setItem(ANTHROPIC_KEY_STORAGE, key.trim());
  } else {
    sessionStorage.removeItem(ANTHROPIC_KEY_STORAGE);
  }
}

export async function fetchProjects() {
  const res = await fetch(`${API_URL}/api/projects`);
  if (!res.ok) {
    throw new Error(`Failed to load project history (${res.status})`);
  }
  const data = await res.json();
  return data.projects || [];
}

export async function fetchProjectById(projectId) {
  const res = await fetch(`${API_URL}/api/projects/${projectId}`);
  if (!res.ok) {
    throw new Error(`Failed to load project audit (${res.status})`);
  }
  return res.json();
}

export async function deleteProject(projectId) {
  const res = await fetch(`${API_URL}/api/projects/${projectId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(`Failed to delete project audit (${res.status})`);
  }
  return res.json();
}

/**
 * Uploads PDF to POST /api/projects/analyze and parses SSE events in real time
 * via response.body.getReader(), ignoring `: heartbeat` comments cleanly.
 */
export async function analyzeProjectStream({
  file,
  mode,
  forceRefresh,
  anthropicKey,
  onEvent,
}) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("mode", mode);
  formData.append("forceRefresh", String(Boolean(forceRefresh)));

  const headers = {};
  if (anthropicKey && anthropicKey.trim()) {
    headers["x-anthropic-key"] = anthropicKey.trim();
  }

  const response = await fetch(`${API_URL}/api/projects/analyze`, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(errText || `Upload failed with status ${response.status}`);
  }

  if (!response.body) {
    throw new Error("Streaming response body is unavailable.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let receivedComplete = false;

  const processBlock = (rawBlock) => {
    if (!rawBlock || rawBlock.startsWith(":")) {
      return;
    }

    let eventType = "message";
    const dataLines = [];

    for (const line of rawBlock.split("\n")) {
      if (line.startsWith(":")) continue;
      if (line.startsWith("event:")) {
        eventType = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;

    let parsedData;
    try {
      parsedData = JSON.parse(dataLines.join("\n"));
    } catch {
      // Ignore malformed partial JSON frames
      return;
    }

    const effectiveType = parsedData?.type || eventType;
    if (effectiveType === "complete") {
      receivedComplete = true;
    }
    if (effectiveType === "error") {
      throw new Error(parsedData?.message || "Audit pipeline failed.");
    }

    onEvent?.(effectiveType, parsedData);
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    buffer = buffer.replace(/\r\n/g, "\n");

    let boundaryIndex;
    while ((boundaryIndex = buffer.indexOf("\n\n")) !== -1) {
      const rawBlock = buffer.slice(0, boundaryIndex).trim();
      buffer = buffer.slice(boundaryIndex + 2);
      processBlock(rawBlock);
    }
  }

  if (buffer.trim()) {
    processBlock(buffer.trim());
  }

  if (!receivedComplete) {
    throw new Error("SSE stream closed before audit completed.");
  }
}
