export async function fetchAPI(key) {
  const response = await fetch(key);
  if (!response.ok) {
    throw new Error(`Failed to load ${key}`);
  }
  return response.json();
}

// A dropped connection comes back as a failed response, so that callers have a
// single failure to handle.
export async function sendJSON(url, method, body) {
  try {
    return await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    return Response.json({ message: "Sem conexão" }, { status: 503 });
  }
}
