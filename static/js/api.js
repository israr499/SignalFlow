async function request(path, method = "GET", body) {
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(method === "DELETE" && path === "runs"
        ? { "X-Confirm": "clear" }
        : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error("API request failed: " + res.status);
  return res.status === 204 ? null : res.json();
}
export const api = {
  simulate: (c, mode) => request("simulate", "POST", { c, mode }),
  history: () => request("runs"),
  save: (c, mode) => request("runs", "POST", { c, mode }),
  load: (id) => request("runs/" + id),
  remove: (id) => request(id == null ? "runs" : "runs/" + id, "DELETE"),
};
