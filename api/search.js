// Vercel serverless endpoint. The YouTube API key stays on the server.
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const q = String(req.query.q || "").trim().slice(0, 100);
  if (!q) return res.status(400).json({ error: "Enter a song, artist, or keyword." });
  if (!process.env.YOUTUBE_API_KEY) return res.status(503).json({ error: "Music search is not configured yet. Add YOUTUBE_API_KEY in Vercel environment variables." });
  try {
    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.search = new URLSearchParams({
      part: "snippet", type: "video", videoCategoryId: "10", videoEmbeddable: "true",
      maxResults: "15", q, key: process.env.YOUTUBE_API_KEY
    }).toString();
    const response = await fetch(url);
    const data = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: data.error?.message || "YouTube search failed." });
    const decode = text => String(text || "").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    const items = (data.items || []).map(item => ({
      id: item.id.videoId,
      title: decode(item.snippet.title),
      artist: decode(item.snippet.channelTitle),
      thumbnail: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.medium?.url || "",
      publishedAt: item.snippet.publishedAt
    }));
    res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=600");
    return res.status(200).json({ items });
  } catch {
    return res.status(500).json({ error: "Search is temporarily unavailable." });
  }
}