
import React, { useState, useEffect } from "react";

import Home from "./components/home";
import Details from "./components/details";
import Theater from "./components/theater";
import Show from "./components/show";
import Seat from "./components/seat";
import Payment from "./components/payment";
import PinCode from "./components/PinCode";
import Confirmation from "./components/confirmation";
import Ticket from "./components/ticket";
import Profile from "./components/profile";
import MovieManagement from "./components/movie-management";

// API URL
const API_URL = "http://10.45.54.116:8000/api";
const REFRESH_API_URL = `${API_URL}/token/refresh/`;

const FRONTEND_URL = "http://10.45.54.116:5173";

// ==========================================
// PUBLIC TICKET TOKEN FROM URL
// ==========================================

const getPublicTicketToken = () => {
  const match = window.location.pathname.match(/^\/ticket\/(.+)\/?$/);

  if (!match) return null;

  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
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

  let response;

  try {
    response = await makeRequest(accessToken);
  } catch (error) {
    console.error("API connection failed:", url, error);

    throw new Error(
      `Backend connection failed. Please check Django server: ${url}`
    );
  }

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
};

// ==========================================
// APP
// ==========================================

function App() {
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedTheatre, setSelectedTheatre] = useState(null);
  const [selectedShow, setSelectedShow] = useState(null);

  const [pendingPayment, setPendingPayment] = useState(null);

  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [bookingId, setBookingId] = useState("");

  const [currentPage, setCurrentPage] = useState(() =>
    getPublicTicketToken() ? "public-ticket" : "home"
  );

  const [pendingPage, setPendingPage] = useState(null);
  const [processing, setProcessing] = useState(false);

  // PUBLIC TICKET STATES
  const [publicTicketToken] = useState(getPublicTicketToken);
  const [publicTicket, setPublicTicket] = useState(null);
  const [publicTicketLoading, setPublicTicketLoading] = useState(false);
  const [publicTicketError, setPublicTicketError] = useState("");

  // QR LINK STATE
  const [ticketUrl, setTicketUrl] = useState("");

  // RESTORE LOGGED-IN USER
  const [authUser, setAuthUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("aurevixUser");

      const token =
        localStorage.getItem("aurevixAccessToken") ||
        localStorage.getItem("aurevixAccess");

      return savedUser && token
        ? JSON.parse(savedUser)
        : null;
    } catch (error) {
      console.error("Could not restore login:", error);
      localStorage.removeItem("aurevixUser");
      return null;
    }
  });

  // AUTHENTICATION CHECK
  const isAuthenticated = Boolean(
    authUser &&
    (
      localStorage.getItem("aurevixAccessToken") ||
      localStorage.getItem("aurevixAccess")
    )
  );

  // ADMIN ROLE CHECK
  const userRole = String(
    authUser?.Role ||
    authUser?.role ||
    authUser?.UserRole ||
    authUser?.userRole ||
    ""
  ).trim().toLowerCase();

  const isAdmin = isAuthenticated && userRole === "admin";

  // ==========================================
  // PREVENT UNAUTHORIZED MOVIE MANAGEMENT ACCESS
  // ==========================================

  useEffect(() => {
    if (currentPage === "movie-management" && !isAdmin) {
      setCurrentPage("home");
    }
  }, [currentPage, isAdmin]);

  // ==========================================
  // LOAD PUBLIC TICKET AFTER QR SCAN
  // ==========================================

  useEffect(() => {
    if (!publicTicketToken) return;

    const loadPublicTicket = async () => {
      try {
        setPublicTicketLoading(true);
        setPublicTicketError("");

        const response = await fetch(
          `${API_URL}/public-ticket/${encodeURIComponent(publicTicketToken)}/`
        );

        const result = await response.json();

        if (!response.ok || !result.success || !result.booking) {
          throw new Error(
            result.message || "Unable to load ticket."
          );
        }

        setPublicTicket(result.booking);
        setCurrentPage("public-ticket");
      } catch (error) {
        console.error("Public ticket error:", error);

        setPublicTicketError(
          error.message || "Ticket could not be opened."
        );
      } finally {
        setPublicTicketLoading(false);
      }
    };

    loadPublicTicket();
  }, [publicTicketToken]);

  // ==========================================
  // LOGIN SUCCESS
  // ==========================================

  const handleAuthSuccess = (user) => {
    if (!user) return;

    setAuthUser(user);

    try {
      localStorage.setItem(
        "aurevixUser",
        JSON.stringify(user)
      );
    } catch (error) {
      console.error("Could not save login:", error);
    }

    if (pendingPage) {
      setCurrentPage(pendingPage);
      setPendingPage(null);
    }
  };

  // ==========================================
  // PROFILE USER UPDATE
  // ==========================================

  const handleProfileUpdate = (updatedUser) => {
    if (!updatedUser) return;

    setAuthUser(updatedUser);

    try {
      localStorage.setItem(
        "aurevixUser",
        JSON.stringify(updatedUser)
      );
    } catch (error) {
      console.error("Could not update profile:", error);
    }
  };

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {
    setAuthUser(null);

    localStorage.removeItem("aurevixAccessToken");
    localStorage.removeItem("aurevixAccess");
    localStorage.removeItem("aurevixRefreshToken");
    localStorage.removeItem("aurevixRefresh");
    localStorage.removeItem("aurevixUser");

    setPendingPage(null);
    setCurrentPage("home");

    setSelectedItem(null);
    setSelectedTheatre(null);
    setSelectedShow(null);

    setPendingPayment(null);
    setConfirmedBooking(null);
    setBookingId("");
    setTicketUrl("");
  };

  // ==========================================
  // LOGIN REQUIRED CHECK
  // ==========================================

  const requireLogin = (page) => {
    if (!isAuthenticated) {
      setPendingPage(page);
      setCurrentPage("home");

      alert("Please login first to continue.");

      return false;
    }

    setCurrentPage(page);
    return true;
  };

  // ==========================================
  // SELECT MOVIE
  // ==========================================

  const handleSelectMovie = (item) => {
    setSelectedItem(item);

    setSelectedTheatre(null);
    setSelectedShow(null);

    setPendingPayment(null);
    setConfirmedBooking(null);
    setBookingId("");
    setTicketUrl("");

    setPendingPage(null);

    setCurrentPage("details");
  };

  // ==========================================
  // BOOK NOW
  // ==========================================

  const handleBookNow = (item) => {
    setSelectedItem(item || selectedItem);

    setSelectedTheatre(null);
    setSelectedShow(null);

    setPendingPayment(null);

    if (!isAuthenticated) {
      setPendingPage("theater");
      setCurrentPage("home");

      alert("Please login first to book your movie ticket.");
      return;
    }

    setCurrentPage("theater");
  };

  // ==========================================
  // SELECT THEATRE
  // ==========================================

  const handleSelectTheatre = (theatre) => {
    if (!isAuthenticated) {
      requireLogin("theater");
      return;
    }

    setSelectedTheatre(theatre);
    setCurrentPage("show");
  };

  // ==========================================
  // SELECT SHOW
  // ==========================================

  const handleShowContinue = (booking) => {
    if (!isAuthenticated) {
      setPendingPage("seat");
      setCurrentPage("home");

      alert("Please login before selecting seats.");
      return;
    }

    setSelectedShow(booking);
    setCurrentPage("seat");
  };

  // ==========================================
  // CREATE BOOKING IN DATABASE
  // ==========================================

  const handleSeatContinue = async (booking) => {
    if (!isAuthenticated) {
      requireLogin("seat");
      return;
    }

    if (processing) return;

    try {
      setProcessing(true);

      console.log("Booking request data:", booking);
      console.log("Booking API:", `${API_URL}/create-booking/`);

      if (!booking?.ShowID || !booking?.seatIds?.length) {
        throw new Error(
          "ShowID or selected Seat IDs are missing."
        );
      }

      const response = await authorizedFetch(
        `${API_URL}/create-booking/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ShowID: booking.ShowID,
            seatIds: booking.seatIds,
          }),
        }
      );

      const result = await response.json();

      console.log("Create booking response:", result);

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Booking creation failed."
        );
      }

      const databaseBooking = result.booking;

      if (!databaseBooking) {
        throw new Error("Booking data was not returned by the server.");
      }

      const updatedBooking = {
        ...booking,

        BookingID: databaseBooking.BookingID,
        bookingId: databaseBooking.BookingID,

        UserID: databaseBooking.UserID,
        ShowID: databaseBooking.ShowID,

        totalAmount: Number(databaseBooking.TotalAmount),

        BookingStatus: databaseBooking.BookingStatus,
        PaymentStatus: databaseBooking.PaymentStatus,

        seats: (databaseBooking.Seats || []).map(
          (seat) => seat.SeatNumber
        ),

        seatIds: (databaseBooking.Seats || []).map(
          (seat) => seat.SeatID
        ),

        databaseBooking: databaseBooking,
      };

      setSelectedShow(updatedBooking);
      setCurrentPage("payment");

    } catch (error) {
      console.error("Create booking error:", error);

      alert(error.message || "Unable to create booking.");
    } finally {
      setProcessing(false);
    }
  };

  // ==========================================
  // CREATE PAYMENT IN DATABASE
  // ==========================================

  const handlePayment = async (paymentDetails) => {
    if (!isAuthenticated) {
      requireLogin("payment");
      return;
    }

    if (processing) return;

    try {
      setProcessing(true);

      const currentBooking =
        paymentDetails?.BookingID ||
        paymentDetails?.bookingId;

      if (!currentBooking) {
        throw new Error(
          "Database BookingID not found. Please select seats again."
        );
      }

      const response = await authorizedFetch(
        `${API_URL}/create-payment/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            BookingID: currentBooking,
            PaymentMethod: paymentDetails.paymentMethod,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Payment creation failed."
        );
      }

      const databasePayment = result.payment;

      const updatedPayment = {
        ...paymentDetails,

        PaymentID: databasePayment.PaymentID,
        TransactionID: databasePayment.TransactionID,
        PaymentMethod: databasePayment.PaymentMethod,
        Amount: databasePayment.Amount,
        PaymentStatus: databasePayment.PaymentStatus,
        BookingID: databasePayment.BookingID,
      };

      setPendingPayment(updatedPayment);
      setCurrentPage("pincode");

    } catch (error) {
      console.error("Create payment error:", error);
      alert(error.message || "Unable to create payment.");
    } finally {
      setProcessing(false);
    }
  };

  // ==========================================
  // VERIFY PAYMENT IN DATABASE
  // ==========================================

  const handlePaymentSuccess = async (verifiedDetails) => {
    if (!isAuthenticated) {
      requireLogin("payment");
      return;
    }

    if (processing) return;

    try {
      setProcessing(true);

      const paymentId =
        verifiedDetails?.PaymentID ||
        pendingPayment?.PaymentID;

      if (!paymentId) {
        throw new Error(
          "PaymentID not found. Please try payment again."
        );
      }

      const response = await authorizedFetch(
        `${API_URL}/verify-payment/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            PaymentID: paymentId,
            DemoResult: "success",
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Payment verification failed."
        );
      }

      const databaseBooking = result.booking;
      const databasePayment = result.payment;

      const newBooking = {
        ...selectedShow,
        ...pendingPayment,
        ...verifiedDetails,

        BookingID: databaseBooking.BookingID,
        bookingId: databaseBooking.BookingID,

        PaymentID: databasePayment.PaymentID,
        TransactionID: databasePayment.TransactionID,
        PaymentMethod: databasePayment.PaymentMethod,

        totalAmount: Number(databasePayment.Amount),

        paymentStatus: databasePayment.PaymentStatus,
        PaymentStatus: databaseBooking.PaymentStatus,
        BookingStatus: databaseBooking.BookingStatus,

        paymentVerified: true,
      };

      const newBookingId = String(databaseBooking.BookingID);

      setConfirmedBooking(newBooking);
      setBookingId(newBookingId);

      // ==========================================
      // CREATE SECURE PUBLIC TICKET LINK
      // ==========================================

      let generatedTicketUrl = "";

      try {
        const ticketLinkResponse = await authorizedFetch(
          `${API_URL}/create-ticket-link/`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              BookingID: databaseBooking.BookingID,
            }),
          }
        );

        const ticketLinkResult = await ticketLinkResponse.json();

        if (
          !ticketLinkResponse.ok ||
          !ticketLinkResult.success ||
          !ticketLinkResult.ticketToken
        ) {
          throw new Error(
            ticketLinkResult.message ||
            "Ticket link creation failed."
          );
        }

        generatedTicketUrl =
          `${FRONTEND_URL}/ticket/${encodeURIComponent(ticketLinkResult.ticketToken)}`;

        setTicketUrl(generatedTicketUrl);

      } catch (ticketError) {
        console.error("Ticket link error:", ticketError);

        alert(
          "Payment successful, but QR ticket link could not be created. Please check the ticket API."
        );
      }

      // ==========================================
      // MOVIE NAME
      // ==========================================

      const movieName =
        newBooking?.movie?.title ||
        newBooking?.movie?.name ||
        newBooking?.movie ||
        "Selected Movie";

      // ==========================================
      // THEATRE NAME
      // ==========================================

      const theatreName =
        newBooking?.theatre?.name ||
        newBooking?.theatre ||
        "Selected Theatre";

      // ==========================================
      // SAVE BOOKING HISTORY
      // ==========================================

      const savedBooking = {
        ...newBooking,

        bookingId: newBookingId,
        movieName,
        theatreName,
        ticketUrl: generatedTicketUrl,
      };

      try {
        const oldBookings = JSON.parse(
          localStorage.getItem("aurevixBookings") || "[]"
        );

        localStorage.setItem(
          "aurevixBookings",
          JSON.stringify([
            savedBooking,
            ...oldBookings,
          ])
        );

      } catch (error) {
        console.error("Could not save booking:", error);
      }

      setPendingPayment(null);
      setCurrentPage("confirmation");

    } catch (error) {
      console.error("Payment verification error:", error);

      alert(error.message || "Payment verification failed.");
    } finally {
      setProcessing(false);
    }
  };

  // ==========================================
  // BACK TO HOME
  // ==========================================

  const handleGoHome = () => {
    setSelectedItem(null);
    setSelectedTheatre(null);
    setSelectedShow(null);

    setPendingPayment(null);
    setConfirmedBooking(null);

    setBookingId("");
    setTicketUrl("");
    setPendingPage(null);

    setCurrentPage("home");
  };

  // ==========================================
  // PUBLIC TICKET PAGE - NO LOGIN REQUIRED
  // ==========================================

  if (currentPage === "public-ticket") {
    if (publicTicketLoading) {
      return (
        <div
          style={{
            minHeight: "100vh",
            background: "#10182B",
            color: "#E8C879",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            fontFamily: "Arial",
          }}
        >
          Loading your AUREVIX ticket...
        </div>
      );
    }

    if (publicTicketError) {
      return (
        <div
          style={{
            minHeight: "100vh",
            background: "#10182B",
            color: "#F7F3E9",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            padding: "25px",
            textAlign: "center",
            fontFamily: "Arial",
          }}
        >
          <h2 style={{ color: "#E8C879" }}>AUREVIX</h2>
          <h3>Ticket could not be opened</h3>
          <p>{publicTicketError}</p>
        </div>
      );
    }

    if (publicTicket) {
      return (
        <Ticket
          booking={publicTicket}
          bookingId={publicTicket.BookingID}
          showQR={false}
          onBack={null}
          onHome={null}
        />
      );
    }

    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#10182B",
          color: "#E8C879",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          fontFamily: "Arial",
        }}
      >
        Loading your AUREVIX ticket...
      </div>
    );
  }

  // ==========================================
  // NORMAL WEBSITE UI
  // ==========================================

  return (
    <>
      {/* NAVIGATION BUTTONS */}

      {currentPage !== "profile" &&
        currentPage !== "movie-management" && (
          <div
            style={{
              position: "fixed",
              right: "22px",
              bottom: "22px",
              zIndex: 9999,
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              alignItems: "flex-end",
            }}
          >
            {/* MOVIE MANAGEMENT - ADMIN ONLY */}

            {isAdmin && (
              <button
                onClick={() => {
                  if (isAdmin) {
                    setCurrentPage("movie-management");
                  }
                }}
                style={{
                  background: "#18233A",
                  color: "#E8C879",
                  border: "1px solid #E8C879",
                  borderRadius: "30px",
                  padding: "13px 19px",
                  fontWeight: "bold",
                  fontSize: "14px",
                  cursor: "pointer",
                  boxShadow: "0 5px 20px rgba(0,0,0,0.35)",
                }}
              >
                🎬 Movie Management
              </button>
            )}

            {/* PROFILE BUTTON */}

            <button
              onClick={() => requireLogin("profile")}
              style={{
                background: "#E8C879",
                color: "#10182B",
                border: "none",
                borderRadius: "30px",
                padding: "13px 20px",
                fontWeight: "bold",
                fontSize: "14px",
                cursor: "pointer",
                boxShadow: "0 5px 20px rgba(0,0,0,0.35)",
              }}
            >
              👤 My Profile
            </button>
          </div>
        )}

      {/* HOME PAGE */}

      {currentPage === "home" && (
        <Home
          onSelectItem={handleSelectMovie}
          authUser={authUser}
          onAuthSuccess={handleAuthSuccess}
          onLogout={handleLogout}
        />
      )}

      {/* DETAILS PAGE */}

      {currentPage === "details" && (
        <Details
          item={selectedItem}
          onBack={() => setCurrentPage("home")}
          onBookNow={handleBookNow}
        />
      )}

      {/* THEATRE PAGE */}

      {currentPage === "theater" && isAuthenticated && (
        <Theater
          selectedMovie={selectedItem}
          onBack={() => setCurrentPage("details")}
          onSelectTheatre={handleSelectTheatre}
        />
      )}

      {/* SHOW PAGE */}

      {currentPage === "show" && isAuthenticated && (
        <Show
          selectedMovie={selectedItem}
          selectedTheatre={selectedTheatre}
          onBack={() => setCurrentPage("theater")}
          onContinue={handleShowContinue}
        />
      )}

      {/* SEAT PAGE */}

      {currentPage === "seat" && isAuthenticated && (
        <Seat
          selectedBooking={selectedShow}
          onBack={() => setCurrentPage("show")}
          onContinue={handleSeatContinue}
        />
      )}

      {/* PAYMENT PAGE */}

      {currentPage === "payment" && isAuthenticated && (
        <Payment
          booking={selectedShow}
          onBack={() => setCurrentPage("seat")}
          onPayment={handlePayment}
        />
      )}

      {/* PIN CODE PAGE */}

      {currentPage === "pincode" && isAuthenticated && (
        <PinCode
          booking={pendingPayment}
          onBack={() => setCurrentPage("payment")}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      {/* CONFIRMATION PAGE */}

      {currentPage === "confirmation" && isAuthenticated && (
        <Confirmation
          booking={confirmedBooking}
          bookingId={bookingId}
          onHome={handleGoHome}
          onViewTicket={() => requireLogin("ticket")}
        />
      )}

      {/* NORMAL TICKET PAGE */}

      {currentPage === "ticket" && isAuthenticated && (
        <Ticket
          booking={confirmedBooking}
          bookingId={bookingId}
          qrValue={ticketUrl}
          showQR={true}
          onBack={() => setCurrentPage("confirmation")}
          onHome={handleGoHome}
        />
      )}

      {/* PROFILE PAGE - CONNECTED TO ACTUAL LOGIN USER */}

      {currentPage === "profile" && isAuthenticated && (
        <Profile
          user={authUser}
          onBack={handleGoHome}
          onLogout={handleLogout}
          onUserUpdate={handleProfileUpdate}
        />
      )}

      {/* MOVIE MANAGEMENT PAGE - ADMIN ONLY */}

      {currentPage === "movie-management" && isAdmin && (
        <MovieManagement
          onBack={handleGoHome}
          isAdmin={true}
        />
      )}
    </>
  );
}

export default App;
