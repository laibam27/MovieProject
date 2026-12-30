// optional TMDB helper; returns null when no API key is configured
window.MovieFinderTmdb = (function () {
  const posterCache = new Map();

  function getApiKey() {
    const cfg = window.MOVIE_FINDER_CONFIG;
    return cfg && typeof cfg.tmdbApiKey === "string" ? cfg.tmdbApiKey.trim() : "";
  }

  function hasKey() {
    return Boolean(getApiKey());
  }

  async function fetchPosterUrl(title, year) {
    const apiKey = getApiKey();
    if (!apiKey) return null;

    const cacheKey = `${title}-${year}`;
    if (posterCache.has(cacheKey)) return posterCache.get(cacheKey);

    try {
      const url =
        `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(apiKey)}` +
        `&query=${encodeURIComponent(title)}&year=${encodeURIComponent(year)}`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const first = data.results && data.results.find((item) => Boolean(item.poster_path));
      const posterUrl = first ? `https://image.tmdb.org/t/p/w342${first.poster_path}` : null;
      posterCache.set(cacheKey, posterUrl);
      return posterUrl;
    } catch {
      return null;
    }
  }

  return { hasKey, fetchPosterUrl };
})();
