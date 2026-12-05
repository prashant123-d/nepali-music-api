const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

function sendJSON(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    if (request.method !== "GET") {
      return sendJSON({ error: "Method not allowed" }, 405);
    }

    if (url.pathname !== "/search") {
      return sendJSON({
        message: "NEPALI MUSIC AI API is running"
      });
    }

    if (!env.YOUTUBE_API_KEY) {
      return sendJSON({
        error: "YouTube API key is not configured"
      }, 500);
    }

    const query = (url.searchParams.get("q") || "").trim();

    if (!query) {
      return sendJSON({
        error: "Search query is required"
      }, 400);
    }

    const maxResults = Math.min(
      Math.max(Number(url.searchParams.get("maxResults")) || 20, 1),
      50
    );

    const apiURL = new URL(
      "https://www.googleapis.com/youtube/v3/search"
    );

    apiURL.search = new URLSearchParams({
      part: "snippet",
      type: "video",
      videoEmbeddable: "true",
      q: query,
      maxResults: String(maxResults),
      key: env.YOUTUBE_API_KEY
    }).toString();

    try {
      const response = await fetch(apiURL.toString());
      const data = await response.json();

      if (!response.ok) {
        return sendJSON({
          error: data?.error?.message || "YouTube API request failed",
          status: response.status
        }, response.status);
      }

      const items = (data.items || []).map(item => ({
        videoId: item.id?.videoId,
        title: item.snippet?.title || "",
        channelTitle: item.snippet?.channelTitle || "",
        description: item.snippet?.description || "",
        thumbnail:
          item.snippet?.thumbnails?.high?.url ||
          item.snippet?.thumbnails?.medium?.url ||
          item.snippet?.thumbnails?.default?.url ||
          ""
      }));

      return sendJSON({ items });

    } catch (error) {
      return sendJSON({
        error: "Could not reach YouTube API",
        details: error.message || String(error)
      }, 502);
    }
  }
};
