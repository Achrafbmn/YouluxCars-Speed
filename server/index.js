require('dotenv').config();
const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve the static frontend from the project root so the site and API can run on the same origin.
const FRONTEND_ROOT = path.join(__dirname, '..');
app.use(express.static(FRONTEND_ROOT));

const STORAGE_PATH = path.join(__dirname, 'bookings.json');
const RESERVATION_PATH = path.join(__dirname, 'reservation.json');

function saveFallback(data){
  let arr = [];
  try{
    if(fs.existsSync(STORAGE_PATH)){
      const raw = fs.readFileSync(STORAGE_PATH,'utf8')||'[]';
      arr = JSON.parse(raw);
    }
  }catch(e){
    console.error('Failed reading storage file', e);
    arr = [];
  }
  arr.push(data);
  try{
    fs.writeFileSync(STORAGE_PATH, JSON.stringify(arr, null, 2), 'utf8');
  }catch(e){
    console.error('Failed writing storage file', e);
  }
}

function getTransporter(){
  // Use explicit SMTP settings if provided
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = process.env.SMTP_PORT;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  if(smtpHost && smtpUser){
    return nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort ? Number(smtpPort) : 587,
      secure: smtpPort==465, // true for 465, false for other ports
      auth: {
        user: smtpUser,
        pass: smtpPass
      }
    });
  }

  // If nothing configured, return null and we fall back to file storage
  return null;
}

const transporter = getTransporter();

app.post('/api/contact', async (req, res) => {
  const { name, email, phone, message } = req.body || {};
  if(!name || !email || !message){
    return res.status(400).json({ success:false, error:'name, email and message are required' });
  }

  const toEmail = process.env.TO_EMAIL || 'AchrafBourraman@gmail.com';
  const fromEmail = process.env.FROM_EMAIL || (process.env.SMTP_USER || 'no-reply@example.com');

  const mailSubject = `New contact request from ${name}`;
  const mailText = `Name: ${name}\nEmail: ${email}\nPhone: ${phone || ''}\n\nMessage:\n${message}`;
  const mailHtml = `<p><strong>Name:</strong> ${name}</p><p><strong>Email:</strong> ${email}</p><p><strong>Phone:</strong> ${phone || ''}</p><p><strong>Message:</strong><br/>${message.replace(/\n/g,'<br/>')}</p>`;

  const payload = {
    timestamp: new Date().toISOString(),
    name, email, phone, message
  };

  if(transporter){
    const mailOptions = {
      from: fromEmail,
      to: toEmail,
      subject: mailSubject,
      text: mailText,
      html: mailHtml
    };

    try{
      const info = await transporter.sendMail(mailOptions);
      console.log('Email sent:', info && info.messageId);
      // also save a local copy
      saveFallback(Object.assign({ sent: true, messageId: info && info.messageId }, payload));
      return res.json({ success:true, sent:true, info: info });
    }catch(err){
      console.error('Error sending email, falling back to file storage', err);
      saveFallback(Object.assign({ sent: false, error: String(err) }, payload));
      return res.status(500).json({ success:false, sent:false, error: 'Failed to send email, saved locally' });
    }
  }

  // No transporter configured — fallback to storing the request locally
  saveFallback(payload);
  console.warn('No SMTP configured, saved contact to local bookings.json');
  return res.status(202).json({ success:true, saved:true, message:'No SMTP configured; saved locally.' });
});

app.get('/health', (req,res)=>res.json({ok:true, time: new Date().toISOString()}));

// Dev helper: list saved bookings (fallback storage). Not for production.
app.get('/api/bookings', (req, res) => {
  try{
    if(fs.existsSync(STORAGE_PATH)){
      const raw = fs.readFileSync(STORAGE_PATH,'utf8') || '[]';
      const data = JSON.parse(raw);
      return res.json({ ok: true, count: data.length, bookings: data });
    }
    return res.json({ ok:true, count:0, bookings: [] });
  }catch(err){
    console.error('Failed reading bookings', err);
    return res.status(500).json({ ok:false, error: String(err) });
  }
});

// Accept reservations and save them to reservation.json (dev storage)
app.post('/api/reserve', (req, res) => {
  const { name, email, phone, carId, start, end, passengers, currency, amount } = req.body || {};
  if(!name || !email || !carId || !start || !end){
    return res.status(400).json({ success:false, error:'name, email, carId, start and end are required' });
  }
  const entry = Object.assign({ timestamp: new Date().toISOString() }, { name, email, phone, carId, start, end, passengers, currency, amount });
  try{
    let arr = [];
    if(fs.existsSync(RESERVATION_PATH)){
      const raw = fs.readFileSync(RESERVATION_PATH,'utf8') || '[]';
      arr = JSON.parse(raw);
    }
    arr.push(entry);
    fs.writeFileSync(RESERVATION_PATH, JSON.stringify(arr, null, 2), 'utf8');
    console.log('Reservation saved:', entry);
    return res.json({ success:true, saved:true });
  }catch(err){
    console.error('Failed to save reservation', err);
    return res.status(500).json({ success:false, error: String(err) });
  }
});

app.listen(PORT, ()=>{
  console.log(`Contact API listening on http://localhost:${PORT}`);
  if(!transporter){
    console.log('No SMTP transporter configured. Set SMTP_HOST, SMTP_USER and SMTP_PASS (or use .env) to enable email sending.');
  }
});
