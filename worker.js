const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function sendJSON(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=UTF-8"
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: CORS_HEADERS
      });
    }

    if (request.method !== "GET") {
      return sendJSON({
        error: "Only GET requests are allowed"
      }, 405);
    }

    // HOME TEST
    if (url.pathname === "/") {
      return sendJSON({
        status: "online",
        app: "NEPALI MUSIC AI",
        message: "Music API is running successfully"
      });
    }

    // SECRET TEST - never reveals the API key
    if (url.pathname === "/debug") {
      return sendJSON({
        worker: "online",
        secret_configured: Boolean(env.YOUTUBE_API_KEY),
        secret_name: "YOUTUBE_API_KEY"
      });
    }

    // YOUTUBE SEARCH
    if (url.pathname === "/search") {
      const apiKey = env.YOUTUBE_API_KEY;

      if (!apiKey) {
        return sendJSON({
          error: "YouTube API key is not configured",
          solution: "Check YOUTUBE_API_KEY in Worker Settings > Variables and Secrets, then deploy."
        }, 500);
      }

      const query = url.searchParams.get("q");

      if (!query || !query.trim()) {
        return sendJSON({
          error: "Please enter a search query",
          example: "/search?q=nepali songs"
        }, 400);
      }

      try {
        const youtubeURL = new URL(
          "https://www.googleapis.com/youtube/v3/search"
        );

        youtubeURL.search = new URLSearchParams({
          part: "snippet",
          q: query.trim(),
          type: "video",
          maxResults: "20",
          videoEmbeddable: "true",
          key: apiKey
        });

        const response = await fetch(youtubeURL.toString());

        const result = await response.json();

        if (!response.ok) {
          return sendJSON({
            error: "YouTube API request failed",
            status: response.status,
            details: result.error?.message || "Unknown YouTube API error"
          }, response.status);
        }

        const items = (result.items || [])
          .filter(item => item.id?.videoId)
          .map(item => ({
            videoId: item.id.videoId,
            title: item.snippet.title,
            channelTitle: item.snippet.channelTitle,
            description: item.snippet.description,
            thumbnail:
              item.snippet.thumbnails?.high?.url ||
              item.snippet.thumbnails?.medium?.url ||
              item.snippet.thumbnails?.default?.url
          }));

        return sendJSON({
          success: true,
          total: items.length,
          items
        });

      } catch (error) {
        return sendJSON({
          error: "Could not connect to YouTube",
          details: error.message || String(error)
        }, 502);
      }
    }

    return sendJSON({
      error: "Route not found",
      available_routes: [
        "/",
        "/debug",
        "/search?q=nepali"
      ]
    }, 404);
  }
};
