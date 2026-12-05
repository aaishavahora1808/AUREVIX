
import React, { useEffect, useMemo, useState } from "react";

const GOLD = "#E8C879";
const BG = "#10182B";
const CARD = "#18233A";
const TEXT = "#F7F3E9";
const MUTED = "#B9C2D7";

// LOCAL DJANGO BACKEND API
const API_URL = "http://127.0.0.1:8000/api";

const getValue = (obj, keys) => {
  for (const key of keys) {
    const value = obj?.[key];
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return String(value);
    }
  }
  return "";
};

const normalizeUser = (raw = {}) => ({
  ...raw,
  name: getValue(raw, ["name", "Name", "full_name", "FullName", "Full_Name", "username", "UserName", "first_name", "FirstName"]),
  email: getValue(raw, ["email", "Email", "email_address", "EmailAddress"]),
  phone: getValue(raw, ["phone", "Phone", "mobile", "Mobile", "MobileNumber", "PhoneNumber", "phone_number", "ContactNumber"]),
  photo: getValue(raw, ["photo", "Photo", "profileImage", "ProfileImage"]),
});

const getAccessToken = () =>
  localStorage.getItem("aurevixAccessToken") ||
  localStorage.getItem("aurevixAccess");

async function profileRequest(method = "GET", body = null) {
  let token = getAccessToken();

  if (!token) {
    throw new Error("Login session not found. Please login again.");
  }

  const options = {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };

  if (body) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  let response;

  try {
    response = await fetch(`${API_URL}/profile/`, options);
  } catch (error) {
    console.error("Profile connection error:", error);
    throw new Error("Backend connection failed. Please check Django server.");
  }

  if (response.status === 401) {
    const refreshToken =
      localStorage.getItem("aurevixRefreshToken") ||
      localStorage.getItem("aurevixRefresh");

    if (!refreshToken) {
      throw new Error("Session expired. Please login again.");
    }

    let refreshResponse;

    try {
      refreshResponse = await fetch(`${API_URL}/token/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh: refreshToken }),
      });
    } catch (error) {
      throw new Error("Backend connection failed during token refresh.");
    }

    const refreshData = await refreshResponse.json();

    if (!refreshResponse.ok || !refreshData.access) {
      throw new Error("Session expired. Please login again.");
    }

    token = refreshData.access;

    localStorage.setItem("aurevixAccessToken", token);
    localStorage.setItem("aurevixAccess", token);

    options.headers.Authorization = `Bearer ${token}`;

    try {
      response = await fetch(`${API_URL}/profile/`, options);
    } catch (error) {
      throw new Error("Backend connection failed. Please try again.");
    }
  }

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Profile request failed.");
  }

  return result.user;
}

function Profile({ user: authUser, onBack, onLogout, onUserUpdate }) {
  const [user, setUser] = useState(() => normalizeUser(authUser));
  const [activeTab, setActiveTab] = useState("profile");
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [photo, setPhoto] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadProfile = async () => {
      try {
        setLoading(true);
        const data = await profileRequest("GET");

        if (!mounted) return;

        const updated = normalizeUser(data);
        setUser(updated);

        const appUser = { ...authUser, ...data };

        onUserUpdate?.(appUser);

        localStorage.setItem("aurevixUser", JSON.stringify(appUser));
      } catch (error) {
        console.error("Profile fetch error:", error);
        if (mounted) setMessage(error.message);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadProfile();

    return () => {
      mounted = false;
    };
  }, []);

  const inputStyle = {
    width: "100%",
    boxSizing: "border-box",
    padding: "13px 14px",
    marginTop: "7px",
    marginBottom: "16px",
    background: BG,
    border: "1px solid #39445A",
    borderRadius: "8px",
    color: TEXT,
    outline: "none",
    fontSize: "14px",
  };

  const buttonStyle = {
    background: GOLD,
    color: BG,
    border: "none",
    borderRadius: "8px",
    padding: "13px 22px",
    fontWeight: "bold",
    cursor: "pointer",
    fontSize: "14px",
  };

  const secondaryButton = {
    background: "transparent",
    color: GOLD,
    border: `1px solid ${GOLD}80`,
    borderRadius: "8px",
    padding: "11px 18px",
    cursor: "pointer",
    fontSize: "14px",
  };

  const bookings = useMemo(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("aurevixBookings") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }, [activeTab]);

  const tickets = bookings.filter(
    booking => booking.ticketUrl || booking.bookingId || booking.BookingID
  );

  const startEditing = () => {
    setName(user.name);
    setEmail(user.email);
    setPhone(user.phone);
    setPhoto(user.photo);
    setEditing(true);
    setMessage("");
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Please select a valid image.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => setPhoto(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!name.trim() || !email.trim()) {
      setMessage("Please enter your name and email address.");
      return;
    }

    if (
      name.trim().length > 100 ||
      email.trim().length > 100 ||
      phone.trim().length > 15
    ) {
      setMessage("Name and email must be within 100 characters and phone within 15 characters.");
      return;
    }

    try {
      setSaving(true);
      setMessage("Saving profile...");

      const savedData = await profileRequest("PUT", {
        FullName: name.trim(),
        Email: email.trim(),
        Phone: phone.trim(),
      });

      const updatedUser = normalizeUser({
        ...user,
        ...savedData,
        photo: user.photo,
      });

      setUser(updatedUser);

      const appUser = {
        ...authUser,
        ...savedData,
      };

      localStorage.setItem("aurevixUser", JSON.stringify(appUser));
      onUserUpdate?.(appUser);

      setEditing(false);
      setMessage("Profile successfully saved in database!");
    } catch (error) {
      console.error("Profile save error:", error);
      setMessage(error.message || "Could not save profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      setMessage("Logout function is not connected.");
    }
  };

  const showValue = (value) => value || "Not added";

  const renderBooking = (booking, index, isTicket = false) => (
    <div
      key={booking.bookingId || booking.BookingID || index}
      style={{
        padding: "17px",
        marginBottom: "12px",
        background: BG,
        borderRadius: "10px",
        border: `1px solid ${GOLD}35`,
      }}
    >
      <strong style={{ color: GOLD }}>
        {booking.movieName || booking.movie?.title || booking.movie || "Movie"}
      </strong>

      <p style={{ color: MUTED, fontSize: "13px", marginBottom: "7px" }}>
        {booking.theatreName || booking.theatre?.name || booking.theatre || "Theatre"}
      </p>

      <p style={{ color: TEXT, fontSize: "13px", margin: "5px 0" }}>
        Booking ID: {booking.bookingId || booking.BookingID || "—"}
      </p>

      <p style={{ color: TEXT, fontSize: "13px", margin: "5px 0" }}>
        Date: {booking.date || booking.showDate || "—"}
      </p>

      {isTicket && (
        <p style={{ color: GOLD, fontSize: "12px", marginBottom: 0 }}>
          {booking.ticketUrl ? "Ticket QR link created" : "Booking saved"}
        </p>
      )}
    </div>
  );

  return (
    <div
      style={{
        minHeight: "100vh",
        background: BG,
        color: TEXT,
        padding: "25px 18px 45px",
        boxSizing: "border-box",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: "850px", margin: "auto" }}>
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "15px",
          flexWrap: "wrap",
        }}>
          <h1 style={{ color: GOLD, letterSpacing: "3px", fontSize: "25px", margin: 0 }}>
            AUREVIX
          </h1>

          <button onClick={onBack} style={secondaryButton}>
            ← Back to Website
          </button>
        </div>

        <div style={{ textAlign: "center", margin: "35px 0 15px" }}>
          <h1 style={{ color: GOLD, fontSize: "32px", margin: "0 0 10px" }}>
            MY ACCOUNT
          </h1>
          <p style={{ color: MUTED, margin: 0 }}>
            Manage your profile and bookings
          </p>
        </div>

        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "20px",
          flexWrap: "wrap",
          background: CARD,
          border: `1px solid ${GOLD}55`,
          borderRadius: "16px",
          padding: "25px",
          marginBottom: "25px",
        }}>
          <div style={{
            width: "85px",
            height: "85px",
            borderRadius: "50%",
            border: `2px solid ${GOLD}`,
            background: BG,
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: GOLD,
            fontSize: "35px",
            flexShrink: 0,
          }}>
            {user.photo ? (
              <img src={user.photo} alt="Profile" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              (user.name || user.email || "U").charAt(0).toUpperCase()
            )}
          </div>

          <div style={{ flex: 1, minWidth: "150px" }}>
            <h2 style={{ color: GOLD, margin: "0 0 8px" }}>
              Welcome, {user.name || "User"}!
            </h2>
            <p style={{ color: MUTED, margin: 0, overflowWrap: "anywhere" }}>
              {user.email || "Email not available"}
            </p>
          </div>

          <button onClick={handleLogout} style={secondaryButton}>
            Logout
          </button>
        </div>

        <div style={{
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
          marginBottom: "22px",
        }}>
          {[
            ["profile", "My Profile"],
            ["bookings", "My Bookings"],
            ["tickets", "My Tickets"],
          ].map(([tab, label]) => (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                setEditing(false);
                setMessage("");
              }}
              style={{
                ...secondaryButton,
                background: activeTab === tab ? GOLD : "transparent",
                color: activeTab === tab ? BG : GOLD,
                fontWeight: "bold",
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === "profile" && (
          <div style={{
            background: CARD,
            border: `1px solid ${GOLD}40`,
            borderRadius: "15px",
            padding: "25px",
          }}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              marginBottom: "20px",
            }}>
              <h2 style={{ color: GOLD, margin: 0 }}>
                Personal Information
              </h2>

              {!editing && (
                <button onClick={startEditing} style={secondaryButton}>
                  Edit Profile
                </button>
              )}
            </div>

            {loading ? (
              <p style={{ color: MUTED }}>Loading profile from database...</p>
            ) : editing ? (
              <form onSubmit={handleSave}>
                <label style={{ color: MUTED, fontSize: "14px" }}>Profile Photo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  style={{ ...inputStyle, padding: "10px" }}
                />

                <label style={{ color: MUTED, fontSize: "14px" }}>Full Name</label>
                <input
                  style={inputStyle}
                  value={name}
                  onChange={e => setName(e.target.value)}
                />

                <label style={{ color: MUTED, fontSize: "14px" }}>Email Address</label>
                <input
                  style={inputStyle}
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />

                <label style={{ color: MUTED, fontSize: "14px" }}>Mobile Number</label>
                <input
                  style={inputStyle}
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                />

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <button type="submit" style={buttonStyle} disabled={saving}>
                    {saving ? "Saving..." : "Save Changes"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setMessage("");
                    }}
                    style={secondaryButton}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                {[
                  ["Full Name", user.name],
                  ["Email Address", user.email],
                  ["Mobile Number", user.phone],
                ].map(([label, value]) => (
                  <div key={label} style={{
                    padding: "16px 0",
                    borderBottom: "1px solid #ffffff15",
                  }}>
                    <p style={{ color: MUTED, fontSize: "13px", margin: "0 0 7px" }}>
                      {label}
                    </p>
                    <strong style={{ color: TEXT, overflowWrap: "anywhere" }}>
                      {showValue(value)}
                    </strong>
                  </div>
                ))}
              </>
            )}

            {message && (
              <p style={{ color: GOLD, fontSize: "13px", marginBottom: 0 }}>
                {message}
              </p>
            )}
          </div>
        )}

        {activeTab === "bookings" && (
          <div style={{
            background: CARD,
            border: `1px solid ${GOLD}40`,
            borderRadius: "15px",
            padding: "25px",
          }}>
            <h2 style={{ color: GOLD, marginTop: 0 }}>My Bookings</h2>
            {bookings.length === 0 ? (
              <p style={{ color: MUTED }}>No bookings found yet.</p>
            ) : (
              bookings.map((booking, index) => renderBooking(booking, index))
            )}
          </div>
        )}

        {activeTab === "tickets" && (
          <div style={{
            background: CARD,
            border: `1px solid ${GOLD}40`,
            borderRadius: "15px",
            padding: "25px",
          }}>
            <h2 style={{ color: GOLD, marginTop: 0 }}>My Tickets</h2>
            {tickets.length === 0 ? (
              <p style={{ color: MUTED }}>
                No tickets found yet. Complete a booking to see your tickets here.
              </p>
            ) : (
              tickets.map((booking, index) => renderBooking(booking, index, true))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default Profile;
