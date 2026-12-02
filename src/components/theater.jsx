
import React, { useEffect, useState } from "react";

const GOLD = "#E8C879";
const BG = "#10182B";
const CARD = "#18233A";
const TEXT = "#F7F3E9";
const MUTED = "#B9C2D7";

const API_URL = "http://127.0.0.1:8000/api/theatres/";
const SELECT_API_URL = "http://127.0.0.1:8000/api/select-theatre/";
const REFRESH_API_URL = "http://127.0.0.1:8000/api/token/refresh/";

const cities = [
  "Anand",
  "Vadodara",
  "Ahmedabad",
  "Surat",
];

// AUTOMATIC JWT TOKEN REFRESH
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

  // FIRST REQUEST
  let response = await makeRequest(accessToken);

  // ACCESS TOKEN EXPIRED
  if (response.status === 401) {
    if (!refreshToken) {
      throw new Error("Session expired. Please login again.");
    }

    // REQUEST NEW ACCESS TOKEN
    const refreshResponse = await fetch(REFRESH_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        refresh: refreshToken,
      }),
    });

    let refreshData;

    try {
      refreshData = await refreshResponse.json();
    } catch {
      refreshData = {};
    }

    // REFRESH TOKEN ALSO INVALID OR EXPIRED
    if (!refreshResponse.ok || !refreshData.access) {
      localStorage.removeItem("aurevixAccessToken");
      localStorage.removeItem("aurevixAccess");
      localStorage.removeItem("aurevixRefreshToken");
      localStorage.removeItem("aurevixRefresh");
      localStorage.removeItem("aurevixUser");

      throw new Error("Session expired. Please login again.");
    }

    // SAVE NEW ACCESS TOKEN
    accessToken = refreshData.access;

    localStorage.setItem("aurevixAccessToken", accessToken);
    localStorage.setItem("aurevixAccess", accessToken);

    // RETRY ORIGINAL REQUEST
    response = await makeRequest(accessToken);
  }

  return response;
};

export default function Theater({
  selectedMovie,
  onBack,
  onSelectTheatre,
}) {
  const [selectedCity, setSelectedCity] = useState("Anand");
  const [theatres, setTheatres] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectingId, setSelectingId] = useState(null);
  const [selectError, setSelectError] = useState("");

  const movieTitle =
    typeof selectedMovie === "string"
      ? selectedMovie
      : selectedMovie?.title ||
        selectedMovie?.name ||
        selectedMovie?.movieName ||
        selectedMovie?.MovieName ||
        "";

  // FETCH THEATRES
  useEffect(() => {
    const controller = new AbortController();

    const fetchTheatres = async () => {
      setLoading(true);
      setError("");
      setTheatres([]);

      try {
        const response = await fetch(
          `${API_URL}?city=${encodeURIComponent(selectedCity)}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
            },
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Unable to fetch theatres."
          );
        }

        setTheatres(data.theatres || []);

      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Theatre API Error:", err);

          setError(
            err.message || "Unable to connect to server."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchTheatres();

    return () => controller.abort();
  }, [selectedCity]);

  // SELECT THEATRE AND SAVE IN DATABASE
  const chooseTheatre = async (theatre) => {
    const accessToken =
      localStorage.getItem("aurevixAccessToken") ||
      localStorage.getItem("aurevixAccess");

    if (!accessToken) {
      setSelectError("Please login first. Access token not found.");
      console.error("JWT Access Token is missing.");
      return;
    }

    if (!movieTitle) {
      setSelectError(
        "Movie information is missing. Please select a movie again."
      );

      console.error("Selected movie:", selectedMovie);
      return;
    }

    setSelectingId(theatre.TheatreID);
    setSelectError("");

    try {
      const requestBody = {
        TheatreID: theatre.TheatreID,
        MovieName: movieTitle,
      };

      console.log("Sending Theatre Selection:", requestBody);

      // AUTOMATIC TOKEN REFRESH REQUEST
      const response = await authorizedFetch(SELECT_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();

      console.log("Theatre API Status:", response.status);
      console.log("Theatre API Response:", data);

      if (!response.ok || !data.success) {
        throw new Error(
          data.error ||
          data.message ||
          data.detail ||
          "Unable to save theatre selection."
        );
      }

      console.log("Theatre selection saved successfully!");

      onSelectTheatre?.({
        id: theatre.TheatreID,
        TheatreID: theatre.TheatreID,
        name: theatre.TheatreName,
        theatreName: theatre.TheatreName,
        city: theatre.City,
        address: theatre.Address,
        phone: theatre.Phone,
        movieName: movieTitle,
        selectionId: data.selection?.SelectionID,
      });

    } catch (err) {
      console.error("Theatre Selection Error:", err);

      setSelectError(
        err.message || "Something went wrong. Please try again."
      );
    } finally {
      setSelectingId(null);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>

        <div style={styles.topBar}>
          <h2 style={styles.logo}>AUREVIX</h2>

          <button onClick={onBack} style={styles.backButton}>
            ← Back
          </button>
        </div>

        <div style={styles.header}>
          <div style={styles.eyebrow}>
            AUREVIX • BOOK YOUR EXPERIENCE
          </div>

          <h1 style={styles.heading}>
            Choose Your Theatre
          </h1>

          <p style={styles.subheading}>
            Select a cinema for{" "}
            <strong style={{ color: GOLD }}>
              {movieTitle || "Selected Movie"}
            </strong>
          </p>
        </div>

        <div style={styles.cityPanel}>
          <div style={styles.sectionLabel}>
            SELECT CITY
          </div>

          <div style={styles.cityRow}>
            {cities.map((city) => (
              <button
                key={city}
                onClick={() => {
                  setSelectedCity(city);
                  setSelectError("");
                }}
                style={{
                  ...styles.cityButton,
                  ...(selectedCity === city
                    ? styles.cityButtonActive
                    : {}),
                }}
              >
                {city}
              </button>
            ))}
          </div>
        </div>

        <div style={styles.sectionHeader}>
          <div>
            <div style={styles.sectionLabel}>
              AVAILABLE CINEMAS
            </div>

            <h2 style={styles.cityHeading}>
              {selectedCity}
            </h2>
          </div>

          <span style={styles.count}>
            {theatres.length} THEATRES
          </span>
        </div>

        {loading && (
          <p style={styles.message}>
            Loading theatres...
          </p>
        )}

        {!loading && error && (
          <p style={styles.error}>
            {error}
          </p>
        )}

        {selectError && (
          <p style={styles.error}>
            {selectError}
          </p>
        )}

        {!loading && !error && (
          <>
            {theatres.length > 0 ? (
              <div style={styles.theatreGrid}>
                {theatres.map((theatre) => (
                  <div
                    key={theatre.TheatreID}
                    style={styles.theatreCard}
                  >
                    <div style={styles.cinemaIcon}>
                      ▣
                    </div>

                    <div style={{ flex: 1 }}>
                      <h3 style={styles.theatreName}>
                        {theatre.TheatreName}
                      </h3>

                      <p style={styles.theatreCity}>
                        {theatre.City}
                      </p>
                    </div>

                    <button
                      onClick={() => chooseTheatre(theatre)}
                      disabled={selectingId !== null}
                      style={{
                        ...styles.selectButton,
                        opacity:
                          selectingId !== null &&
                          selectingId !== theatre.TheatreID
                            ? 0.6
                            : 1,
                        cursor:
                          selectingId !== null
                            ? "not-allowed"
                            : "pointer",
                      }}
                    >
                      {selectingId === theatre.TheatreID
                        ? "Saving..."
                        : "Select Theatre"}

                      {selectingId !== theatre.TheatreID && (
                        <span style={{ marginLeft: 7 }}>
                          →
                        </span>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p style={styles.message}>
                No theatres available in {selectedCity}.
              </p>
            )}
          </>
        )}

        <p style={styles.note}>
          Show dates and timings will appear on the
          next page after you select a theatre.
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
    padding: "32px 18px 60px",
    boxSizing: "border-box",
    fontFamily: "Arial, sans-serif",
  },

  container: {
    maxWidth: 1100,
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
    padding: "10px 17px",
    cursor: "pointer",
    fontSize: 14,
  },

  header: {
    textAlign: "center",
    margin: "34px 0 30px",
  },

  eyebrow: {
    color: GOLD,
    letterSpacing: 3,
    fontSize: 11,
    fontWeight: 700,
  },

  heading: {
    color: GOLD,
    fontSize: "clamp(30px, 5vw, 46px)",
    margin: "12px 0 8px",
  },

  subheading: {
    color: MUTED,
    margin: 0,
    fontSize: 15,
  },

  cityPanel: {
    background: CARD,
    border: "1px solid rgba(232,200,121,0.2)",
    borderRadius: 16,
    padding: 22,
    marginBottom: 34,
  },

  sectionLabel: {
    color: GOLD,
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: 700,
  },

  cityRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 15,
  },

  cityButton: {
    background: BG,
    color: TEXT,
    border: "1px solid #39445B",
    borderRadius: 9,
    padding: "11px 20px",
    cursor: "pointer",
  },

  cityButtonActive: {
    background: GOLD,
    color: BG,
    borderColor: GOLD,
    fontWeight: 700,
  },

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "end",
    gap: 12,
    marginBottom: 16,
  },

  cityHeading: {
    margin: "7px 0 0",
    fontSize: 25,
    color: GOLD,
  },

  count: {
    color: MUTED,
    fontSize: 11,
    letterSpacing: 1,
  },

  theatreGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(260px, 1fr))",
    gap: 15,
  },

  theatreCard: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 14,
    background: CARD,
    border: "1px solid rgba(232,200,121,0.18)",
    borderRadius: 14,
    padding: 20,
  },

  cinemaIcon: {
    width: 42,
    height: 42,
    display: "grid",
    placeItems: "center",
    color: GOLD,
    background: "rgba(232,200,121,0.12)",
    borderRadius: 10,
    fontSize: 22,
  },

  theatreName: {
    margin: 0,
    fontSize: 18,
    color: GOLD,
  },

  theatreCity: {
    color: MUTED,
    margin: "6px 0 0",
    fontSize: 13,
  },

  selectButton: {
    width: "100%",
    background: GOLD,
    color: BG,
    border: 0,
    borderRadius: 9,
    padding: "12px 14px",
    fontWeight: 700,
    cursor: "pointer",
  },

  message: {
    color: MUTED,
    textAlign: "center",
    padding: 25,
  },

  error: {
    color: "#FF8B8B",
    textAlign: "center",
    padding: 20,
  },

  note: {
    color: MUTED,
    textAlign: "center",
    fontSize: 13,
    marginTop: 28,
  },
};
