const STORAGE_KEY = "movie_finder_v1";
const THEME_KEY = "movie_finder_theme_v1";

const state = {
  likedIds: [],
  seenIds: [],
  watchlistIds: [],
  rankedResults: [],
  currentIndex: 0,
  activeSuggestionIndex: -1,
  currentSuggestions: [],
  filters: {
    genre: "",
    maxRuntime: "",
    era: ""
  }
};

const themeToggleBtn = document.getElementById("theme-toggle-btn");
const catalogCountEl = document.getElementById("catalog-count");
const movieForm = document.getElementById("movie-form");
const movieInput = document.getElementById("movie-input");
const suggestionsList = document.getElementById("suggestions-list");
const inputFeedback = document.getElementById("input-feedback");
const likedList = document.getElementById("liked-list");
const presetsEl = document.getElementById("presets");
const recommendBtn = document.getElementById("recommend-btn");
const surpriseBtn = document.getElementById("surprise-btn");
const clearBtn = document.getElementById("clear-btn");
const filterToggleBtn = document.getElementById("filter-toggle-btn");
const filtersPanel = document.getElementById("filters-panel");
const genreFilter = document.getElementById("genre-filter");
const runtimeFilter = document.getElementById("runtime-filter");
const eraFilter = document.getElementById("era-filter");
const resetFiltersBtn = document.getElementById("reset-filters-btn");
const saveBtn = document.getElementById("save-btn");
const watchlistSection = document.getElementById("watchlist-section");
const watchlistCount = document.getElementById("watchlist-count");
const watchlistList = document.getElementById("watchlist-list");
const clearWatchlistBtn = document.getElementById("clear-watchlist-btn");

const resultSection = document.getElementById("result-section");
const matchBadge = document.getElementById("match-badge");
const recPoster = document.getElementById("rec-poster");
const recTitle = document.getElementById("rec-title");
const recMeta = document.getElementById("rec-meta");
const recRating = document.getElementById("rec-rating");
const recGenres = document.getElementById("rec-genres");
const recSynopsis = document.getElementById("rec-synopsis");
const recReason = document.getElementById("rec-reason");
const detailsToggleBtn = document.getElementById("details-toggle-btn");
const matchDetails = document.getElementById("match-details");
const recCredits = document.getElementById("rec-credits");
const nextPickBtn = document.getElementById("next-pick-btn");
const seenBtn = document.getElementById("seen-btn");
const seenNotice = document.getElementById("seen-notice");
const seenCountText = document.getElementById("seen-count-text");
const resetSeenBtn = document.getElementById("reset-seen-btn");
const runnersUpWrap = document.getElementById("runners-up-wrap");
const runnersUpList = document.getElementById("runners-up-list");

// strip accents/punctuation so searches like "se7en" or "spider man" match
function normalize(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getMovieById(id) {
  return MOVIES.find((movie) => movie.id === id);
}

function formatTheme(theme) {
  return theme.replace(/-/g, " ");
}

function formatRuntime(minutes) {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

function formatList(items) {
  if (items.length <= 1) return items[0] || "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function intersection(listA, listB) {
  const setB = new Set(listB.map((item) => item.toLowerCase()));
  return listA.filter((item) => setB.has(item.toLowerCase()));
}

// blend jaccard with coverage so 1-genre movies don't unfairly beat multi-genre matches
function overlapRatio(listA, listB) {
  const shared = intersection(listA, listB).length;
  if (shared === 0) return 0;
  const union = new Set([
    ...listA.map((item) => item.toLowerCase()),
    ...listB.map((item) => item.toLowerCase())
  ]).size;
  const jaccard = shared / union;
  const coverage = shared / Math.min(listA.length, listB.length);
  return jaccard * 0.6 + coverage * 0.4;
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        likedIds: state.likedIds,
        seenIds: state.seenIds,
        watchlistIds: state.watchlistIds
      })
    );
  } catch {
    // skip if storage is blocked
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.likedIds)) {
      state.likedIds = parsed.likedIds.filter((id) => Boolean(getMovieById(id)));
    }
    if (Array.isArray(parsed.seenIds)) {
      state.seenIds = parsed.seenIds.filter((id) => Boolean(getMovieById(id)));
    }
    if (Array.isArray(parsed.watchlistIds)) {
      state.watchlistIds = parsed.watchlistIds.filter((id) => Boolean(getMovieById(id)));
    }
  } catch {
    // ignore bad saved data and start empty
  }
}

function setFeedback(message, type = "") {
  inputFeedback.textContent = message;
  inputFeedback.className = "feedback" + (type ? ` is-${type}` : "");
}

function searchMovies(query) {
  const cleaned = normalize(query);
  if (!cleaned) return [];

  const tokens = cleaned.split(" ");

  return MOVIES
    .filter((movie) => !state.likedIds.includes(movie.id))
    .map((movie) => {
      const titleNorm = normalize(movie.title);
      const directorNorm = normalize(movie.director);
      let rank = 0;

      if (titleNorm === cleaned) rank = 100;
      else if (titleNorm.startsWith(cleaned)) rank = 80;
      else if (titleNorm.includes(cleaned)) rank = 60;
      else if (tokens.every((token) => titleNorm.includes(token))) rank = 45;
      else if (directorNorm.includes(cleaned)) rank = 25;

      return { movie, rank };
    })
    .filter((entry) => entry.rank > 0)
    .sort((a, b) => b.rank - a.rank || b.movie.rating - a.movie.rating)
    .slice(0, 7)
    .map((entry) => entry.movie);
}

function renderSuggestions(movies) {
  state.currentSuggestions = movies;
  state.activeSuggestionIndex = -1;
  suggestionsList.innerHTML = "";

  if (movies.length === 0) {
    suggestionsList.hidden = true;
    movieInput.setAttribute("aria-expanded", "false");
    return;
  }

  movies.forEach((movie, index) => {
    const li = document.createElement("li");
    li.className = "suggestion-item";
    li.role = "option";
    li.id = `suggestion-${index}`;
    li.innerHTML = `
      <span class="suggestion-title">${movie.title}</span>
      <span class="suggestion-meta">${movie.year} · ${movie.genres[0]}</span>
    `;
    li.addEventListener("mousedown", (event) => {
      // mousedown fires before blur so clicking actually picks the movie
      event.preventDefault();
      addMovie(movie.id);
    });
    suggestionsList.appendChild(li);
  });

  suggestionsList.hidden = false;
  movieInput.setAttribute("aria-expanded", "true");
}

function updateActiveSuggestion() {
  const items = suggestionsList.querySelectorAll(".suggestion-item");
  items.forEach((item, index) => {
    item.classList.toggle("is-active", index === state.activeSuggestionIndex);
  });
  if (state.activeSuggestionIndex >= 0 && items[state.activeSuggestionIndex]) {
    items[state.activeSuggestionIndex].scrollIntoView({ block: "nearest" });
  }
}

function hideSuggestions() {
  suggestionsList.hidden = true;
  movieInput.setAttribute("aria-expanded", "false");
  state.currentSuggestions = [];
  state.activeSuggestionIndex = -1;
}

function addMovie(id) {
  const movie = getMovieById(id);
  if (!movie) return;

  if (state.likedIds.includes(id)) {
    setFeedback(`"${movie.title}" is already in your list.`);
    return;
  }

  state.likedIds.push(id);
  state.seenIds = state.seenIds.filter((seenId) => seenId !== id);
  movieInput.value = "";
  hideSuggestions();
  setFeedback(`Added "${movie.title}".`, "success");
  saveState();
  renderLikedMovies();
}

function removeMovie(id) {
  state.likedIds = state.likedIds.filter((likedId) => likedId !== id);
  setFeedback("");
  saveState();
  renderLikedMovies();

  if (state.likedIds.length === 0) {
    resultSection.hidden = true;
    state.rankedResults = [];
  } else if (!resultSection.hidden) {
    generateRecommendations();
  }
}

function renderLikedMovies() {
  likedList.innerHTML = "";

  state.likedIds.forEach((id) => {
    const movie = getMovieById(id);
    if (!movie) return;

    const chip = document.createElement("span");
    chip.className = "chip";

    const label = document.createElement("span");
    label.textContent = movie.title;

    const year = document.createElement("span");
    year.className = "chip-year";
    year.textContent = `(${movie.year})`;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "chip-remove";
    removeBtn.setAttribute("aria-label", `Remove ${movie.title}`);
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", () => removeMovie(movie.id));

    chip.append(label, year, removeBtn);
    likedList.appendChild(chip);
  });

  const hasMovies = state.likedIds.length > 0;
  recommendBtn.disabled = !hasMovies;
  clearBtn.hidden = !hasMovies;
  presetsEl.hidden = state.likedIds.length >= 3;
}

function scorePair(candidate, liked) {
  const sharedGenres = intersection(candidate.genres, liked.genres);
  const sharedThemes = intersection(candidate.themes, liked.themes);
  const sharedCast = intersection(candidate.cast, liked.cast);
  const sameDirector = candidate.director.toLowerCase() === liked.director.toLowerCase();

  const genreScore = overlapRatio(candidate.genres, liked.genres) * 0.36;
  const themeScore = overlapRatio(candidate.themes, liked.themes) * 0.44;
  const directorScore = sameDirector ? 0.16 : 0;
  const castScore = Math.min(sharedCast.length * 0.06, 0.12);

  const yearGap = Math.abs(candidate.year - liked.year);
  const eraScore = yearGap <= 5 ? 0.04 : yearGap <= 12 ? 0.02 : 0;

  const raw = Math.min(1, genreScore + themeScore + directorScore + castScore + eraScore);

  return {
    liked,
    score: raw,
    sharedGenres,
    sharedThemes,
    sharedCast,
    sameDirector
  };
}

function matchesFilters(movie) {
  if (state.filters.genre && !movie.genres.includes(state.filters.genre)) {
    return false;
  }
  if (state.filters.maxRuntime && movie.runtime > Number(state.filters.maxRuntime)) {
    return false;
  }
  const era = state.filters.era;
  if (era === "classic" && movie.year >= 1990) return false;
  if (era === "1990s" && (movie.year < 1990 || movie.year > 1999)) return false;
  if (era === "2000s" && (movie.year < 2000 || movie.year > 2009)) return false;
  if (era === "2010s" && (movie.year < 2010 || movie.year > 2019)) return false;
  if (era === "2020s" && movie.year < 2020) return false;
  return true;
}

function getRankedRecommendations() {
  const likedMovies = state.likedIds.map(getMovieById).filter(Boolean);
  if (likedMovies.length === 0) return [];

  const excludedIds = new Set([...state.likedIds, ...state.seenIds]);

  return MOVIES
    .filter((candidate) => !excludedIds.has(candidate.id) && matchesFilters(candidate))
    .map((candidate) => {
      const pairResults = likedMovies.map((liked) => scorePair(candidate, liked));
      const averageScore =
        pairResults.reduce((sum, pair) => sum + pair.score, 0) / pairResults.length;

      // bump movies that line up with more than one pick in the list
      const strongMatches = pairResults.filter((pair) => pair.score >= 0.25).length;
      const consensusBonus =
        likedMovies.length > 1 ? (strongMatches / likedMovies.length) * 0.08 : 0;

      // tiny rating nudge for ties
      const qualityBonus = Math.max(0, (candidate.rating - 6.5) * 0.015);
      const finalScore = averageScore + consensusBonus + qualityBonus;

      return {
        movie: candidate,
        finalScore,
        pairResults
      };
    })
    .sort((a, b) => b.finalScore - a.finalScore || b.movie.rating - a.movie.rating);
}

function computeMatchPercent(finalScore, topScore) {
  if (topScore <= 0) return 60;
  const relative = finalScore / topScore;
  const blended = Math.min(1, relative * 0.55 + Math.min(1, finalScore * 1.45) * 0.45);
  return Math.round(58 + blended * 39);
}

function buildReason(result) {
  const sortedPairs = [...result.pairResults].sort((a, b) => b.score - a.score);
  const genreCounts = new Map();
  const themeCounts = new Map();
  const directorMatches = [];
  const castMatches = new Set();

  sortedPairs.forEach((pair) => {
    pair.sharedGenres.forEach((g) => genreCounts.set(g, (genreCounts.get(g) || 0) + 1));
    pair.sharedThemes.forEach((t) => themeCounts.set(t, (themeCounts.get(t) || 0) + 1));
    if (pair.sameDirector) directorMatches.push(pair.liked.title);
    pair.sharedCast.forEach((actor) => castMatches.add(actor));
  });

  const topGenres = [...genreCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([genre]) => genre);

  const topThemes = [...themeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([theme]) => formatTheme(theme));

  const closestTitles = sortedPairs
    .filter((pair) => pair.score >= 0.16)
    .slice(0, 2)
    .map((pair) => pair.liked.title);

  const parts = [];

  if (topGenres.length && topThemes.length) {
    parts.push(
      `shares ${formatList(topGenres)} and ${formatList(topThemes)} vibes`
    );
  } else if (topThemes.length) {
    parts.push(`similar ${formatList(topThemes)} vibe`);
  } else if (topGenres.length) {
    parts.push(`same genre (${formatList(topGenres)})`);
  } else {
    parts.push("worth checking out based on your picks");
  }

  if (closestTitles.length > 0) {
    parts[0] += ` with ${formatList(closestTitles)}.`;
  } else {
    parts[0] += ".";
  }

  if (directorMatches.length > 0) {
    parts.push(`Same director (${result.movie.director}) as ${formatList(directorMatches)}.`);
  }

  if (castMatches.size > 0) {
    parts.push(`Also features ${formatList([...castMatches].slice(0, 2))}.`);
  }

  return parts.join(" ");
}

function generateRecommendations() {
  if (state.likedIds.length === 0) return;

  const ranked = getRankedRecommendations();
  state.rankedResults = ranked;
  state.currentIndex = 0;

  if (ranked.length === 0) {
    const filtered = hasActiveFilters();
    resultSection.hidden = false;
    recTitle.textContent = filtered
      ? "No matches fit those filters"
      : "You've seen everything in the list";
    recMeta.textContent = filtered
      ? "Try loosening or resetting your filters."
      : "Reset skipped movies to see matches again.";
    recRating.textContent = "—";
    recGenres.innerHTML = "";
    recSynopsis.textContent = "";
    recReason.textContent = filtered
      ? "Clearing a filter usually brings back a few good picks."
      : "More movies coming later.";
    recCredits.textContent = "";
    matchBadge.textContent = filtered ? "No match" : "All seen";
    nextPickBtn.disabled = true;
    saveBtn.disabled = true;
    seenBtn.disabled = true;
    runnersUpWrap.hidden = true;
    updateSeenNotice();
    return;
  }

  nextPickBtn.disabled = false;
  saveBtn.disabled = false;
  renderCurrentResult(true);
}

function renderCurrentResult(shouldScroll = false) {
  const ranked = state.rankedResults;
  if (ranked.length === 0) return;

  const current = ranked[state.currentIndex];
  const topScore = ranked[0].finalScore;
  const movie = current.movie;
  const matchPercent = computeMatchPercent(current.finalScore, topScore);

  resultSection.hidden = false;
  matchBadge.textContent = `${matchPercent}% match`;
  loadOptionalPoster(movie);
  recTitle.textContent = movie.title;
  recMeta.textContent = `${movie.year} · ${formatRuntime(movie.runtime)}`;
  recRating.textContent = `Rating: ${movie.rating.toFixed(1)}/10`;
  recSynopsis.textContent = movie.synopsis;
  recReason.textContent = buildReason(current);
  matchDetails.textContent = formatMatchDetails(current);
  recCredits.textContent = `Directed by ${movie.director} · Starring ${movie.cast.join(", ")}`;

  recGenres.innerHTML = "";
  movie.genres.forEach((genre) => {
    const tag = document.createElement("button");
    tag.type = "button";
    tag.className = "tag tag-btn";
    tag.title = `Filter picks by ${genre}`;
    tag.textContent = genre;
    tag.addEventListener("click", () => {
      genreFilter.value = genre;
      filtersPanel.hidden = false;
      filterToggleBtn.setAttribute("aria-expanded", "true");
      onFilterChange();
    });
    recGenres.appendChild(tag);
  });

  movie.themes.slice(0, 3).forEach((label) => {
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = formatTheme(label);
    recGenres.appendChild(tag);
  });

  const runnersUp = ranked
    .map((entry, index) => ({ entry, index }))
    .filter(({ index }) => index !== state.currentIndex)
    .slice(0, 4);

  if (runnersUp.length > 0) {
    runnersUpWrap.hidden = false;
    runnersUpList.innerHTML = "";
    runnersUp.forEach(({ entry, index }) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "runner-card";
      const pct = computeMatchPercent(entry.finalScore, topScore);
      card.innerHTML = `
        <span class="runner-title">${entry.movie.title}</span>
        <span class="runner-meta">${entry.movie.year} · ${entry.movie.genres[0]}</span>
        <span class="runner-match">${pct}% match</span>
      `;
      card.addEventListener("click", () => {
        state.currentIndex = index;
        renderCurrentResult(false);
        resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      runnersUpList.appendChild(card);
    });
  } else {
    runnersUpWrap.hidden = true;
  }

  updateSaveButton(movie.id);
  updateSeenNotice();

  if (shouldScroll) {
    resultSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function showWatchlist() {
  watchlistList.innerHTML = "";
  if (state.watchlistIds.length === 0) {
    watchlistSection.hidden = true;
    return;
  }

  watchlistSection.hidden = false;
  const count = state.watchlistIds.length;
  watchlistCount.textContent = `${count} saved`;

  state.watchlistIds.forEach((id) => {
    const movie = getMovieById(id);
    if (!movie) return;

    const row = document.createElement("div");
    row.className = "watchlist-row";

    const info = document.createElement("div");
    info.className = "watchlist-info";

    const title = document.createElement("span");
    title.className = "watchlist-title";
    title.textContent = movie.title;

    const meta = document.createElement("span");
    meta.className = "watchlist-meta";
    meta.textContent = `${movie.year} · ${formatRuntime(movie.runtime)} · ${movie.genres[0]}`;

    const actions = document.createElement("div");
    actions.className = "watchlist-actions";

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "text-btn";
    removeBtn.textContent = "Remove";
    removeBtn.addEventListener("click", () => {
      state.watchlistIds = state.watchlistIds.filter((item) => item !== id);
      const current = state.rankedResults[state.currentIndex];
      if (current) updateSaveButton(current.movie.id);
      saveState();
      showWatchlist();
    });

    const watchedBtn = document.createElement("button");
    watchedBtn.type = "button";
    watchedBtn.className = "btn btn-outline";
    watchedBtn.textContent = "Watched";
    watchedBtn.addEventListener("click", () => {
      state.watchlistIds = state.watchlistIds.filter((item) => item !== id);
      if (!state.seenIds.includes(id)) state.seenIds.push(id);
      saveState();
      showWatchlist();
      if (!resultSection.hidden && state.likedIds.length > 0) {
        generateRecommendations();
      }
    });

    actions.append(watchedBtn, removeBtn);
    info.append(title, meta);
    row.append(info, actions);
    watchlistList.appendChild(row);
  });
}

function formatMatchDetails(result) {
  if (!result.pairResults || result.pairResults.length === 0) {
    return "No comparison details for a random pick.";
  }
  const best = [...result.pairResults].sort((a, b) => b.score - a.score)[0];
  const bits = [`Closest to ${best.liked.title}`];
  if (best.sharedGenres.length) bits.push(`genres: ${best.sharedGenres.join(", ")}`);
  if (best.sharedThemes.length) bits.push(`vibes: ${best.sharedThemes.map(formatTheme).join(", ")}`);
  if (best.sameDirector) bits.push(`same director`);
  if (best.sharedCast.length) bits.push(`cast: ${best.sharedCast.join(", ")}`);
  const gap = Math.abs(result.movie.year - best.liked.year);
  bits.push(gap === 0 ? "same year" : `${gap} yr gap`);
  return bits.join(" · ");
}

function getTitleInitials(title) {
  return title
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .filter((word, idx) => idx === 0 || !["the", "a", "an", "of", "and"].includes(word.toLowerCase()))
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

let activePosterRequestId = 0;

async function loadOptionalPoster(movie) {
  showPosterPlaceholder(movie);
  const helper = window.MovieFinderTmdb;
  if (!helper || !helper.hasKey()) return;

  const requestId = ++activePosterRequestId;
  const posterUrl = await helper.fetchPosterUrl(movie.title, movie.year);
  if (!posterUrl || requestId !== activePosterRequestId) return;

  const img = document.createElement("img");
  img.src = posterUrl;
  img.alt = `${movie.title} poster`;
  img.addEventListener("load", () => {
    if (requestId !== activePosterRequestId) return;
    recPoster.innerHTML = "";
    recPoster.classList.add("has-img");
    recPoster.appendChild(img);
  });
}

function showPosterPlaceholder(movie) {
  recPoster.classList.remove("has-img");
  recPoster.innerHTML = "";
  const initials = document.createElement("span");
  initials.className = "poster-initials";
  initials.textContent = getTitleInitials(movie.title);
  const year = document.createElement("span");
  year.className = "poster-year";
  year.textContent = String(movie.year);
  recPoster.append(initials, year);
}

function updateSaveButton(movieId) {
  const saved = state.watchlistIds.includes(movieId);
  saveBtn.textContent = saved ? "Saved" : "Save for later";
}

function updateSeenNotice() {
  if (state.seenIds.length === 0) {
    seenNotice.hidden = true;
    return;
  }
  seenNotice.hidden = false;
  const count = state.seenIds.length;
  seenCountText.textContent = `Hiding ${count} movie${count === 1 ? "" : "s"} you've already seen.`;
}

movieInput.addEventListener("input", () => {
  const matches = searchMovies(movieInput.value);
  renderSuggestions(matches);
  if (inputFeedback.classList.contains("is-error")) {
    setFeedback("");
  }
});

movieInput.addEventListener("keydown", (event) => {
  if (suggestionsList.hidden || state.currentSuggestions.length === 0) return;

  if (event.key === "ArrowDown") {
    event.preventDefault();
    state.activeSuggestionIndex =
      (state.activeSuggestionIndex + 1) % state.currentSuggestions.length;
    updateActiveSuggestion();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    state.activeSuggestionIndex =
      (state.activeSuggestionIndex - 1 + state.currentSuggestions.length) %
      state.currentSuggestions.length;
    updateActiveSuggestion();
  } else if (event.key === "Enter" && state.activeSuggestionIndex >= 0) {
    event.preventDefault();
    addMovie(state.currentSuggestions[state.activeSuggestionIndex].id);
  } else if (event.key === "Escape") {
    hideSuggestions();
  }
});

movieInput.addEventListener("blur", () => {
  hideSuggestions();
});

movieForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = movieInput.value.trim();
  if (!query) return;

  const cleaned = normalize(query);
  const exact = MOVIES.find((movie) => normalize(movie.title) === cleaned);
  if (exact) {
    addMovie(exact.id);
    return;
  }

  const matches = searchMovies(query);
  if (matches.length > 0) {
    addMovie(matches[0].id);
    return;
  }

  const words = cleaned.split(" ").filter((w) => w.length >= 3);
  const close = MOVIES
    .filter((m) => words.some((w) => normalize(m.title).includes(w)))
    .slice(0, 3)
    .map((m) => m.title);
  const hint = close.length > 0 ? ` Maybe try: ${close.join(", ")}.` : " Try picking one from the dropdown.";
  setFeedback(`"${query}" isn't in the list yet.${hint}`, "error");
});

presetsEl.addEventListener("click", (event) => {
  const btn = event.target.closest(".example-link");
  if (!btn) return;
  const ids = btn.dataset.preset.split(",").filter((id) => Boolean(getMovieById(id)));
  state.likedIds = [...new Set([...ids])];
  saveState();
  renderLikedMovies();
  setFeedback("Loaded example movies.", "success");
  generateRecommendations();
});

recommendBtn.addEventListener("click", () => {
  generateRecommendations();
});

surpriseBtn.addEventListener("click", () => {
  const excluded = new Set([...state.likedIds, ...state.seenIds]);
  const pool = MOVIES.filter((movie) => !excluded.has(movie.id) && matchesFilters(movie));
  if (pool.length === 0) {
    setFeedback("No unwatched movies match those filters.", "error");
    return;
  }
  const pick = pool[Math.floor(Math.random() * pool.length)];
  state.rankedResults = [{
    movie: pick,
    finalScore: 0.5,
    pairResults: []
  }];
  state.currentIndex = 0;
  nextPickBtn.disabled = true;
  saveBtn.disabled = false;
  seenBtn.disabled = false;
  renderCurrentResult(true);
  matchBadge.textContent = "Random pick";
  recReason.textContent = "Picked randomly from unwatched movies matching your filters.";
  setFeedback("");
});

clearBtn.addEventListener("click", () => {
  state.likedIds = [];
  state.rankedResults = [];
  state.currentIndex = 0;
  resultSection.hidden = true;
  setFeedback("");
  saveState();
  renderLikedMovies();
  movieInput.focus();
});

nextPickBtn.addEventListener("click", () => {
  if (state.rankedResults.length <= 1) return;
  state.currentIndex = (state.currentIndex + 1) % Math.min(state.rankedResults.length, 15);
  renderCurrentResult(false);
});

saveBtn.addEventListener("click", () => {
  const current = state.rankedResults[state.currentIndex];
  if (!current) return;
  const id = current.movie.id;
  if (state.watchlistIds.includes(id)) {
    state.watchlistIds = state.watchlistIds.filter((item) => item !== id);
  } else {
    state.watchlistIds.unshift(id);
  }
  updateSaveButton(id);
  showWatchlist();
  saveState();
});

seenBtn.addEventListener("click", () => {
  const current = state.rankedResults[state.currentIndex];
  if (!current) return;
  if (!state.seenIds.includes(current.movie.id)) {
    state.seenIds.push(current.movie.id);
  }
  saveState();
  generateRecommendations();
});

clearWatchlistBtn.addEventListener("click", () => {
  state.watchlistIds = [];
  const current = state.rankedResults[state.currentIndex];
  if (current) updateSaveButton(current.movie.id);
  saveState();
  showWatchlist();
});

resetSeenBtn.addEventListener("click", () => {
  state.seenIds = [];
  saveState();
  generateRecommendations();
});

function fillGenreOptions() {
  const genres = new Set();
  MOVIES.forEach((movie) => movie.genres.forEach((g) => genres.add(g)));
  [...genres].sort().forEach((genre) => {
    const opt = document.createElement("option");
    opt.value = genre;
    opt.textContent = genre;
    genreFilter.appendChild(opt);
  });
}

filterToggleBtn.addEventListener("click", () => {
  const isHidden = filtersPanel.hidden;
  filtersPanel.hidden = !isHidden;
  filterToggleBtn.setAttribute("aria-expanded", String(isHidden));
});

function hasActiveFilters() {
  return Boolean(state.filters.genre || state.filters.maxRuntime || state.filters.era);
}

function updateFilterUi() {
  const active = hasActiveFilters();
  resetFiltersBtn.hidden = !active;
  filterToggleBtn.textContent = active ? "Filters (on)" : "Filters";
}

function onFilterChange() {
  state.filters.genre = genreFilter.value;
  state.filters.maxRuntime = runtimeFilter.value;
  state.filters.era = eraFilter.value;
  updateFilterUi();
  if (!resultSection.hidden) generateRecommendations();
}

genreFilter.addEventListener("change", onFilterChange);
runtimeFilter.addEventListener("change", onFilterChange);
eraFilter.addEventListener("change", onFilterChange);

resetFiltersBtn.addEventListener("click", () => {
  genreFilter.value = "";
  runtimeFilter.value = "";
  eraFilter.value = "";
  onFilterChange();
});

detailsToggleBtn.addEventListener("click", () => {
  const isHidden = matchDetails.hidden;
  matchDetails.hidden = !isHidden;
  detailsToggleBtn.textContent = isHidden ? "Hide details" : "Show details";
  detailsToggleBtn.setAttribute("aria-expanded", String(isHidden));
});

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.body.classList.toggle("dark", isDark);
  themeToggleBtn.textContent = isDark ? "Light mode" : "Dark mode";
  themeToggleBtn.setAttribute("aria-pressed", String(isDark));
}

function loadTheme() {
  try {
    return localStorage.getItem(THEME_KEY) || "light";
  } catch {
    return "light";
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // skip if storage is blocked
  }
}

themeToggleBtn.addEventListener("click", () => {
  const next = document.body.classList.contains("dark") ? "light" : "dark";
  applyTheme(next);
  saveTheme(next);
});

applyTheme(loadTheme());

fillGenreOptions();
catalogCountEl.textContent = `${MOVIES.length} movies`;
document.addEventListener("keydown", (event) => {
  if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
  const tag = document.activeElement ? document.activeElement.tagName : "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  event.preventDefault();
  movieInput.focus();
  movieInput.select();
});

loadState();
renderLikedMovies();
showWatchlist();
if (state.likedIds.length > 0) {
  generateRecommendations();
}
