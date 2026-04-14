/* ========================
   Smart Bus Tracker Demo
   - Local simulation + optional Firebase Realtime DB integration
   - Save this file as app.js
   ======================== */

/* ----- Paste your Firebase config here (from your message). ----- */
const firebaseConfig = {
  apiKey: "AIzaSyC-YgytxxzAWCbzcfoTdyXT4sHgthg0IJs",
  authDomain: "bus-traker-9b775.firebaseapp.com",
  databaseURL: "https://bus-traker-9b775-default-rtdb.firebaseio.com",
  projectId: "bus-traker-9b775",
  storageBucket: "bus-traker-9b775.firebasestorage.app",
  messagingSenderId: "674775768620",
  appId: "1:674775768620:web:563453595019f5266c3b89",
  measurementId: "G-92NN1Z74FE"
};

/* ---------------- configuration ---------------- */
const busId = "bus1";
let totalSeats = 40;
let availableSeats = 40;
let firebaseEnabled = false; // default false; UI toggle can switch it
const dbPath = `buses/${busId}`;

/* ----------------- Leaflet map init ----------------- */
const map = L.map('map').setView([17.4474, 78.3910], 13); // center Hyderabad-ish
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

/* Custom simple bus icon */
const busIcon = L.icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  iconSize: [35, 55],
  iconAnchor: [17, 55]
});


/* Create marker (start at first coord) */
let marker = L.marker([17.4474, 78.3910], { icon: busIcon }).addTo(map);

/* Route: array of [lat, lng] - a small sample route you can change */
const route = [
  [17.599443309031788, 78.41663851501414], // IARE Main Gate
  [17.598809255139756, 78.4165634131632], // Service road start
  [17.598696761474837, 78.41615571740101],
  [17.596375285638064, 78.41705693962132],
  [17.594160944847264, 78.41191339617059], 
  [17.593608688338104, 78.41158080225932],
  [17.59260644073249, 78.41109800464619], 
  [17.592238266746552, 78.41059374936137], 
  [17.59204395239598, 78.40981054434451], 
  [17.591900773252544, 78.40920972950246], // Approaching Bachupally
  [17.591778048181965, 78.4090917122914], 
  [17.591604187540625, 78.40913462763477], 
  [17.59137919116824, 78.40903806811215], 
  [17.59135873693867, 78.40878057605183],
  [17.59132805559005, 78.40868401652921],
  [17.59133828270215, 78.40858745698131],
  [17.591062150345227, 78.40807247286064],
  [17.59090874329795, 78.40616274007981], 
  [17.584265648206912, 78.39772525039552],
  [17.57826331939936, 78.39032774728696], 
  [17.575838022168803, 78.3880693272791],
  [17.57150125659955, 78.38502230842546],
  [17.563236695549598, 78.38008707340865], 
  [17.56209107689337, 78.37879961310696], // Final stretch
  [17.560659043221612, 78.3753234701371], 
  [17.56037263515934, 78.37322061831102],
  [17.560577212392907, 78.37013071358697], 
  [17.560781789381917, 78.36686914740025], 
  [17.558613261322936, 78.36390798856802],
  [17.555503628700595, 78.3627492742965], 
  [17.55468529545165, 78.36206262880228], 
  [17.552966783589007, 78.36146181396768], 
  [17.54997980751592, 78.36176222137141],
  [17.546010735716802, 78.36326425839003], 
  [17.540936744007464, 78.36377924251326], 
];



/* Draw polyline for route */
const poly = L.polyline(route, { color: 'blue' }).addTo(map);
map.fitBounds(poly.getBounds(), { padding: [50, 50] });

/* Simulation state */
let simIndex = 0;
let simTimer = null;
let simIntervalMs = 3000; // move every 3s
let statusEl = document.getElementById('status');
let etaEl = document.getElementById('eta');
// -------- Seat Functions --------
function updateSeatsDisplay() {
  const seatEl = document.getElementById("seats");
  console.log("Seats:", availableSeats);
  seatEl.innerText = availableSeats + "/" + totalSeats;

  if (availableSeats === 0) {
    seatEl.style.color = "red";
  } else {
    seatEl.style.color = "black";
  }
}
function updatePassengers() {
  document.getElementById("passengers").innerText = totalSeats - availableSeats;
}

function issueTicket() {
  console.log("Button clicked");
  if (availableSeats === 0) {
    document.getElementById("status").innerText = "Bus Full";
  }
  if (availableSeats === 0) {
    document.getElementById("issueBtn").disabled = true;
  }
  if (availableSeats > 0) {
    availableSeats--;
    updateSeatsDisplay();
    updatePassengers();
  } else {
    alert("Bus Full!");
  }
}

function cancelTicket() {
  document.getElementById("issueBtn").disabled = false;
  if (availableSeats < totalSeats) {
    availableSeats++;
    updateSeatsDisplay();
    updatePassengers();
  }
}



/* Optional Firebase init (v8) */
let firebaseApp = null;
let firebaseDB = null;
function initFirebase() {
  if (firebaseApp) return;
  firebaseApp = firebase.initializeApp(firebaseConfig);
  firebaseDB = firebase.database();
}

/* Push position to Firebase */
function pushToFirebase(lat, lng) {
  
  if (!firebaseDB) return;
  firebaseDB.ref(dbPath).set({
    id: busId,
    lat: lat,
    lng: lng,
    timestamp: Date.now(),
    status: (simIndex === route.length - 1) ? "Arriving" : "On Route",
    seats: availableSeats
  });
}

/* Listen to Firebase for marker updates */
function listenFirebase() {
  if (!firebaseDB) return;
  firebaseDB.ref(dbPath).on('value', snapshot => {
    const val = snapshot.val();
    if (!val) return;
    const { lat, lng, status } = val;
    if (lat && lng) {
      moveMarkerSmooth([lat, lng]);
      document.getElementById('status').innerText = status || 'On Route';
    }
  });
}

/* Simple smooth movement: interpolate between current marker pos and target */
let moveAnimation = null;
function moveMarkerSmooth(targetLatLng) {
  if (moveAnimation) { clearInterval(moveAnimation); moveAnimation = null; }
  const start = marker.getLatLng();
  const end = L.latLng(targetLatLng[0], targetLatLng[1]);
  const steps = 30;
  let step = 0;
  const latStep = (end.lat - start.lat) / steps;
  const lngStep = (end.lng - start.lng) / steps;
  moveAnimation = setInterval(() => {
    step++;
    const next = L.latLng(start.lat + latStep * step, start.lng + lngStep * step);
    marker.setLatLng(next);
    if (step >= steps) {
      clearInterval(moveAnimation);
      moveAnimation = null;
    }
  }, simIntervalMs / steps);
}

/* Local simulation step */
function simStep() {
  if (simIndex >= route.length) {
    statusEl.innerText = 'Arrived';
    clearInterval(simTimer);
    simTimer = null;
    return;
  }

  const [lat, lng] = route[simIndex];

  if (firebaseEnabled) {
    pushToFirebase(lat, lng);
  } else {
    moveMarkerSmooth([lat, lng]);
    document.getElementById('status').innerText = 'On Route (local)';
  }

  // ETA calculation
  const remaining = Math.max(0, route.length - simIndex - 1);
  const etaSec = remaining * (simIntervalMs / 1000);
  etaEl.innerText = (simIndex >= route.length - 1) ? '0 s' : `${etaSec} s`;

  // ⭐ ADD ARRIVING HERE (CORRECT PLACE)
  if (simIndex === route.length - 1) {
    document.getElementById("status").innerText = "Arriving";
  }

  simIndex++;
}

/* UI wiring */
document.getElementById('startBtn').onclick = () => {
  if (simTimer) return; // already running
  // check toggle
  const useFb = document.getElementById('modeToggle').checked;
  firebaseEnabled = useFb;
  if (firebaseEnabled) {
    try {
      initFirebase();
      listenFirebase();
      document.getElementById('status').innerText = 'Connected to Firebase';
    } catch (e) {
      console.error(e);
      alert('Firebase init error. Check console.');
      firebaseEnabled = false;
      document.getElementById('modeToggle').checked = false;
    }
  } else {
    document.getElementById('status').innerText = 'Local simulation';
  }
  simIndex = 0;
  simTimer = setInterval(simStep, simIntervalMs);
  // do first step immediately
  simStep();
};

document.getElementById('resetBtn').onclick = () => {
  if (simTimer) { clearInterval(simTimer); simTimer = null; }
  simIndex = 0;
  marker.setLatLng(route[0]);
  map.setView(route[0], 13);
  document.getElementById('status').innerText = 'Idle';
  document.getElementById('eta').innerText = '—';
  availableSeats = totalSeats;
  updateSeatsDisplay();
  updatePassengers(); // (if you added passenger feature)
  document.getElementById("issueBtn").disabled = false;
};
document.getElementById("issueBtn").onclick = issueTicket;
document.getElementById("cancelBtn").onclick = cancelTicket;

/* initialize ui default */
marker.setLatLng(route[0]);
document.getElementById('busId').innerText = busId;
document.getElementById('status').innerText = 'Idle';
document.getElementById('eta').innerText = '—';
updateSeatsDisplay();
updatePassengers();

/* --------------- Notes for Firebase usage ---------------
If you toggle "Use Firebase" the script:
 - initializes Firebase with your provided config
 - writes simulated coordinates to path: /buses/bus1
 - listens to that same path to move the marker (emulates remote updates)
For testing, set Realtime DB rules to public (for quick demo):
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
(Only do public rules temporarily for demo/testing.)
--------------------------------------------------------- */
