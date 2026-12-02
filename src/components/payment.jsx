
import React, { useState } from "react";

const GOLD = "#E8C879";
const BG = "#10182B";
const CARD = "#18233A";
const TEXT = "#F7F3E9";
const MUTED = "#B9C2D7";

export default function Payment({
  booking,
  onBack,
  onPayment
}) {

  const [selectedMethod, setSelectedMethod] = useState("UPI");
  const [loading, setLoading] = useState(false);

  const paymentMethods = [
    "UPI",
    "Credit Card",
    "Debit Card",
    "Net Banking",
    "Wallet"
  ];

  const handlePayment = async () => {

    if (!booking?.BookingID) {
      alert("Booking ID not found. Please select seats again.");
      return;
    }

    if (loading) return;

    try {

      setLoading(true);

      await onPayment?.({
        ...booking,
        paymentMethod: selectedMethod
      });

    } finally {

      setLoading(false);
    }
  };

  return (

    <div style={styles.page}>

      <div style={styles.container}>

        {/* HEADER */}

        <div style={styles.topBar}>

          <h2 style={styles.logo}>
            AUREVIX
          </h2>

          <button
            onClick={onBack}
            style={styles.backButton}
          >
            ← Back
          </button>

        </div>

        <h1 style={styles.heading}>
          Payment
        </h1>

        <p style={styles.subtitle}>
          Choose your preferred payment method
        </p>


        {/* BOOKING SUMMARY */}

        <div style={styles.card}>

          <h3 style={styles.cardHeading}>
            Booking Summary
          </h3>

          <div style={styles.detailRow}>
            <span>Booking ID</span>
            <strong>{booking?.BookingID || "—"}</strong>
          </div>

          <div style={styles.detailRow}>
            <span>Movie</span>
            <strong>
              {booking?.movie?.title ||
                booking?.movie?.name ||
                booking?.movie ||
                "Selected Movie"}
            </strong>
          </div>

          <div style={styles.detailRow}>
            <span>Theatre</span>
            <strong>
              {booking?.theatre?.name ||
                booking?.theatre ||
                "Selected Theatre"}
            </strong>
          </div>

          <div style={styles.detailRow}>
            <span>Date</span>
            <strong>{booking?.date || "—"}</strong>
          </div>

          <div style={styles.detailRow}>
            <span>Show Time</span>
            <strong>{booking?.time || "—"}</strong>
          </div>

          <div style={styles.detailRow}>
            <span>Seats</span>
            <strong>
              {booking?.seats?.join(", ") || "—"}
            </strong>
          </div>

          <div style={styles.amountBox}>

            <span>Total Amount</span>

            <h2>
              ₹{Number(
                booking?.totalAmount ||
                booking?.Amount ||
                0
              ).toFixed(2)}
            </h2>

          </div>

        </div>


        {/* PAYMENT METHODS */}

        <div style={styles.card}>

          <h3 style={styles.cardHeading}>
            Select Payment Method
          </h3>

          <div style={styles.methods}>

            {paymentMethods.map((method) => (

              <button
                key={method}
                onClick={() => setSelectedMethod(method)}
                style={{
                  ...styles.methodButton,

                  background:
                    selectedMethod === method
                      ? GOLD
                      : BG,

                  color:
                    selectedMethod === method
                      ? BG
                      : TEXT,

                  border:
                    selectedMethod === method
                      ? `2px solid ${GOLD}`
                      : "1px solid rgba(232,200,121,0.3)"
                }}
              >
                {method}
              </button>

            ))}

          </div>

          <p style={styles.warning}>
            This is a demo payment system. No real money
            will be deducted.
          </p>

          <button
            onClick={handlePayment}
            disabled={loading}
            style={{
              ...styles.payButton,
              opacity: loading ? 0.6 : 1,
              cursor: loading ? "not-allowed" : "pointer"
            }}
          >
            {loading
              ? "Processing..."
              : "Continue to Verification →"}
          </button>

        </div>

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
    fontFamily: "Arial, sans-serif"
  },

  container: {
    maxWidth: "700px",
    margin: "auto"
  },

  topBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: "18px",
    borderBottom: "1px solid rgba(232,200,121,0.2)"
  },

  logo: {
    color: GOLD,
    letterSpacing: 4,
    fontSize: 25,
    fontWeight: 800,
    margin: 0
  },

  backButton: {
    background: "transparent",
    border: `1px solid ${GOLD}`,
    color: GOLD,
    borderRadius: 9,
    padding: "10px 17px",
    cursor: "pointer"
  },

  heading: {
    color: GOLD,
    textAlign: "center",
    marginTop: 30
  },

  subtitle: {
    color: MUTED,
    textAlign: "center",
    marginBottom: 30
  },

  card: {
    background: CARD,
    border: "1px solid rgba(232,200,121,0.2)",
    borderRadius: 15,
    padding: 22,
    marginBottom: 22
  },

  cardHeading: {
    color: GOLD,
    marginTop: 0,
    marginBottom: 22
  },

  detailRow: {
    display: "flex",
    justifyContent: "space-between",
    gap: 15,
    padding: "11px 0",
    borderBottom: "1px solid rgba(255,255,255,0.07)",
    color: MUTED,
    fontSize: 14
  },

  amountBox: {
    background: BG,
    padding: 17,
    borderRadius: 10,
    marginTop: 20,
    color: MUTED
  },

  amountBoxHeading: {
    color: GOLD
  },

  amount: {
    color: GOLD
  },

  methods: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
    gap: 12
  },

  methodButton: {
    padding: 15,
    borderRadius: 9,
    fontWeight: "bold",
    cursor: "pointer",
    fontSize: 13
  },

  warning: {
    color: GOLD,
    fontSize: 12,
    lineHeight: 1.6,
    margin: "22px 0"
  },

  payButton: {
    width: "100%",
    background: GOLD,
    color: BG,
    border: 0,
    borderRadius: 10,
    padding: 15,
    fontWeight: 800,
    fontSize: 15
  }

};
