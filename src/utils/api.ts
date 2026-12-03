export async function parseJsonApiResponse<T>(
  response: Response,
  fallbackError: string
): Promise<T> {
  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  const rawText = await response.text();
  const trimmed = rawText.trim();

  const looksLikeHtml =
    contentType.includes("text/html") ||
    trimmed.toLowerCase().startsWith("<!doctype") ||
    trimmed.toLowerCase().startsWith("<html");

  if (looksLikeHtml) {
    throw new Error(
      "The planner service is temporarily unavailable or restarting. Your current plan and checkmarks are preserved—please try again."
    );
  }

  let parsed: unknown;
  try {
    parsed = trimmed ? JSON.parse(trimmed) : {};
  } catch {
    throw new Error(
      `Received an unexpected response from the planner service (HTTP ${response.status}). Please try again.`
    );
  }

  if (!response.ok) {
    const errMessage =
      parsed &&
      typeof parsed === "object" &&
      "error" in parsed &&
      typeof (parsed as { error?: unknown }).error === "string"
        ? (parsed as { error: string }).error
        : fallbackError;
    throw new Error(errMessage);
  }

  return parsed as T;
}
