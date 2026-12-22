export function route(limit, run) {
  const clients = new Map();
  return async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "POST") return res.status(405).end();
    if (req.headers["content-type"]?.split(";")[0] !== "application/json")
      return res.status(415).end();
    const ip =
      req.headers["x-vercel-forwarded-for"] ||
      req.socket?.remoteAddress ||
      "local";
    const now = Date.now();
    for (const [key, item] of clients)
      if (item.until <= now) clients.delete(key);
    if (!clients.has(ip)) {
      if (clients.size >= 5000) return res.status(429).end();
      clients.set(ip, { until: now + 60000, count: 0 });
    }
    if (++clients.get(ip).count > limit) return res.status(429).end();
    try {
      const data = await run(req.body ?? {});
      if (!data) return res.status(400).end();
      if (Buffer.byteLength(JSON.stringify(data)) > 4000000)
        return res.status(413).end();
      return res.status(200).json(data);
    } catch {
      return res.status(503).end();
    }
  };
}
