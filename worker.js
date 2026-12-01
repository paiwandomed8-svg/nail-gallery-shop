export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/products") {
      if (request.method !== "GET") {
        return new Response("Method not allowed", {
          status: 405
        });
      }

      if (!env.DB) {
        return Response.json({
          error: "Database not connected"
        }, { status: 503 });
      }

      const { results } = await env.DB
        .prepare("SELECT * FROM products ORDER BY id")
        .all();

      return Response.json(results);
    }

    return env.ASSETS.fetch(request);
  }
};
