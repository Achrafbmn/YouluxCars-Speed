# Driver Cars — Demo static site

This is a small static scaffold that reproduces the visual layout of an example driver/car service website.

What you get:
- `index.html` — main page
- `css/styles.css` — styles
- `js/script.js` — small interactive bits (mobile nav toggle, demo form)
- `assets/` — small SVG placeholders (logo, car images)

How to preview
1. Open `index.html` in your browser (double-click or right-click -> Open with).
2. Or run a simple static server (recommended) — for example with Python 3:

```powershell
python -m http.server 8000
# then open http://localhost:8000 in your browser
```

Notes and next steps
- Replace placeholder images with real photos used on the target site.
- Add translations, backend endpoints for the contact form and booking, and any analytics.
- If you want a near-exact visual match I can extract colors, spacing and rebuild with real assets and responsive tweaks.

Backend (contact/booking)
1. A small Node/Express backend is included in the `server/` folder. It exposes POST /api/contact.
2. By default the backend will attempt to send an email using SMTP (configured via environment variables). If SMTP is not configured it will save incoming submissions to `server/bookings.json`.

Quick start (Windows / PowerShell)

1) Install dependencies:

```powershell
cd 'c:\Users\Lenovo\OneDrive\Bureau\Youness-Cousin'
npm install
```

2) Create a `.env` file at the project root (you can copy `.env.example`) and set SMTP values if you want emails sent. Example for Gmail (requires an app password):

```
PORT=3000
TO_EMAIL=AchrafBourraman@gmail.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@gmail.com
SMTP_PASS=your_app_password
FROM_EMAIL=your@gmail.com
```

3) Start the backend:

```powershell
npm start
# server will run on http://localhost:3000
```

4) Serve the static files (if you're not opening `index.html` directly). Example using Python's simple server:

```powershell
# in a separate terminal
cd 'c:\Users\Lenovo\OneDrive\Bureau\Youness-Cousin'
python -m http.server 8000
# open http://localhost:8000
```

Notes
- If you run the frontend from a different origin than the backend (for example http://localhost:8000 for the static files and http://localhost:3000 for the API) CORS is already enabled on the backend.
- For production you should secure the backend (rate limiting, captcha, authentication for bookings dashboard), and use a proper email provider or transactional email service.

License & caution
This project reproduces general layout and style only. Do not copy copyrighted images or proprietary content from the reference site without permission.
