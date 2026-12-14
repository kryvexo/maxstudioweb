// GET /api/search?q=...  (needs YOUTUBE_API_KEY in Vercel environment variables)
const decode = (s = '') =>
  s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export default async function handler(req, res) {
  const q = String(req.query.q || '').trim().slice(0, 100);
  const key = process.env.YOUTUBE_API_KEY;
  if (!q) return res.status(400).json({ error: 'Type something to search.' });
  if (!key) return res.status(500).json({ error: 'Add YOUTUBE_API_KEY in Vercel settings, then redeploy.' });

  const params = new URLSearchParams({
    part: 'snippet', type: 'video', videoCategoryId: '10', videoEmbeddable: 'true',
    maxResults: '20', q, key,
  });
  try {
    const r = await fetch('https://www.googleapis.com/youtube/v3/search?' + params);
    const data = await r.json();
    if (!r.ok) {
      const quota = data.error?.errors?.[0]?.reason === 'quotaExceeded';
      return res.status(r.status).json({ error: quota ? "Today's search limit is used up. Try tomorrow." : 'YouTube search failed. Check the API key.' });
    }
    // Cache repeat searches so the daily quota lasts longer.
    res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=604800');
    res.status(200).json({
      items: data.items.map((i) => ({
        id: i.id.videoId,
        title: decode(i.snippet.title),
        artist: decode(i.snippet.channelTitle).replace(/ - Topic$/, ''),
        art: i.snippet.thumbnails.medium.url,
      })),
    });
  } catch {
    res.status(502).json({ error: "Couldn't reach YouTube. Try again." });
  }
}
