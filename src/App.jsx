
import React, { useState } from "react";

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

function App() {
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedTheatre, setSelectedTheatre] = useState(null);
  const [selectedShow, setSelectedShow] = useState(null);

  const [pendingPayment, setPendingPayment] = useState(null);

  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [bookingId, setBookingId] = useState("");

  const [currentPage, setCurrentPage] = useState("home");
  const [pendingPage, setPendingPage] = useState(null);

  // Restore Logged-In User
  const [authUser, setAuthUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("aurevixUser");
      const token = localStorage.getItem("aurevixAccessToken");

      return savedUser && token ? JSON.parse(savedUser) : null;
    } catch (error) {
      console.error("Could not restore login:", error);
      localStorage.removeItem("aurevixUser");
      return null;
    }
  });

  // JWT Authentication Check
  const isAuthenticated = Boolean(
    authUser && localStorage.getItem("aurevixAccessToken")
  );

  // Login Success
  const handleAuthSuccess = (user) => {
    if (!user) return;

    setAuthUser(user);

    try {
      localStorage.setItem("aurevixUser", JSON.stringify(user));
    } catch (error) {
      console.error("Could not save login:", error);
    }

    // Continue pending booking after login
    if (pendingPage) {
      setCurrentPage(pendingPage);
      setPendingPage(null);
    }
  };

  // Logout
  const handleLogout = () => {
    setAuthUser(null);

    localStorage.removeItem("aurevixAccessToken");
    localStorage.removeItem("aurevixRefreshToken");
    localStorage.removeItem("aurevixUser");

    setPendingPage(null);
    setCurrentPage("home");

    setSelectedItem(null);
    setSelectedTheatre(null);
    setSelectedShow(null);
    setPendingPayment(null);
    setConfirmedBooking(null);
    setBookingId("");
  };

  // Protected Page Check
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

  // Select Movie
  const handleSelectMovie = (item) => {
    setSelectedItem(item);
    setSelectedTheatre(null);
    setSelectedShow(null);
    setPendingPayment(null);
    setConfirmedBooking(null);
    setBookingId("");
    setPendingPage(null);
    setCurrentPage("details");
  };

  // Book Now - Login Required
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

  // Select Theatre
  const handleSelectTheatre = (theatre) => {
    if (!isAuthenticated) {
      requireLogin("theater");
      return;
    }

    setSelectedTheatre(theatre);
    setCurrentPage("show");
  };

  // Select Show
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

  // Select Seats
  const handleSeatContinue = (booking) => {
    if (!isAuthenticated) {
      requireLogin("seat");
      return;
    }

    setSelectedShow(booking);
    setCurrentPage("payment");
  };

  // Payment
  const handlePayment = (paymentDetails) => {
    if (!isAuthenticated) {
      requireLogin("payment");
      return;
    }

    setPendingPayment(paymentDetails);
    setCurrentPage("pincode");
  };

  // Successful Payment
  const handlePaymentSuccess = (verifiedDetails) => {
    if (!isAuthenticated) {
      requireLogin("payment");
      return;
    }

    const newBookingId = `AUR${Date.now().toString().slice(-8)}`;

    const newBooking = {
      ...pendingPayment,
      ...verifiedDetails,
      paymentStatus: "Demo Payment Successful",
      paymentVerified: true,
    };

    setConfirmedBooking(newBooking);
    setBookingId(newBookingId);

    const movieName =
      newBooking?.movie?.title ||
      newBooking?.movie?.name ||
      newBooking?.movie ||
      "Selected Movie";

    const theatreName =
      newBooking?.theatre?.name ||
      newBooking?.theatre ||
      "Selected Theatre";

    const savedBooking = {
      ...newBooking,
      bookingId: newBookingId,
      movieName,
      theatreName,
    };

    try {
      const oldBookings =
        JSON.parse(localStorage.getItem("aurevixBookings")) || [];

      localStorage.setItem(
        "aurevixBookings",
        JSON.stringify([savedBooking, ...oldBookings])
      );
    } catch (error) {
      console.error("Could not save booking:", error);
    }

    setPendingPayment(null);
    setCurrentPage("confirmation");
  };

  // Back to Home
  const handleGoHome = () => {
    setSelectedItem(null);
    setSelectedTheatre(null);
    setSelectedShow(null);
    setPendingPayment(null);
    setConfirmedBooking(null);
    setBookingId("");
    setPendingPage(null);
    setCurrentPage("home");
  };

  return (
    <>
      {/* Navigation Buttons */}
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
            <button
              onClick={() => setCurrentPage("movie-management")}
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

      {/* Home Page */}
      {currentPage === "home" && (
        <Home
          onSelectItem={handleSelectMovie}
          authUser={authUser}
          onAuthSuccess={handleAuthSuccess}
          onLogout={handleLogout}
        />
      )}

      {/* Details Page */}
      {currentPage === "details" && (
        <Details
          item={selectedItem}
          onBack={() => setCurrentPage("home")}
          onBookNow={handleBookNow}
        />
      )}

      {/* Theatre Page */}
      {currentPage === "theater" && isAuthenticated && (
        <Theater
          selectedMovie={selectedItem}
          onBack={() => setCurrentPage("details")}
          onSelectTheatre={handleSelectTheatre}
        />
      )}

      {/* Show Page */}
      {currentPage === "show" && isAuthenticated && (
        <Show
          selectedMovie={selectedItem}
          selectedTheatre={selectedTheatre}
          onBack={() => setCurrentPage("theater")}
          onContinue={handleShowContinue}
        />
      )}

      {/* Seat Page */}
      {currentPage === "seat" && isAuthenticated && (
        <Seat
          selectedBooking={selectedShow}
          onBack={() => setCurrentPage("show")}
          onContinue={handleSeatContinue}
        />
      )}

      {/* Payment Page */}
      {currentPage === "payment" && isAuthenticated && (
        <Payment
          booking={selectedShow}
          onBack={() => setCurrentPage("seat")}
          onPayment={handlePayment}
        />
      )}

      {/* PIN CODE Page */}
      {currentPage === "pincode" && isAuthenticated && (
        <PinCode
          booking={pendingPayment}
          onBack={() => setCurrentPage("payment")}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      {/* Confirmation Page */}
      {currentPage === "confirmation" && isAuthenticated && (
        <Confirmation
          booking={confirmedBooking}
          bookingId={bookingId}
          onHome={handleGoHome}
          onViewTicket={() => requireLogin("ticket")}
        />
      )}

      {/* Ticket Page */}
      {currentPage === "ticket" && isAuthenticated && (
        <Ticket
          booking={confirmedBooking}
          bookingId={bookingId}
          onBack={() => setCurrentPage("confirmation")}
          onHome={handleGoHome}
        />
      )}

      {/* Profile Page */}
      {currentPage === "profile" && isAuthenticated && (
        <Profile onBack={handleGoHome} />
      )}

      {/* Movie Management Page */}
      {currentPage === "movie-management" && (
        <MovieManagement onBack={handleGoHome} />
      )}
    </>
  );
}

export default App;
