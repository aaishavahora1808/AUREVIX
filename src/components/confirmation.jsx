
import React from "react";

const GOLD = "#E8C879";
const BG = "#10182B";
const CARD = "#18233A";
const TEXT = "#F7F3E9";
const MUTED = "#B9C2D7";

function Confirmation({ booking, bookingId, onHome, onViewTicket }) {

  const movieName =
    booking?.movie?.title ||
    booking?.movie?.name ||
    booking?.movie ||
    "Selected Movie";

  const theatreName =
    booking?.theatre?.name ||
    booking?.theatre ||
    "Selected Theatre";

  const cityName = booking?.theatre?.city || "—";

  const seats = Array.isArray(booking?.seats)
    ? booking.seats.join(", ")
    : "—";

  const totalAmount =
    booking?.totalAmount ||
    booking?.Amount ||
    0;

  const actualBookingId =
    bookingId ||
    booking?.BookingID ||
    booking?.booking_id ||
    booking?.id ||
    "AUREVIX-DEMO";

  const details = [
    ["Movie", movieName],
    ["Theatre", theatreName],
    ["City", cityName],
    ["Date", booking?.date || "—"],
    ["Day", booking?.day || "—"],
    ["Show Time", booking?.time || "—"],
    ["Selected Seats", seats],
    ["Payment Method", booking?.paymentMethod || "—"],
    ["Payment Status", booking?.paymentStatus || "Demo Payment Successful"],
    ["Total Amount", `₹${totalAmount}`],
  ];

  return (
    <div
      style={{
        minHeight: "100vh",
        background: BG,
        color: TEXT,
        padding: "35px 18px",
        fontFamily: "Arial, sans-serif",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          maxWidth: "750px",
          margin: "auto",
          textAlign: "center",
        }}
      >

        {/* AUREVIX LOGO */}

        <div
          style={{
            display: "flex",
            justifyContent: "flex-start",
            alignItems: "center",
            paddingBottom: "18px",
            marginBottom: "25px",
            borderBottom: "1px solid rgba(232,200,121,0.2)",
          }}
        >
          <h2
            style={{
              color: GOLD,
              letterSpacing: "4px",
              fontSize: "25px",
              fontWeight: 800,
              margin: 0,
              textShadow: "0 0 15px rgba(232,200,121,0.2)",
            }}
          >
            AUREVIX
          </h2>
        </div>

        {/* SUCCESS ICON */}

        <div
          style={{
            width: "85px",
            height: "85px",
            borderRadius: "50%",
            border: `2px solid ${GOLD}`,
            color: GOLD,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "48px",
            margin: "10px auto 22px",
            boxShadow: `0 0 25px ${GOLD}35`,
          }}
        >
          ✓
        </div>

        <h1
          style={{
            color: GOLD,
            fontSize: "34px",
            margin: "0 0 12px",
          }}
        >
          Booking Confirmed!
        </h1>

        <p
          style={{
            color: MUTED,
            fontSize: "16px",
            lineHeight: "1.6",
            marginBottom: "30px",
          }}
        >
          Your booking has been confirmed successfully.
          <br />
          Thank you for choosing AUREVIX!
        </p>

        {/* BOOKING CARD */}

        <div
          style={{
            background: CARD,
            border: `1px solid ${GOLD}55`,
            borderRadius: "18px",
            padding: "28px",
            textAlign: "left",
            boxShadow: "0 12px 35px rgba(0,0,0,0.25)",
          }}
        >

          {/* BOOKING REFERENCE */}

          <div
            style={{
              textAlign: "center",
              borderBottom: "1px solid #ffffff20",
              paddingBottom: "20px",
              marginBottom: "20px",
            }}
          >
            <h2
              style={{
                color: GOLD,
                margin: "0 0 10px",
                fontSize: "23px",
                letterSpacing: "2px",
              }}
            >
              AUREVIX
            </h2>

            <p style={{ color: MUTED, margin: 0, fontSize: "14px" }}>
              Booking Reference
            </p>

            <h3
              style={{
                color: TEXT,
                margin: "8px 0 0",
                fontSize: "20px",
                letterSpacing: "1px",
              }}
            >
              {actualBookingId}
            </h3>
          </div>

          {/* BOOKING DETAILS */}

          <h3
            style={{
              color: GOLD,
              marginTop: 0,
              marginBottom: "20px",
            }}
          >
            Booking Details
          </h3>

          {details.map(([label, value]) => (
            <div
              key={label}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: "15px",
                padding: "12px 0",
                borderBottom: "1px solid #ffffff12",
              }}
            >
              <span
                style={{
                  color: MUTED,
                  fontSize: "14px",
                  flex: "1",
                }}
              >
                {label}
              </span>

              <span
                style={{
                  color:
                    label === "Total Amount" ||
                    label === "Payment Status"
                      ? GOLD
                      : TEXT,
                  fontWeight: "bold",
                  fontSize: "14px",
                  textAlign: "right",
                  flex: "1.3",
                  overflowWrap: "anywhere",
                }}
              >
                {value}
              </span>
            </div>
          ))}

          {/* SUCCESS MESSAGE */}

          <div
            style={{
              marginTop: "22px",
              padding: "15px",
              background: "#E8C87915",
              border: `1px solid ${GOLD}55`,
              borderRadius: "10px",
              color: GOLD,
              textAlign: "center",
              fontSize: "14px",
              lineHeight: "1.6",
            }}
          >
            ✓ Your booking details are confirmed successfully!
          </div>

        </div>

        {/* VIEW TICKET BUTTON */}

        <button
          onClick={onViewTicket}
          style={{
            marginTop: "28px",
            padding: "15px 35px",
            background: GOLD,
            color: BG,
            border: "none",
            borderRadius: "9px",
            fontSize: "15px",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          View Ticket →
        </button>

        {/* HOME BUTTON */}

        <div>
          <button
            onClick={onHome}
            style={{
              marginTop: "15px",
              padding: "12px 25px",
              background: "transparent",
              color: GOLD,
              border: `1px solid ${GOLD}70`,
              borderRadius: "9px",
              fontSize: "14px",
              cursor: "pointer",
            }}
          >
            Back to Home
          </button>
        </div>

      </div>
    </div>
  );
}

export default Confirmation;
