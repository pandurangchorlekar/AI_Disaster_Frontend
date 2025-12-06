import React, { useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

const OPENWEATHER_API_KEY = "cb5eab1352b276cc73182ea4758e8904";

// Custom location pin icon
const locationIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/684/684908.png",
  iconSize: [38, 38],
});

// Backend URL
const backendURL = "https://ai-disaster-backend-1.onrender.com";
// For deployment: const backendURL = "https://ai-disaster-assistant-2.onrender.com";

function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [reliefCenters, setReliefCenters] = useState([]);
  const [language, setLanguage] = useState("en");
  const [showEmergency, setShowEmergency] = useState(false);

  const [showAdmin, setShowAdmin] = useState(false);
  const [adminCity, setAdminCity] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminLat, setAdminLat] = useState("");
  const [adminLng, setAdminLng] = useState("");
  const [adminMessage, setAdminMessage] = useState("");

  // Detect Language
  const detectLanguage = (text) => {
    for (let c of text) {
      if (c >= "\u0C80" && c <= "\u0CFF") return "kn"; // Kannada
      if (c >= "\u0900" && c <= "\u097F") return "hi"; // Hindi
    }
    return "en";
  };

  // Speak output
  const speakMessage = (text, langCode) => {
    if (!("speechSynthesis" in window)) return;
    const msg = new SpeechSynthesisUtterance(text);
    msg.lang = langCode === "hi" ? "hi-IN" : langCode === "kn" ? "kn-IN" : "en-US";
    window.speechSynthesis.speak(msg);
  };

  // Voice input
  const startVoice = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return alert("Voice input is not supported");

    const recog = new SpeechRecognition();
    recog.lang = language === "hi" ? "hi-IN" : language === "kn" ? "kn-IN" : "en-US";
    recog.start();
    recog.onresult = (e) => setInput(e.results[0][0].transcript);
  };

  // Send Message
  const sendMessage = async () => {
    if (!input.trim()) return;

    const detected = detectLanguage(input);
    setLanguage(detected);

    const newMsgs = [...messages, { sender: "user", text: input }];
    setMessages(newMsgs);

    try {
      const res = await fetch(`${backendURL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: input }),
      });

      const data = await res.json();
      const botText = data.message;

      setMessages([...newMsgs, { sender: "bot", text: botText }]);
      speakMessage(botText, detected);

      if (data.relief_centers) setReliefCenters(data.relief_centers);
      else setReliefCenters([]);

      if (data.showEmergency) setShowEmergency(true);
      else setShowEmergency(false);

    } catch (err) {
      setMessages([...newMsgs, { sender: "bot", text: "⚠️ Server Error" }]);
      speakMessage("Server error", "en");
    }

    setInput("");
  };

  // GPS nearest relief center
  const nearestCenter = () => {
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      const res = await fetch(`${backendURL}/nearest_relief`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat: latitude, lng: longitude }),
      });

      const data = await res.json();
      setMessages((prev) => [...prev, { sender: "bot", text: data.message }]);
      speakMessage(data.message, language);
      setReliefCenters(data.relief_centers);
    });
  };

  // Add center (Admin)
  const addCenter = async () => {
    if (!adminCity || !adminName || !adminLat || !adminLng) {
      setAdminMessage("⚠️ Fill all fields");
      return;
    }

    const res = await fetch(`${backendURL}/add_center`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        city: adminCity.toLowerCase(),
        name: adminName,
        lat: parseFloat(adminLat),
        lng: parseFloat(adminLng),
      }),
    });

    const data = await res.json();
    setAdminMessage(data.message);
  };

  const defaultPosition = [20.5937, 78.9629];

  return (
    <div style={styles.container}>
      <h2 style={styles.header}>🌍 AI Disaster Relief Assistant</h2>

      <select value={language} onChange={(e) => setLanguage(e.target.value)} style={{ padding: 8 }}>
        <option value="en">English</option>
        <option value="hi">हिन्दी</option>
        <option value="kn">ಕನ್ನಡ</option>
      </select>

      <div style={styles.chatBox}>
        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              ...styles.message,
              alignSelf: m.sender === "user" ? "flex-end" : "flex-start",
              backgroundColor: m.sender === "user" ? "#DCF8C6" : "#fff",
            }}
          >
            {m.text}
          </div>
        ))}
      </div>

      {showEmergency && (
        <div style={styles.emergencyBox}>
          <h4>🚨 Emergency Contacts</h4>
          <a href="tel:108" style={styles.emergencyBtn}>🚑 Ambulance (108)</a>
          <a href="tel:100" style={styles.emergencyBtn}>👮 Police (100)</a>
          <a href="tel:101" style={styles.emergencyBtn}>🔥 Fire (101)</a>
          <a href="tel:112" style={styles.emergencyBtn}>📞 National Emergency (112)</a>
        </div>
      )}

      <div style={styles.map}>
        <MapContainer
          center={reliefCenters.length > 0 ? [reliefCenters[0].lat, reliefCenters[0].lng] : defaultPosition}
          zoom={reliefCenters.length > 0 ? 13 : 5}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

          {reliefCenters.map((c, index) => (
            <Marker key={index} position={[c.lat, c.lng]} icon={locationIcon}>
              <Popup>{c.name}</Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <div style={styles.inputRow}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type or speak 🎤"
          style={styles.input}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
        />
        <button style={styles.button} onClick={sendMessage}>Send</button>
        <button style={styles.button} onClick={startVoice}>🎤</button>
        <button style={styles.button} onClick={nearestCenter}>📍</button>
      </div>

      <button style={styles.adminToggle} onClick={() => setShowAdmin(!showAdmin)}>
        {showAdmin ? "Hide Admin Panel" : "Show Admin Panel"}
      </button>

      {showAdmin && (
        <div style={styles.adminBox}>
          <h3>🛠 Add Relief Center</h3>
          <input style={styles.adminInput} placeholder="City" value={adminCity} onChange={(e) => setAdminCity(e.target.value)} />
          <input style={styles.adminInput} placeholder="Center Name" value={adminName} onChange={(e) => setAdminName(e.target.value)} />
          <input style={styles.adminInput} placeholder="Latitude" value={adminLat} onChange={(e) => setAdminLat(e.target.value)} />
          <input style={styles.adminInput} placeholder="Longitude" value={adminLng} onChange={(e) => setAdminLng(e.target.value)} />
          <button style={styles.adminBtn} onClick={addCenter}>➕ Add</button>
          <p>{adminMessage}</p>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: { width: "420px", margin: "20px auto", fontFamily: "Arial" },
  header: { textAlign: "center", marginBottom: 10 },
  chatBox: { height: 250, overflowY: "auto", border: "1px solid #ccc", padding: 10, display: "flex", flexDirection: "column" },
  message: { padding: 8, borderRadius: 8, margin: 5, maxWidth: "75%" },
  map: { height: 270, marginTop: 10 },
  inputRow: { display: "flex", gap: 6, marginTop: 10 },
  input: { flex: 1, padding: 8, borderRadius: 8, border: "1px solid #ccc" },
  button: { padding: "8px 10px", background: "#25D366", color: "white", borderRadius: 6 },
  emergencyBox: { background: "#ffcccc", padding: 10, borderRadius: 10, marginTop: 10, border: "2px solid red", textAlign: "center" },
  emergencyBtn: { display: "block", background: "red", color: "white", padding: 10, borderRadius: 10, margin: 5, textDecoration: "none", fontWeight: "bold" },
  adminToggle: { marginTop: 10, padding: 8, background: "#444", color: "white", borderRadius: 6 },
  adminBox: { marginTop: 10, padding: 10, borderRadius: 10, border: "1px solid #ccc" },
  adminInput: { width: "100%", padding: 8, marginTop: 5, borderRadius: 6 },
  adminBtn: { padding: 8, marginTop: 5, background: "#00796B", color: "white", borderRadius: 6 },
};

export default App;
