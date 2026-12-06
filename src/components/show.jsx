
import React, { useEffect, useState } from "react";

const GOLD = "#E8C879";
const BG = "#10182B";
const CARD = "#18233A";
const TEXT = "#F7F3E9";
const MUTED = "#B9C2D7";

const API_URL = "http://10.45.54.52:8000/api/shows/";
const REFRESH_API_URL = "http://127.0.0.1:8000/api/token/refresh/";

const authorizedFetch = async (url, options = {}) => {
  let accessToken =
    localStorage.getItem("aurevixAccessToken") ||
    localStorage.getItem("aurevixAccess");

  const refreshToken =
    localStorage.getItem("aurevixRefreshToken") ||
    localStorage.getItem("aurevixRefresh");

  if (!accessToken) {
    throw new Error("Please login first. Access token not found.");
  }

  const makeRequest = (token) => {
    const headers = new Headers(options.headers || {});
    headers.set("Authorization", `Bearer ${token}`);

    return fetch(url, {
      ...options,
      headers,
    });
  };

  let response = await makeRequest(accessToken);

  if (response.status === 401) {
    if (!refreshToken) {
      throw new Error("Session expired. Please login again.");
    }

    const refreshResponse = await fetch(REFRESH_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        refresh: refreshToken,
      }),
      signal: options.signal,
    });

    let refreshData = {};

    try {
      refreshData = await refreshResponse.json();
    } catch {
      refreshData = {};
    }

    if (!refreshResponse.ok || !refreshData.access) {
      localStorage.removeItem("aurevixAccessToken");
      localStorage.removeItem("aurevixAccess");
      localStorage.removeItem("aurevixRefreshToken");
      localStorage.removeItem("aurevixRefresh");
      localStorage.removeItem("aurevixUser");

      throw new Error("Session expired. Please login again.");
    }

    accessToken = refreshData.access;

    localStorage.setItem("aurevixAccessToken", accessToken);
    localStorage.setItem("aurevixAccess", accessToken);

    response = await makeRequest(accessToken);
  }

  return response;
};

const getLocalDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatDate = (date) =>
  date.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const formatTime = (time) => {
  if (!time) return "";

  const [hours, minutes] = String(time).split(":");
  const hour = Number(hours);

  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;

  return `${String(displayHour).padStart(2, "0")}:${minutes} ${period}`;
};

export default function Show({
  selectedMovie,
  selectedTheatre,
  onBack,
  onContinue,
}) {
  const today = new Date();
  const todayString = getLocalDate(today);

  const lastDate = new Date(today);
  lastDate.setDate(lastDate.getDate() + 6);

  const maxDate = getLocalDate(lastDate);

  const [selectedDate, setSelectedDate] = useState(todayString);
  const [selectedTime, setSelectedTime] = useState("");
  const [selectedShow, setSelectedShow] = useState(null);

  const [shows, setShows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const movieTitle =
    typeof selectedMovie === "string"
      ? selectedMovie
      : selectedMovie?.title ||
        selectedMovie?.name ||
        selectedMovie?.movieName ||
        selectedMovie?.MovieName ||
        "";

  const movieId =
    typeof selectedMovie === "object" && selectedMovie
      ? selectedMovie?.MovieID ??
        selectedMovie?.movieId ??
        selectedMovie?.id ??
        selectedMovie?.movie_id ??
        null
      : null;

  const theatreName =
    selectedTheatre?.name ||
    selectedTheatre?.theatreName ||
    selectedTheatre?.TheatreName ||
    "Selected Theatre";

  const theatreId =
    selectedTheatre?.TheatreID ??
    selectedTheatre?.theatreId ??
    selectedTheatre?.id;

  const city =
    selectedTheatre?.city ||
    selectedTheatre?.City ||
    "";

  const dateObject = new Date(`${selectedDate}T00:00:00`);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    const fetchShows = async () => {
      if (!theatreId || !movieTitle || !selectedDate) {
        setShows([]);
        setError("Movie or theatre information is missing.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setShows([]);
      setSelectedTime("");
      setSelectedShow(null);

      try {
        const params = new URLSearchParams({
          theatre_id: String(theatreId),
          movie_name: movieTitle,
          date: selectedDate,
        });

        if (movieId !== null && movieId !== undefined) {
          params.set("movie_id", String(movieId));
        }

        const response = await authorizedFetch(
          `${API_URL}?${params.toString()}`,
          {
            method: "GET",
            signal: controller.signal,
          }
        );

        let result = {};

        try {
          result = await response.json();
        } catch {
          throw new Error("Invalid response received from server.");
        }

        if (!response.ok) {
          throw new Error(
            result.message ||
            result.detail ||
            "Unable to load show timings."
          );
        }

        if (result.success === false) {
          throw new Error(
            result.message ||
            "Unable to load show timings."
          );
        }

        const availableShows = Array.isArray(result)
          ? result
          : Array.isArray(result.shows)
          ? result.shows
          : Array.isArray(result.results)
          ? result.results
          : [];

        if (isActive) {
          setShows(availableShows);

          if (availableShows.length === 0) {
            setError(
              "No shows available for this movie, theatre and date. Please check Show Management."
            );
          }
        }
      } catch (err) {
        if (isActive && err.name !== "AbortError") {
          console.error("Shows API Error:", err);

          setShows([]);
          setError(
            err.message || "Unable to connect to AUREVIX server."
          );
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    fetchShows();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [theatreId, movieTitle, movieId, selectedDate]);

  const handleSelectShow = (show) => {
    setSelectedShow(show);
    setSelectedTime(show.ShowTime || show.show_time || show.time || "");
  };

  const continueBooking = () => {
    if (!selectedShow) {
      alert("Please select a show time first.");
      return;
    }

    const booking = {
      movie: selectedMovie,
      movieId: movieId,
      movieName: movieTitle,

      theatre: selectedTheatre,
      theatreId: theatreId,

      date: selectedDate,
      day: formatDate(dateObject),

      time: selectedTime,

      showId:
        selectedShow.ShowID ??
        selectedShow.show_id ??
        selectedShow.id,

      screenId:
        selectedShow.ScreenID ??
        selectedShow.screen_id,

      screenName:
        selectedShow.ScreenName ??
        selectedShow.screen_name ??
        "",

      ticketPrice:
        selectedShow.TicketPrice ??
        selectedShow.ticket_price ??
        0,
    };

    if (onContinue) {
      onContinue(booking);
    } else {
      alert("Show selected. Seat availability page will be connected next.");
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>

        <div style={styles.topBar}>
          <h2 style={styles.logo}>AUREVIX</h2>

          <button onClick={onBack} style={styles.backButton}>
            ← Back to Theatres
          </button>
        </div>

        <header style={styles.header}>
          <div style={styles.eyebrow}>
            AUREVIX • SHOW SELECTION
          </div>

          <h1 style={styles.heading}>
            Select Date & Show Time
          </h1>

          <p style={styles.subheading}>
            Choose your preferred show for the selected movie.
          </p>
        </header>

        <section style={styles.moviePanel}>
          <div style={styles.movieIcon}>▶</div>

          <div>
            <div style={styles.smallLabel}>
              SELECTED MOVIE
            </div>

            <h2 style={styles.movieName}>
              {movieTitle || "Selected Movie"}
            </h2>

            <p style={styles.theatreText}>
              {theatreName}
              {city ? ` • ${city}` : ""}
            </p>
          </div>
        </section>

        <section style={styles.section}>
          <div style={styles.sectionTitle}>
            01 / SELECT DATE
          </div>

          <input
            type="date"
            min={todayString}
            max={maxDate}
            value={selectedDate}
            onChange={(event) => {
              setSelectedDate(event.target.value);
              setSelectedTime("");
              setSelectedShow(null);
            }}
            style={styles.dateInput}
          />

          <div style={styles.dateCaption}>
            {formatDate(dateObject)}
          </div>
        </section>

        <section style={styles.section}>
          <div style={styles.sectionTitle}>
            02 / SELECT SHOW TIME
          </div>

          <p style={styles.helper}>
            Available shows for {theatreName}
          </p>

          {loading && (
            <p style={styles.statusText}>
              Loading show timings...
            </p>
          )}

          {!loading && error && (
            <p style={styles.errorText}>
              {error}
            </p>
          )}

          {!loading && shows.length > 0 && (
            <div style={styles.timeGrid}>
              {shows.map((show, index) => {
                const showId =
                  show.ShowID ??
                  show.show_id ??
                  show.id ??
                  index;

                const showTime =
                  show.ShowTime ||
                  show.show_time ||
                  show.time ||
                  "";

                const screenName =
                  show.ScreenName ||
                  show.screen_name ||
                  "Screen";

                const ticketPrice =
                  show.TicketPrice ??
                  show.ticket_price ??
                  0;

                const isSelected =
                  selectedShow &&
                  (selectedShow.ShowID ??
                    selectedShow.show_id ??
                    selectedShow.id) ===
                    (show.ShowID ??
                      show.show_id ??
                      show.id);

                return (
                  <button
                    key={showId}
                    onClick={() => handleSelectShow(show)}
                    style={{
                      ...styles.timeButton,
                      ...(isSelected
                        ? styles.timeButtonActive
                        : {}),
                    }}
                  >
                    <span>{formatTime(showTime)}</span>

                    <span style={styles.screenText}>
                      {screenName}
                    </span>

                    <span style={styles.priceText}>
                      ₹{ticketPrice}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {selectedShow && (
          <div style={styles.selectedSummary}>
            <div>
              <div style={styles.smallLabel}>
                YOUR SELECTED SHOW
              </div>

              <strong>
                {selectedDate} • {formatTime(selectedTime)}
              </strong>

              <p style={styles.summaryDetail}>
                {selectedShow.ScreenName ||
                  selectedShow.screen_name ||
                  "Screen"}
                {" • ₹"}
                {selectedShow.TicketPrice ??
                  selectedShow.ticket_price ??
                  0}
              </p>
            </div>

            <span style={styles.checkMark}>✓</span>
          </div>
        )}

        <button
          onClick={continueBooking}
          disabled={!selectedShow}
          style={{
            ...styles.continueButton,
            opacity: selectedShow ? 1 : 0.5,
            cursor: selectedShow ? "pointer" : "not-allowed",
          }}
        >
          Continue
          <span style={{ marginLeft: 8 }}>→</span>
        </button>

        <p style={styles.demoNote}>
          Show timings and ticket prices are fetched from the AUREVIX database.
        </p>

      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: BG,
    color: TEXT,
    padding: "30px 18px 60px",
    boxSizing: "border-box",
    fontFamily: "Arial, sans-serif",
  },

  container: {
    maxWidth: 900,
    margin: "0 auto",
  },

  topBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 15,
    paddingBottom: 18,
    borderBottom: "1px solid rgba(232,200,121,0.2)",
  },

  logo: {
    color: GOLD,
    letterSpacing: 4,
    fontSize: 25,
    fontWeight: 800,
    margin: 0,
    textShadow: "0 0 15px rgba(232,200,121,0.2)",
  },

  backButton: {
    background: "transparent",
    border: `1px solid ${GOLD}`,
    color: GOLD,
    borderRadius: 9,
    padding: "10px 16px",
    cursor: "pointer",
  },

  header: {
    textAlign: "center",
    margin: "32px 0",
  },

  eyebrow: {
    color: GOLD,
    letterSpacing: 3,
    fontSize: 11,
    fontWeight: 700,
  },

  heading: {
    color: GOLD,
    fontSize: "clamp(28px, 5vw, 42px)",
    margin: "12px 0 8px",
  },

  subheading: {
    color: MUTED,
    margin: 0,
    fontSize: 14,
  },

  moviePanel: {
    display: "flex",
    alignItems: "center",
    gap: 18,
    padding: 22,
    background: CARD,
    border: "1px solid rgba(232,200,121,0.25)",
    borderRadius: 15,
    marginBottom: 28,
  },

  movieIcon: {
    width: 54,
    height: 54,
    flexShrink: 0,
    display: "grid",
    placeItems: "center",
    background: "rgba(232,200,121,0.13)",
    color: GOLD,
    borderRadius: 12,
    fontSize: 22,
  },

  smallLabel: {
    color: GOLD,
    fontSize: 10,
    letterSpacing: 1.8,
    fontWeight: 700,
  },

  movieName: {
    margin: "6px 0",
    fontSize: 22,
  },

  theatreText: {
    color: MUTED,
    margin: 0,
    fontSize: 13,
  },

  section: {
    background: CARD,
    border: "1px solid rgba(232,200,121,0.16)",
    borderRadius: 15,
    padding: 22,
    marginBottom: 18,
  },

  sectionTitle: {
    color: GOLD,
    fontSize: 12,
    letterSpacing: 1.7,
    fontWeight: 700,
  },

  dateInput: {
    display: "block",
    marginTop: 16,
    width: "100%",
    maxWidth: 300,
    boxSizing: "border-box",
    background: BG,
    color: TEXT,
    border: "1px solid #46516A",
    borderRadius: 9,
    padding: 13,
    fontSize: 15,
  },

  dateCaption: {
    color: MUTED,
    marginTop: 10,
    fontSize: 13,
  },

  helper: {
    color: MUTED,
    fontSize: 13,
    margin: "10px 0 16px",
  },

  timeGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(125px, 1fr))",
    gap: 12,
  },

  timeButton: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 7,
    background: BG,
    color: TEXT,
    border: "1px solid #46516A",
    borderRadius: 9,
    padding: "14px 10px",
    cursor: "pointer",
    fontWeight: 600,
  },

  timeButtonActive: {
    background: GOLD,
    color: BG,
    borderColor: GOLD,
    boxShadow: "0 0 0 2px rgba(232,200,121,0.18)",
  },

  screenText: {
    fontSize: 11,
    fontWeight: 400,
  },

  priceText: {
    fontSize: 12,
    fontWeight: 700,
  },

  statusText: {
    color: GOLD,
    fontSize: 14,
    textAlign: "center",
    padding: 15,
  },

  errorText: {
    color: "#FF9999",
    fontSize: 14,
    textAlign: "center",
    padding: 15,
  },

  selectedSummary: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: "rgba(232,200,121,0.1)",
    border: "1px solid rgba(232,200,121,0.35)",
    borderRadius: 12,
    padding: 17,
    margin: "22px 0",
  },

  summaryDetail: {
    color: MUTED,
    fontSize: 12,
    margin: "7px 0 0",
  },

  checkMark: {
    color: GOLD,
    fontSize: 22,
  },

  continueButton: {
    width: "100%",
    background: GOLD,
    color: BG,
    border: 0,
    borderRadius: 10,
    padding: 16,
    fontWeight: 800,
    fontSize: 15,
    marginTop: 6,
  },

  demoNote: {
    textAlign: "center",
    color: MUTED,
    fontSize: 11,
    marginTop: 18,
  },
};
