const STORAGE_KEY = "movie_finder_v1";

const state = {
  likedIds: [],
  seenIds: [],
  rankedResults: [],
  currentIndex: 0,
  activeSuggestionIndex: -1,
  currentSuggestions: []
};

const catalogCountEl = document.getElementById("catalog-count");
const movieForm = document.getElementById("movie-form");
const movieInput = document.getElementById("movie-input");
const suggestionsList = document.getElementById("suggestions-list");
const inputFeedback = document.getElementById("input-feedback");
const likedList = document.getElementById("liked-list");
const presetsEl = document.getElementById("presets");
const recommendBtn = document.getElementById("recommend-btn");
const clearBtn = document.getElementById("clear-btn");

const resultSection = document.getElementById("result-section");
const matchBadge = document.getElementById("match-badge");
const recTitle = document.getElementById("rec-title");
const recMeta = document.getElementById("rec-meta");
const recRating = document.getElementById("rec-rating");
const recGenres = document.getElementById("rec-genres");
const recSynopsis = document.getElementById("rec-synopsis");
const recReason = document.getElementById("rec-reason");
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
        seenIds: state.seenIds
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

function getRankedRecommendations() {
  const likedMovies = state.likedIds.map(getMovieById).filter(Boolean);
  if (likedMovies.length === 0) return [];

  const excludedIds = new Set([...state.likedIds, ...state.seenIds]);

  return MOVIES
    .filter((candidate) => !excludedIds.has(candidate.id))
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
    resultSection.hidden = false;
    recTitle.textContent = "You've seen everything in our starter catalog!";
    recMeta.textContent = "Reset skipped movies to see matches again.";
    recRating.textContent = "—";
    recGenres.innerHTML = "";
    recSynopsis.textContent = "";
    recReason.textContent = "More movies coming once we hook up a live movie database.";
    recCredits.textContent = "";
    matchBadge.textContent = "Catalog complete";
    nextPickBtn.disabled = true;
    seenBtn.disabled = true;
    runnersUpWrap.hidden = true;
    updateSeenNotice();
    return;
  }

  nextPickBtn.disabled = false;
  seenBtn.disabled = false;
  renderCurrentResult(true);
}
