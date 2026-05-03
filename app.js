require("dotenv").config();
const express = require("express");
const db = require("./db");
const session = require("express-session");

const app = express();
app.use(express.json());

// 🔐 Session
app.use(session({
  secret: "bus-secret",
  resave: false,
  saveUninitialized: true
}));

// 🎨 Main Route
app.get("/", (req, res) => {

  // 🔐 Login Page
  if (!req.session.user) {
    return res.send(`
      <html>
      <head>
        <title>Login</title>
        <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
      </head>
      <body class="d-flex justify-content-center align-items-center vh-100 bg-light">

        <div class="card p-4 shadow" style="width:300px;">
          <h4 class="text-center mb-3">Login</h4>

          <input id="user" class="form-control mb-2" placeholder="Username">
          <input id="pass" type="password" class="form-control mb-3" placeholder="Password">

          <button class="btn btn-primary w-100 mb-2" onclick="login()">Login</button>
          <button class="btn btn-outline-secondary w-100" onclick="register()">Register</button>
        </div>

        <script>
          async function login() {
            const username = user.value;
            const password = pass.value;

            const res = await fetch("/login", {
              method: "POST",
              headers: {"Content-Type":"application/json"},
              body: JSON.stringify({username, password})
            });

            alert(await res.text());
            location.reload();
          }

          async function register() {
            const username = user.value;
            const password = pass.value;

            const res = await fetch("/register", {
              method: "POST",
              headers: {"Content-Type":"application/json"},
              body: JSON.stringify({username, password})
            });

            alert(await res.text());
          }
        </script>

      </body>
      </html>
    `);
  }

  // 🎨 Bootstrap UI (Logged In)
  res.send(`
<html>
<head>
  <title>Bus Booking</title>
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">

  <style>
    body { background:#f8f9fa; }

    .seat {
      width:45px;
      height:45px;
      display:flex;
      align-items:center;
      justify-content:center;
      border-radius:6px;
      cursor:pointer;
      font-weight:bold;
    }

    .available { background:#28a745; color:white; }
    .booked { background:#dc3545; color:white; cursor:not-allowed; }

    .seat:hover { transform:scale(1.1); }
  </style>
</head>

<body>

<nav class="navbar navbar-dark bg-primary px-3">
  <span class="navbar-brand">🚌 Bus Booking</span>
  <div class="text-white">
    Welcome ${req.session.user}
    <button class="btn btn-light btn-sm ms-2" onclick="logout()">Logout</button>
  </div>
</nav>

<div class="container mt-4">

  <div class="mb-3">
    <span class="badge bg-success">Available</span>
    <span class="badge bg-danger">Booked</span>
  </div>

  <div id="busList"></div>

</div>

<script>
async function loadBuses() {
  const res = await fetch("/buses");
  const buses = await res.json();

  const bookingRes = await fetch("/bookings");
  const bookings = await bookingRes.json();

  let html = "";

  buses.forEach(bus => {

    const bookedSeats = bookings
      .filter(b => b.bus_id === bus.id)
      .map(b => b.seat);

    let seatsHTML = "";

    for (let i = 1; i <= bus.total_seats; i++) {
      if (bookedSeats.includes(i)) {
        seatsHTML += '<div class="seat booked m-1">' + i + '</div>';
      } else {
        seatsHTML += '<div class="seat available m-1" onclick="book(' + bus.id + ',' + i + ')">' + i + '</div>';
      }
    }

    html += \`
      <div class="card mb-4 shadow-sm">
        <div class="card-body">
          <h5 class="card-title">\${bus.name}</h5>
          <div class="d-flex flex-wrap">\${seatsHTML}</div>
        </div>
      </div>
    \`;
  });

  document.getElementById("busList").innerHTML = html;
}

async function book(busId, seat) {
  const res = await fetch("/book", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({bus_id:busId, seat})
  });

  alert(await res.text());
  loadBuses();
}

async function logout() {
  await fetch("/logout");
  location.reload();
}

loadBuses();
</script>

</body>
</html>
`);
});

// 🔐 Register
app.post("/register", (req, res) => {
  const { username, password } = req.body;

  db.query(
    "INSERT INTO users (username, password) VALUES (?, ?)",
    [username, password],
    (err) => {
      if (err) return res.send("User exists");
      res.send("Registered successfully");
    }
  );
});

// 🔐 Login
app.post("/login", (req, res) => {
  const { username, password } = req.body;

  db.query(
    "SELECT * FROM users WHERE username=? AND password=?",
    [username, password],
    (err, result) => {
      if (result.length > 0) {
        req.session.user = username;
        res.send("Login successful");
      } else {
        res.send("Invalid credentials");
      }
    }
  );
});

// 🔐 Logout
app.get("/logout", (req, res) => {
  req.session.destroy(() => res.send("Logged out"));
});

// 🔹 APIs
app.get("/buses", (req, res) => {
  db.query("SELECT * FROM buses", (err, result) => {
    res.json(result);
  });
});

app.get("/bookings", (req, res) => {
  db.query("SELECT * FROM bookings", (err, result) => {
    res.json(result);
  });
});

// 🔹 Booking
app.post("/book", (req, res) => {
  if (!req.session.user) return res.send("Login required");

  const { bus_id, seat } = req.body;

  db.query(
    "SELECT * FROM bookings WHERE bus_id=? AND seat=?",
    [bus_id, seat],
    (err, result) => {
      if (result.length > 0) return res.send("Seat already booked");

      db.query(
        "INSERT INTO bookings (user, bus_id, seat) VALUES (?, ?, ?)",
        [req.session.user, bus_id, seat],
        () => res.send("Seat booked")
      );
    }
  );
});

// 🔹 Start
app.listen(process.env.PORT, "0.0.0.0", () => {
  console.log("Server running on port " + process.env.PORT);
});
