# Movie Finder

Put in a few movies you like and this gives you a similar one to watch next.

Built with plain HTML, CSS, and JavaScript. Uses a local list of 134 movies in `movies.js` so you don't need an API key to run it.

## What it does
- search with autocomplete and arrow keys
- add a few favorites and get similar picks with a quick explanation
- filter by genre, length, or era (or click a genre tag on any pick)
- surprise me button for a random unwatched movie
- save movies for later, mark them watched, or skip ones you've seen

## How to run it
Just open `index.html` in your browser. If you'd rather run a local server:

```bash
python3 -m http.server 8000
```

## Stuff I want to add later
- light / dark theme switch
- keyboard shortcut (`/`) to jump to search
- hooking up TMDB so there are way more movies and actual posters
