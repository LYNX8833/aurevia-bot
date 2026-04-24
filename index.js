const express = require("express");
const QRCode = require("qrcode");
const {
  default: makeWASocket,
  useMultiFileAuthState,
} = require("@whiskeysockets/baileys");

const app = express();
const PORT = process.env.PORT || 3000;

const sessions = {};

async function startSession(user) {
  const { state, saveCreds } = await useMultiFileAuthState(`./sessions/${user}`);

  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: false,
  });

  sessions[user] = { sock, qr: null };

  sock.ev.on("connection.update", (update) => {
    const { qr, connection } = update;

    if (qr) {
      sessions[user].qr = qr;
    }

    if (connection === "open") {
      console.log(user + " connected");
    }

    if (connection === "close") {
      console.log(user + " disconnected");
      delete sessions[user];
    }
  });

  sock.ev.on("creds.update", saveCreds);
}

app.get("/", (req, res) => {
  res.send("Aurevia Bot Panel Running 🚀");
});

app.get("/pair", async (req, res) => {
  const user = req.query.user;

  if (!user) return res.send("Add ?user=name");

  if (!sessions[user]) {
    await startSession(user);
  }

  const session = sessions[user];

  if (!session.qr) {
    return res.send("Generating QR... refresh");
  }

  const qr = await QRCode.toDataURL(session.qr);

  res.send(`<img src="${qr}" />`);
});

app.listen(PORT, () => {
  console.log("Server running on " + PORT);
});