
import React, { useState, useEffect } from "react";

const GOLD = "#E8C879";
const BG = "#10182B";
const CARD = "#18233A";
const TEXT = "#F7F3E9";
const MUTED = "#B9C2D7";

const API_URL = "http://127.0.0.1:8000/api";
const REFRESH_API_URL = `${API_URL}/token/refresh/`;

// ==========================================
// SAFE JSON RESPONSE
// ==========================================

const readJsonResponse = async (response) => {
  const responseText = await response.text();

  try {
    return JSON.parse(responseText);
  } catch {
    throw new Error(
      `Server returned HTML instead of JSON. HTTP Status: ${response.status}. Please check the Django API URL.`
    );
  }
};

// ==========================================
// AUTOMATIC JWT TOKEN REFRESH
// ==========================================

const authorizedFetch = async (url, options = {}) => {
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

  let response = await makeRequest(accessToken);

  if (response.status === 401) {
    if (!refreshToken) {
      throw new Error("Session expired. Please login again.");
    }

    try {
      const refreshResponse = await fetch(REFRESH_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          refresh: refreshToken,
        }),
      });

      const refreshData = await readJsonResponse(refreshResponse);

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
};

// ==========================================
// SEAT COMPONENT
// ==========================================

function Seat({ selectedBooking, onBack, onContinue }) {
  const [seats, setSeats] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [continuing, setContinuing] = useState(false);
  const [error, setError] = useState("");

  // ==========================================
  // GET SHOW ID
  // ==========================================

  const showId =
    selectedBooking?.show?.ShowID ||
    selectedBooking?.show?.id ||
    selectedBooking?.ShowID ||
    selectedBooking?.showId ||
    selectedBooking?.show_id;

  // DEBUGGING
  console.log("SELECTED BOOKING:", selectedBooking);
  console.log("SHOW ID:", showId);

  // ==========================================
  // FETCH SEATS FROM DJANGO
  // ==========================================

  useEffect(() => {
    if (!showId) {
      setError("Show ID not found. Please select a show again.");
      setLoading(false);
      console.error("SHOW ID IS MISSING:", selectedBooking);
      return;
    }

    const controller = new AbortController();
    let isActive = true;

    const fetchSeats = async () => {
      try {
        setLoading(true);
        setError("");
        setSelectedSeats([]);

        const seatsApiUrl =
          `${API_URL}/seats/?show_id=${encodeURIComponent(showId)}`;

        console.log("SEATS API URL:", seatsApiUrl);

        const response = await authorizedFetch(seatsApiUrl, {
          method: "GET",
          signal: controller.signal,
        });

        const result = await readJsonResponse(response);

        console.log("SEATS API RESPONSE:", result);

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || `Unable to fetch seats. HTTP ${response.status}`
          );
        }

        if (isActive) {
          setSeats(Array.isArray(result.seats) ? result.seats : []);
        }
      } catch (err) {
        if (err.name !== "AbortError" && isActive) {
          console.error("Fetch seats error:", err);

          setError(
            err.message || "Server connection failed."
          );
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    fetchSeats();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [showId]);

  // ==========================================
  // SELECT / UNSELECT SEATS
  // ==========================================

  const toggleSeat = (seat) => {
    if (seat.IsBooked || continuing) return;

    setSelectedSeats((previous) =>
      previous.some(
        (item) => item.SeatID === seat.SeatID
      )
        ? previous.filter(
            (item) => item.SeatID !== seat.SeatID
          )
        : [...previous, seat]
    );
  };

  // ==========================================
  // TOTAL AMOUNT
  // ==========================================

  const totalAmount = selectedSeats.reduce(
    (total, seat) => total + Number(seat.Price || 0),
    0
  );

  // ==========================================
  // CONTINUE TO BOOKING
  // ==========================================

  const handleContinue = async () => {
    if (loading || error || continuing) return;

    if (selectedSeats.length === 0) {
      alert("Please select at least one seat.");
      return;
    }

    if (!showId) {
      alert("Show ID is missing. Please select the show again.");
      return;
    }

    if (typeof onContinue !== "function") {
      alert("Booking function is not connected. Please check App.jsx.");
      return;
    }

    const bookingData = {
      ...selectedBooking,

      ShowID: showId,

      seats: selectedSeats.map(
        (seat) => seat.SeatNumber
      ),

      seatIds: selectedSeats.map(
        (seat) => seat.SeatID
      ),

      selectedSeats: selectedSeats,

      totalAmount: totalAmount,
    };

    console.log("Selected booking data:", bookingData);

    try {
      setContinuing(true);

      await onContinue(bookingData);

    } catch (err) {
      console.error("Continue booking error:", err);

      alert(
        err.message || "Unable to continue booking."
      );

    } finally {
      setContinuing(false);
    }
  };

  // ==========================================
  // SEAT DESIGN
  // ==========================================

  const seatStyle = (seat) => {
    const isSelected = selectedSeats.some(
      (item) => item.SeatID === seat.SeatID
    );

    return {
      width: "38px",
      height: "36px",

      borderRadius: "8px 8px 4px 4px",

      border: isSelected
        ? `2px solid ${GOLD}`
        : seat.IsBooked
        ? "1px solid #626A78"
        : "1px solid #36B77A",

      background: isSelected
        ? GOLD
        : seat.IsBooked
        ? "#555D6B"
        : "transparent",

      color: isSelected
        ? BG
        : seat.IsBooked
        ? "#D0D3D8"
        : "#54D99A",

      cursor:
        seat.IsBooked || continuing
          ? "not-allowed"
          : "pointer",

      fontWeight: "bold",
      fontSize: "11px",
      transition: "0.2s",
    };
  };

  // ==========================================
  // GROUP SEATS BY ROW
  // ==========================================

  const seatRows = "ABCDEFGHIJ".split("");

  const continueDisabled =
    loading ||
    !!error ||
    continuing ||
    seats.length === 0;

  // ==========================================
  // UI
  // ==========================================

  return (
    <div
      style={{
        minHeight: "100vh",
        background: BG,
        color: TEXT,
        padding: "30px 20px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: "950px", margin: "auto" }}>

        {/* TOP BAR */}

        <div style={styles.topBar}>
          <h2 style={styles.logo}>AUREVIX</h2>

          <button
            onClick={onBack}
            style={styles.backButton}
          >
            ← Back
          </button>
        </div>

        {/* HEADING */}

        <h1
          style={{
            color: GOLD,
            textAlign: "center",
            fontSize: "32px",
            marginBottom: "8px",
          }}
        >
          Select Your Seats
        </h1>

        <p
          style={{
            color: MUTED,
            textAlign: "center",
          }}
        >
          Choose your preferred seats for the movie
        </p>

        {/* BOOKING DETAILS */}

        <div style={styles.detailsCard}>
          <h3
            style={{
              color: GOLD,
              marginTop: 0,
            }}
          >
            Booking Details
          </h3>

          <div>
            <strong>Movie:</strong>{" "}
            {selectedBooking?.movie?.title ||
              selectedBooking?.movie ||
              "Selected Movie"}
          </div>

          <div>
            <strong>Theatre:</strong>{" "}
            {selectedBooking?.theatre?.name ||
              selectedBooking?.theatre ||
              "Selected Theatre"}
          </div>

          <div>
            <strong>City:</strong>{" "}
            {selectedBooking?.theatre?.city || "—"}
          </div>

          <div>
            <strong>Date:</strong>{" "}
            {selectedBooking?.date || "—"}
          </div>

          <div>
            <strong>Day:</strong>{" "}
            {selectedBooking?.day || "—"}
          </div>

          <div>
            <strong>Show Time:</strong>{" "}
            {selectedBooking?.time || "—"}
          </div>
        </div>

        {/* SEAT LAYOUT */}

        <div style={styles.seatCard}>

          <div
            style={{
              textAlign: "center",
              marginBottom: "35px",
            }}
          >
            <div
              style={{
                width: "75%",
                maxWidth: "550px",
                height: "7px",
                background: GOLD,
                borderRadius: "50%",
                margin: "auto",
                boxShadow: `0 5px 18px ${GOLD}55`,
              }}
            />

            <p
              style={{
                color: MUTED,
                fontSize: "12px",
                letterSpacing: "4px",
                marginTop: "14px",
              }}
            >
              SCREEN THIS SIDE
            </p>
          </div>

          {loading ? (
            <p
              style={{
                textAlign: "center",
                color: GOLD,
              }}
            >
              Loading seats from server...
            </p>
          ) : error ? (
            <p
              style={{
                textAlign: "center",
                color: "#FF7777",
              }}
            >
              {error}
            </p>
          ) : seats.length === 0 ? (
            <p
              style={{
                textAlign: "center",
                color: "#FF7777",
              }}
            >
              No seats found for this show.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <div style={{ minWidth: "460px" }}>
                {seatRows.map((row) => {
                  const rowSeats = seats
                    .filter((seat) =>
                      String(seat.SeatNumber || "").startsWith(row)
                    )
                    .sort(
                      (a, b) =>
                        Number(
                          String(a.SeatNumber).slice(1)
                        ) -
                        Number(
                          String(b.SeatNumber).slice(1)
                        )
                    );

                  if (rowSeats.length === 0) return null;

                  return (
                    <div
                      key={row}
                      style={{
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        gap: "10px",
                        marginBottom: "14px",
                      }}
                    >
                      <strong
                        style={{
                          width: "18px",
                          color: GOLD,
                        }}
                      >
                        {row}
                      </strong>

                      <div
                        style={{
                          display: "flex",
                          gap: "7px",
                        }}
                      >
                        {rowSeats.map((seat) => (
                          <button
                            key={seat.SeatID}
                            onClick={() => toggleSeat(seat)}
                            disabled={
                              seat.IsBooked || continuing
                            }
                            style={seatStyle(seat)}
                            title={
                              seat.IsBooked
                                ? "Already Booked"
                                : `${seat.SeatNumber} - ₹${seat.Price}`
                            }
                          >
                            {String(seat.SeatNumber).slice(1)}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* LEGEND */}

          <div style={styles.legend}>
            <div style={styles.legendItem}>
              <span style={styles.availableBox} />
              <span>Available</span>
            </div>

            <div style={styles.legendItem}>
              <span style={styles.selectedBox} />
              <span>Selected</span>
            </div>

            <div style={styles.legendItem}>
              <span style={styles.bookedBox} />
              <span>Booked</span>
            </div>
          </div>
        </div>

        {/* SEAT SUMMARY */}

        <div style={styles.summaryCard}>
          <h3
            style={{
              color: GOLD,
              marginTop: 0,
            }}
          >
            Seat Summary
          </h3>

          <p style={{ color: MUTED }}>
            Selected Seats:{" "}
            <strong style={{ color: TEXT }}>
              {selectedSeats.length > 0
                ? selectedSeats
                    .map((seat) => seat.SeatNumber)
                    .join(", ")
                : "No seats selected"}
            </strong>
          </p>

          <p style={{ color: MUTED }}>
            Total Seats:{" "}
            <strong style={{ color: TEXT }}>
              {selectedSeats.length}
            </strong>
          </p>

          <p style={{ color: MUTED }}>
            Total Amount:{" "}
            <strong
              style={{
                color: GOLD,
                fontSize: "23px",
              }}
            >
              ₹{totalAmount.toFixed(2)}
            </strong>
          </p>

          <button
            onClick={handleContinue}
            disabled={continueDisabled}
            style={{
              width: "100%",
              padding: "15px",
              background: GOLD,
              color: BG,
              border: "none",
              borderRadius: "9px",
              fontWeight: "bold",
              fontSize: "16px",
              cursor: continueDisabled
                ? "not-allowed"
                : "pointer",
              marginTop: "10px",
              opacity: continueDisabled ? 0.5 : 1,
            }}
          >
            {loading
              ? "Loading Seats..."
              : continuing
              ? "Please Wait..."
              : error
              ? "Seats Not Loaded"
              : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// STYLES
// ==========================================

const styles = {
  topBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 15,
    paddingBottom: 18,
    marginBottom: 25,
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
    color: GOLD,
    border: `1px solid ${GOLD}`,
    padding: "10px 20px",
    borderRadius: "8px",
    cursor: "pointer",
  },

  detailsCard: {
    background: CARD,
    borderRadius: "14px",
    padding: "20px",
    marginTop: "25px",
    marginBottom: "25px",
    lineHeight: "1.9",
  },

  seatCard: {
    background: CARD,
    borderRadius: "16px",
    padding: "25px 12px",
    overflowX: "auto",
  },

  legend: {
    display: "flex",
    justifyContent: "center",
    gap: "20px",
    flexWrap: "wrap",
    marginTop: "35px",
    color: MUTED,
    fontSize: "12px",
  },

  legendItem: {
    display: "flex",
    gap: "7px",
    alignItems: "center",
  },

  availableBox: {
    width: 14,
    height: 14,
    background: "transparent",
    border: "1px solid #36B77A",
    borderRadius: 4,
  },

  selectedBox: {
    width: 14,
    height: 14,
    background: GOLD,
    borderRadius: 4,
  },

  bookedBox: {
    width: 14,
    height: 14,
    background: "#555D6B",
    borderRadius: 4,
  },

  summaryCard: {
    background: CARD,
    borderRadius: "14px",
    padding: "22px",
    marginTop: "25px",
  },
};

export default Seat;
