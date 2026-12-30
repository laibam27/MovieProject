# Movie Finder

gives movie recs
Built with plain HTML, CSS, and JavaScript. Uses a local list of 134 movies in `movies.js` so you don't need an API key to run it.

## What it does
- search with autocomplete and arrow keys (press `/` to jump to search)
- add a few favorites and get similar picks with a quick explanation
- filter by genre, length, or era (or click a genre tag on any pick)
- surprise me button for a random unwatched movie
- save movies for later, mark them watched, or skip ones you've seen
- warm light and dark theme saved in `localStorage`
- stub poster frame that upgrades to real TMDB posters if you add a key

## How to run it
Just open `index.html` in your browser. If you'd rather run a local server:

```bash
python3 -m http.server 8000
```

## Optional TMDB posters
1. Copy `config.example.js` to `config.js` (it's gitignored so your key stays local).
2. Paste your TMDB API key into `tmdbApiKey`.
3. Load `<script src="config.js"></script>` above `tmdb.js` in `index.html`.
