import React, { useState, useEffect, useCallback } from "react";

const GOLD = "#E8C879";
const BG = "#10182B";
const CARD = "#18233A";
const TEXT = "#F7F3E9";
const MUTED = "#B9C2D7";

const API_URL = `http://${window.location.hostname}:8000/api`;

const MOVIES_API = `${API_URL}/admin/movies/`;
const ADD_MOVIE_API = `${API_URL}/admin/movies/add/`;
const POSTER_API = `${API_URL}/admin/movies/test-poster/`;

const emptyForm = {
  title: "",
  category: "Bollywood",
  genre: "",
  year: "",
  language: "",
  duration: "",
  poster: "",
  description: "",
};

const formatMovie = (movie) => ({
  id: movie.MovieID,
  title: movie.MovieName || "",
  category: movie.Category || "Other",
  genre: movie.Genre || "",
  year: movie.Year || (
    movie.ReleaseDate
      ? String(movie.ReleaseDate).slice(0, 4)
      : ""
  ),
  language: movie.Language || "",
  duration: movie.Duration ?? "",
  poster: movie.Poster || "",
  description: movie.Description || "",
});

const getErrorMessage = (data, fallback) => {
  if (data?.message) return data.message;

  if (data?.detail) {
    if (typeof data.detail === "string") return data.detail;
    return JSON.stringify(data.detail);
  }

  if (data?.errors) return JSON.stringify(data.errors);

  return fallback;
};

function MovieManagement({ onBack, isAdmin }) {
  const [movies, setMovies] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");
  const [form, setForm] = useState(emptyForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [fetchingPosterId, setFetchingPosterId] = useState(null);

  // API REQUEST WITH JWT AND AUTOMATIC TOKEN REFRESH
  const authorizedRequest = useCallback(async (url, options = {}) => {
    let accessToken =
      localStorage.getItem("aurevixAccessToken") ||
      localStorage.getItem("aurevixAccess");

    const refreshToken =
      localStorage.getItem("aurevixRefreshToken") ||
      localStorage.getItem("aurevixRefresh");

    if (!accessToken) {
      throw new Error("Access token not found. Please login again.");
    }

    const makeRequest = (token) => {
      const headers = {
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      };

      return fetch(url, {
        ...options,
        headers,
      });
    };

    let response;

    try {
      response = await makeRequest(accessToken);
    } catch (error) {
      console.error("Movie Management API connection error:", error);
      throw new Error(
        `Backend connection failed. Please check Django server at ${API_URL}.`
      );
    }

    if (response.status === 401) {
      if (!refreshToken) {
        throw new Error("Session expired. Please login again.");
      }

      try {
        const refreshResponse = await fetch(
          `${API_URL}/token/refresh/`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ refresh: refreshToken }),
          }
        );

        const refreshData = await refreshResponse.json();

        if (!refreshResponse.ok || !refreshData.access) {
          throw new Error("Token refresh failed. Please login again.");
        }

        accessToken = refreshData.access;

        localStorage.setItem("aurevixAccessToken", accessToken);
        localStorage.setItem("aurevixAccess", accessToken);

        response = await makeRequest(accessToken);

        if (response.status === 401) {
          throw new Error("Session expired. Please login again.");
        }
      } catch (error) {
        localStorage.removeItem("aurevixAccessToken");
        localStorage.removeItem("aurevixAccess");
        localStorage.removeItem("aurevixRefreshToken");
        localStorage.removeItem("aurevixRefresh");
        localStorage.removeItem("aurevixUser");

        throw new Error(
          error.message || "Session expired. Please login again."
        );
      }
    }

    return response;
  }, []);

  // LOAD MOVIES FROM SQL SERVER
  const loadMovies = useCallback(async () => {
    try {
      setLoading(true);
      setMessage("");

      const response = await authorizedRequest(MOVIES_API);
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          getErrorMessage(result, "Unable to load movies.")
        );
      }

      const databaseMovies = Array.isArray(result.movies)
        ? result.movies.map(formatMovie)
        : [];

      setMovies(databaseMovies);
    } catch (error) {
      console.error("Load movies error:", error);
      setMessage(error.message || "Unable to load movies.");
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }, [authorizedRequest]);

  useEffect(() => {
    if (isAdmin === true) {
      loadMovies();
    }
  }, [isAdmin, loadMovies]);

  const inputStyle = {
    width: "100%",
    boxSizing: "border-box",
    padding: "13px",
    marginTop: "7px",
    marginBottom: "17px",
    background: BG,
    color: TEXT,
    border: "1px solid #46516A",
    borderRadius: "8px",
    outline: "none",
    fontSize: "14px",
  };

  const primaryButton = {
    background: GOLD,
    color: BG,
    border: "none",
    padding: "12px 20px",
    borderRadius: "8px",
    fontWeight: "bold",
    cursor: "pointer",
  };

  const secondaryButton = {
    background: "transparent",
    color: GOLD,
    border: `1px solid ${GOLD}80`,
    padding: "10px 17px",
    borderRadius: "8px",
    cursor: "pointer",
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const openAddForm = () => {
    setForm({ ...emptyForm });
    setEditingId(null);
    setShowForm(true);
    setMessage("");
  };

  const openEditForm = (movie) => {
    setForm({
      title: movie.title || "",
      category: movie.category || "Bollywood",
      genre: movie.genre || "",
      year: movie.year || "",
      language: movie.language || "",
      duration: movie.duration === null || movie.duration === undefined
        ? ""
        : String(movie.duration),
      poster: movie.poster || "",
      description: movie.description || "",
    });

    setEditingId(movie.id);
    setShowForm(true);
    setMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // FIND POSTER FOR ONE MOVIE AND SAVE IT IN SQL SERVER
  const handleFetchPoster = async (movie) => {
    if (fetchingPosterId !== null) return;

    try {
      setFetchingPosterId(movie.id);
      setMessage("");

      const response = await authorizedRequest(POSTER_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          MovieName: movie.title,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          getErrorMessage(
            result,
            `Poster not found for ${movie.title}.`
          )
        );
      }

      setMessage(
        result.message || `Poster saved for ${movie.title}.`
      );
      setMessageType("success");

      await loadMovies();
    } catch (error) {
      console.error("Fetch poster error:", error);
      setMessage(error.message || "Unable to fetch poster.");
      setMessageType("error");
    } finally {
      setFetchingPosterId(null);
    }
  };

  // ADD OR UPDATE MOVIE IN SQL SERVER
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (saving) return;

    if (!form.title.trim()) {
      setMessage("Please enter the movie title.");
      setMessageType("error");
      return;
    }

    if (!form.category.trim()) {
      setMessage("Please select a movie category.");
      setMessageType("error");
      return;
    }

    if (!form.genre.trim()) {
      setMessage("Please enter the movie genre.");
      setMessageType("error");
      return;
    }

    if (
      !form.year.trim() ||
      !/^\d{4}$/.test(form.year.trim()) ||
      Number(form.year) < 1888 ||
      Number(form.year) > 9999
    ) {
      setMessage("Please enter a valid four-digit movie year.");
      setMessageType("error");
      return;
    }

    if (!form.language.trim()) {
      setMessage("Please enter the movie language.");
      setMessageType("error");
      return;
    }

    if (
      !form.duration.trim() ||
      !/^\d+$/.test(form.duration.trim()) ||
      Number(form.duration) <= 0
    ) {
      setMessage("Please enter a valid movie duration in minutes.");
      setMessageType("error");
      return;
    }

    if (!form.description.trim()) {
      setMessage("Please enter the movie description.");
      setMessageType("error");
      return;
    }

    if (form.poster.trim().length > 255) {
      setMessage("Poster URL must be 255 characters or fewer.");
      setMessageType("error");
      return;
    }

    const movieData = {
      MovieName: form.title.trim(),
      Category: form.category.trim(),
      Genre: form.genre.trim(),
      Year: form.year.trim(),
      Language: form.language.trim(),
      Duration: Number(form.duration),
      Poster: form.poster.trim(),
      Description: form.description.trim(),
    };

    try {
      setSaving(true);
      setMessage("");

      const isEditing = editingId !== null;

      const url = isEditing
        ? `${MOVIES_API}${editingId}/`
        : ADD_MOVIE_API;

      const response = await authorizedRequest(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(movieData),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          getErrorMessage(
            result,
            isEditing
              ? "Unable to update movie."
              : "Unable to add movie."
          )
        );
      }

      setMessage(
        result.message ||
          (isEditing
            ? "Movie updated successfully!"
            : "Movie added successfully!")
      );

      setMessageType("success");
      setShowForm(false);
      setEditingId(null);
      setForm({ ...emptyForm });

      await loadMovies();
    } catch (error) {
      console.error("Save movie error:", error);
      setMessage(error.message || "Unable to save movie.");
      setMessageType("error");
    } finally {
      setSaving(false);
    }
  };

  // DELETE MOVIE FROM SQL SERVER
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this movie from the database?\n\nMovies that have existing shows cannot be deleted."
    );

    if (!confirmed) return;

    try {
      setDeletingId(id);
      setMessage("");

      const response = await authorizedRequest(
        `${MOVIES_API}${id}/delete/`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          getErrorMessage(result, "Unable to delete movie.")
        );
      }

      setMessage(result.message || "Movie deleted successfully!");
      setMessageType("success");

      await loadMovies();
    } catch (error) {
      console.error("Delete movie error:", error);
      setMessage(error.message || "Unable to delete movie.");
      setMessageType("error");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredMovies = movies.filter((movie) =>
    movie.title.toLowerCase().includes(search.toLowerCase())
  );

  const categoryCount = (category) =>
    movies.filter(
      (movie) =>
        String(movie.category || "").toLowerCase() ===
        category.toLowerCase()
    ).length;

  // ACCESS DENIED
  if (isAdmin !== true) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: BG,
          color: TEXT,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          flexDirection: "column",
          fontFamily: "Arial",
          textAlign: "center",
          padding: "20px",
        }}
      >
        <h1 style={{ color: GOLD }}>AUREVIX</h1>
        <h2>Access Denied</h2>
        <p>Only Admin can access Movie Management.</p>
        <button
          onClick={onBack}
          style={{
            background: GOLD,
            color: BG,
            border: "none",
            padding: "12px 20px",
            borderRadius: "8px",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          Back to Website
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: BG,
        color: TEXT,
        padding: "30px 18px 50px",
        boxSizing: "border-box",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: "1150px", margin: "auto" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "15px",
          }}
        >
          <h1
            style={{
              color: GOLD,
              letterSpacing: "3px",
              margin: 0,
              fontSize: "25px",
            }}
          >
            AUREVIX
          </h1>

          <button onClick={onBack} style={secondaryButton}>
            ← Back to Website
          </button>
        </div>

        <div style={{ margin: "38px 0 25px" }}>
          <p
            style={{
              color: GOLD,
              letterSpacing: "3px",
              fontSize: "12px",
              fontWeight: "bold",
            }}
          >
            ADMIN PANEL
          </p>

          <h1 style={{ fontSize: "32px", margin: "8px 0" }}>
            Movie Management
          </h1>

          <p style={{ color: MUTED, margin: 0 }}>
            Add, view, update and delete your movie details.
          </p>
        </div>

        {/* DASHBOARD COUNTS */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "15px",
            marginBottom: "28px",
          }}
        >
          {[
            ["Total Movies", movies.length],
            ["Bollywood", categoryCount("Bollywood")],
            ["Hollywood", categoryCount("Hollywood")],
            ["Gujarati", categoryCount("Gujarati")],
            [
              "Other",
              movies.filter(
                (movie) =>
                  ![
                    "bollywood",
                    "hollywood",
                    "gujarati",
                  ].includes(
                    String(movie.category || "").toLowerCase()
                  )
              ).length,
            ],
          ].map(([label, value]) => (
            <div
              key={label}
              style={{
                background: CARD,
                border: `1px solid ${GOLD}40`,
                borderRadius: "12px",
                padding: "20px",
              }}
            >
              <p
                style={{
                  color: MUTED,
                  margin: "0 0 10px",
                  fontSize: "13px",
                }}
              >
                {label}
              </p>

              <h2
                style={{
                  color: GOLD,
                  margin: 0,
                  fontSize: "28px",
                }}
              >
                {value}
              </h2>
            </div>
          ))}
        </div>

        {/* SEARCH AND ADD */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "15px",
            marginBottom: "22px",
          }}
        >
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search movies..."
            style={{
              ...inputStyle,
              maxWidth: "350px",
              margin: 0,
            }}
          />

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              onClick={loadMovies}
              disabled={loading}
              style={{
                ...secondaryButton,
                opacity: loading ? 0.6 : 1,
              }}
            >
              ↻ Refresh
            </button>

            <button onClick={openAddForm} style={primaryButton}>
              + Add New Movie
            </button>
          </div>
        </div>

        {/* STATUS MESSAGE */}
        {message && (
          <p
            style={{
              color: messageType === "error" ? "#FF9999" : GOLD,
              background:
                messageType === "error"
                  ? "#7E303820"
                  : "#E8C87915",
              border:
                messageType === "error"
                  ? "1px solid #7E303880"
                  : `1px solid ${GOLD}40`,
              padding: "12px 15px",
              borderRadius: "8px",
              marginBottom: "20px",
              overflowWrap: "anywhere",
            }}
          >
            {message}
          </p>
        )}

        {/* ADD / UPDATE FORM */}
        {showForm && (
          <div
            style={{
              background: CARD,
              border: `1px solid ${GOLD}70`,
              borderRadius: "15px",
              padding: "25px",
              marginBottom: "30px",
            }}
          >
            <h2 style={{ color: GOLD, marginTop: 0 }}>
              {editingId !== null ? "Update Movie" : "Add New Movie"}
            </h2>

            <form onSubmit={handleSubmit}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "0 20px",
                }}
              >
                {/* MOVIE TITLE */}
                <div>
                  <label style={{ color: MUTED, fontSize: "14px" }}>
                    Movie Title *
                  </label>

                  <input
                    name="title"
                    value={form.title}
                    onChange={handleChange}
                    placeholder="Enter movie name"
                    style={inputStyle}
                    required
                  />
                </div>

                {/* CATEGORY */}
                <div>
                  <label style={{ color: MUTED, fontSize: "14px" }}>
                    Category *
                  </label>

                  <select
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    style={inputStyle}
                    required
                  >
                    <option value="Bollywood">Bollywood</option>
                    <option value="Hollywood">Hollywood</option>
                    <option value="Gujarati">Gujarati</option>
                    <option value="TV Show">TV Show</option>
                    <option value="Upcoming">Upcoming</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                {/* GENRE */}
                <div>
                  <label style={{ color: MUTED, fontSize: "14px" }}>
                    Genre *
                  </label>

                  <input
                    name="genre"
                    value={form.genre}
                    onChange={handleChange}
                    placeholder="e.g. Action, Drama, Comedy"
                    style={inputStyle}
                    required
                  />
                </div>

                {/* RELEASE YEAR */}
                <div>
                  <label style={{ color: MUTED, fontSize: "14px" }}>
                    Release Year *
                  </label>

                  <input
                    name="year"
                    type="number"
                    min="1888"
                    max="9999"
                    value={form.year}
                    onChange={handleChange}
                    placeholder="e.g. 2026"
                    style={inputStyle}
                    required
                  />
                </div>

                {/* LANGUAGE */}
                <div>
                  <label style={{ color: MUTED, fontSize: "14px" }}>
                    Language *
                  </label>

                  <input
                    name="language"
                    value={form.language}
                    onChange={handleChange}
                    placeholder="e.g. Hindi, English, Gujarati"
                    style={inputStyle}
                    required
                  />
                </div>

                {/* DURATION */}
                <div>
                  <label style={{ color: MUTED, fontSize: "14px" }}>
                    Duration (Minutes) *
                  </label>

                  <input
                    name="duration"
                    type="number"
                    min="1"
                    step="1"
                    value={form.duration}
                    onChange={handleChange}
                    placeholder="e.g. 150"
                    style={inputStyle}
                    required
                  />
                </div>
              </div>

              {/* POSTER URL */}
              <label style={{ color: MUTED, fontSize: "14px" }}>
                Poster Image URL
              </label>

              <input
                name="poster"
                type="url"
                value={form.poster}
                onChange={handleChange}
                placeholder="Paste poster image URL"
                maxLength={255}
                style={inputStyle}
              />

              {/* DESCRIPTION */}
              <label style={{ color: MUTED, fontSize: "14px" }}>
                Movie Description *
              </label>

              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Write movie details..."
                rows={4}
                style={{
                  ...inputStyle,
                  resize: "vertical",
                }}
                required
              />

              {/* POSTER PREVIEW */}
              {form.poster && (
                <div style={{ marginBottom: "18px" }}>
                  <p style={{ color: MUTED, fontSize: "13px" }}>
                    Poster Preview
                  </p>

                  <img
                    src={form.poster}
                    alt="Movie poster preview"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                    style={{
                      width: "120px",
                      height: "165px",
                      objectFit: "cover",
                      borderRadius: "9px",
                    }}
                  />
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    ...primaryButton,
                    opacity: saving ? 0.6 : 1,
                    cursor: saving ? "not-allowed" : "pointer",
                  }}
                >
                  {saving
                    ? "Please wait..."
                    : editingId !== null
                      ? "Update Movie"
                      : "Save Movie"}
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                    setForm({ ...emptyForm });
                    setMessage("");
                  }}
                  style={secondaryButton}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        <h2 style={{ color: GOLD, marginBottom: "18px" }}>
          All Managed Movies ({filteredMovies.length})
        </h2>

        {/* LOADING */}
        {loading ? (
          <div
            style={{
              background: CARD,
              border: `1px solid ${GOLD}35`,
              borderRadius: "14px",
              padding: "45px 20px",
              textAlign: "center",
              color: GOLD,
            }}
          >
            Loading movies from SQL Server...
          </div>
        ) : filteredMovies.length === 0 ? (
          <div
            style={{
              background: CARD,
              border: "1px dashed #66718A",
              borderRadius: "14px",
              padding: "45px 20px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "42px", marginBottom: "12px" }}>
              🎬
            </div>

            <h3 style={{ color: TEXT, margin: "0 0 10px" }}>
              No Movies Found
            </h3>

            <p style={{ color: MUTED, margin: 0 }}>
              {search
                ? "No movie matches your search."
                : "Add your first movie using the Add New Movie button."}
            </p>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
              gap: "20px",
            }}
          >
            {filteredMovies.map((movie) => (
              <div
                key={movie.id}
                style={{
                  background: CARD,
                  border: `1px solid ${GOLD}35`,
                  borderRadius: "13px",
                  overflow: "hidden",
                }}
              >
                {movie.poster ? (
                  <img
                    src={movie.poster}
                    alt={movie.title}
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                    style={{
                      width: "100%",
                      height: "240px",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      height: "180px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: BG,
                      fontSize: "45px",
                    }}
                  >
                    🎬
                  </div>
                )}

                <div style={{ padding: "16px" }}>
                  <span
                    style={{
                      color: GOLD,
                      fontSize: "11px",
                      letterSpacing: "1px",
                    }}
                  >
                    {movie.category}
                  </span>

                  <h3
                    style={{
                      color: TEXT,
                      margin: "8px 0",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {movie.title}
                  </h3>

                  <p
                    style={{
                      color: MUTED,
                      fontSize: "13px",
                      margin: "0 0 8px",
                    }}
                  >
                    {movie.year || "Year not added"}
                    {movie.language ? ` · ${movie.language}` : ""}
                  </p>

                  <p
                    style={{
                      color: MUTED,
                      fontSize: "13px",
                      margin: "0 0 8px",
                    }}
                  >
                    Genre: {movie.genre || "Not added"}
                  </p>

                  <p
                    style={{
                      color: MUTED,
                      fontSize: "13px",
                      margin: "0 0 15px",
                    }}
                  >
                    Duration: {movie.duration
                      ? `${movie.duration} minutes`
                      : "Not added"}
                  </p>

                  {/* FIND POSTER BUTTON FOR MOVIES WITHOUT POSTER */}
                  {!movie.poster && (
                    <button
                      onClick={() => handleFetchPoster(movie)}
                      disabled={fetchingPosterId !== null}
                      style={{
                        width: "100%",
                        background: GOLD,
                        color: BG,
                        border: "none",
                        borderRadius: "8px",
                        padding: "10px",
                        marginBottom: "10px",
                        fontWeight: "bold",
                        cursor:
                          fetchingPosterId !== null
                            ? "not-allowed"
                            : "pointer",
                        opacity:
                          fetchingPosterId !== null &&
                          fetchingPosterId !== movie.id
                            ? 0.5
                            : 1,
                      }}
                    >
                      {fetchingPosterId === movie.id
                        ? "Finding Poster..."
                        : "Find Poster"}
                    </button>
                  )}

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      onClick={() => openEditForm(movie)}
                      style={{
                        ...secondaryButton,
                        flex: 1,
                        padding: "9px 5px",
                      }}
                    >
                      Update
                    </button>

                    <button
                      onClick={() => handleDelete(movie.id)}
                      disabled={deletingId === movie.id}
                      style={{
                        flex: 1,
                        background: "#7E3038",
                        color: "#FFFFFF",
                        border: "none",
                        borderRadius: "8px",
                        padding: "9px 5px",
                        cursor:
                          deletingId === movie.id
                            ? "not-allowed"
                            : "pointer",
                        opacity: deletingId === movie.id ? 0.6 : 1,
                      }}
                    >
                      {deletingId === movie.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>

                  {movie.description && (
                    <details style={{ marginTop: "13px", color: MUTED }}>
                      <summary
                        style={{
                          cursor: "pointer",
                          fontSize: "13px",
                        }}
                      >
                        View Description
                      </summary>

                      <p
                        style={{
                          fontSize: "13px",
                          lineHeight: "1.6",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {movie.description}
                      </p>
                    </details>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default MovieManagement;