document.addEventListener('DOMContentLoaded', function () {
  try {
    // Navbar scroll animation
    const header = document.querySelector('.site-header');
    window.addEventListener('scroll', () => {
      if (window.scrollY > 20) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
    });

    // Nav toggle (guards in case elements are absent on some pages)
    const navToggle = document.getElementById('navToggle');
    const mainNav = document.getElementById('mainNav');
    if (navToggle && mainNav) {
      navToggle.addEventListener('click', () => mainNav.classList.toggle('open'));
    }

    // Year helper
    const yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    // Small banner helper for inline messages
    function showBanner(text, isError){
      let b = document.getElementById('appBanner');
      if(!b){
        b = document.createElement('div'); b.id = 'appBanner';
        b.style.position = 'fixed'; b.style.top = '18px'; b.style.right = '18px'; b.style.padding = '12px 16px';
        b.style.borderRadius = '8px'; b.style.zIndex = 9999; b.style.boxShadow = '0 6px 18px rgba(2,6,23,0.12)';
        document.body.appendChild(b);
      }
      b.style.background = isError ? '#fee2e2' : '#ecfdf5';
      b.style.color = isError ? '#991b1b' : '#064e3b';
      b.textContent = text;
      if(b.hideTimeout) clearTimeout(b.hideTimeout);
      b.hideTimeout = setTimeout(()=>{ try{ b.remove(); }catch(e){} }, 3000);
    }

    // Contact form handler
    const contactForm = document.getElementById('contactForm');
    if (contactForm) {
      contactForm.addEventListener('submit', async e => {
        e.preventDefault();
        const submitBtn = contactForm.querySelector('button[type="submit"]');
        const data = {
          name: contactForm.elements['name'].value,
          email: contactForm.elements['email'].value,
          phone: contactForm.elements['phone'].value,
          message: contactForm.elements['message'].value,
        };
        if (submitBtn) submitBtn.disabled = true;
        try {
          const apiBase = (window.location.protocol === 'file:') ? 'http://localhost:3000' : '';
          const resp = await fetch(`${apiBase}/api/contact`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
          });
          const body = await resp.json().catch(() => null);
          if (resp.ok) {
            alert('Message sent — thank you!');
            contactForm.reset();
          } else {
            console.error('Server error', body);
            alert((body && body.error) ? body.error : 'Failed to send message.');
          }
        } catch (err) {
          console.error('Network error', err);
          alert('Could not reach the server. Make sure the backend is running on http://localhost:3000');
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }

    // Currency switcher and live FX rates (convert MAD -> USD/EUR)
    const currencySelect = document.getElementById('currencySelect');
    // fxRates holds conversion factors: 1 MAD -> x USD, 1 MAD -> x EUR
    let fxRates = { USD: 1/11, EUR: 1/11 }; // fallback if API fails
    // global caution (deposit) amount in MAD
    const CAUTION_MAD = 5000;

    async function fetchRates(){
      try{
        const cached = localStorage.getItem('fxRates');
        if(cached){
          const parsed = JSON.parse(cached);
          // 1 hour cache
          if(Date.now() - parsed.ts < 1000*60*60){
            fxRates = parsed.rates;
            return fxRates;
          }
        }
        const resp = await fetch('https://api.exchangerate.host/latest?base=MAD&symbols=USD,EUR');
        if(!resp.ok) throw new Error('Failed fetching FX');
        const j = await resp.json();
        if(j && j.rates){
          fxRates = { USD: j.rates.USD || fxRates.USD, EUR: j.rates.EUR || fxRates.EUR };
          try{ localStorage.setItem('fxRates', JSON.stringify({ rates: fxRates, ts: Date.now() })); }catch(e){}
        }
      }catch(err){
        console.warn('FX fetch failed, using fallback rates', err);
      }
      return fxRates;
    }

    // API endpoint helpers: try same-origin first, then localhost fallback.
    function getApiEndpoints(){
      if(window.location.protocol === 'file:'){
        return ['http://localhost:3000/api/reserve', 'http://127.0.0.1:3000/api/reserve'];
      }
      // when served from http(s), prefer relative path then fallback to localhost (useful during dev)
      return ['/api/reserve', 'http://localhost:3000/api/reserve', 'http://127.0.0.1:3000/api/reserve'];
    }

    function savePendingReservation(data){
      try{
        const raw = localStorage.getItem('pendingReservations');
        const arr = raw ? JSON.parse(raw) : [];
        arr.push(Object.assign({ ts: Date.now() }, data));
        localStorage.setItem('pendingReservations', JSON.stringify(arr));
      }catch(e){ console.warn('Failed saving pending reservation', e); }
    }

    async function retryPendingReservations(){
      try{
        const raw = localStorage.getItem('pendingReservations');
        if(!raw) return;
        let arr = JSON.parse(raw);
        if(!arr || !arr.length) return;
        const endpoints = getApiEndpoints();
        const remaining = [];
        for(const item of arr){
          let sent = false;
          for(const ep of endpoints){
            try{
              const resp = await fetch(ep, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) });
              if(resp && resp.ok){ sent = true; break; }
            }catch(e){ /* try next endpoint */ }
          }
          if(!sent) remaining.push(item);
        }
        if(remaining.length) localStorage.setItem('pendingReservations', JSON.stringify(remaining)); else localStorage.removeItem('pendingReservations');
      }catch(e){ console.warn('Retry pending reservations failed', e); }
    }

    async function postWithFallbackReservation(data){
      const endpoints = getApiEndpoints();
      for(const ep of endpoints){
        try{
          const resp = await fetch(ep, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
          if(resp && resp.ok){
            return { ok:true, endpoint: ep, response: await resp.json().catch(()=>null) };
          }
          // if server returned non-ok, continue to try other endpoints
        }catch(err){
          // network error - try next endpoint
        }
      }
      // all attempts failed: save locally and return fallback status
      savePendingReservation(data);
      return { ok:false, savedLocal:true };
    }

    function formatPrice(valMad, curr){
      if(curr === 'MAD') return Math.round(valMad) + ' MAD';
      const rate = fxRates[curr] || (1/11);
      const converted = (valMad * rate);
      if(curr === 'USD') return '$' + (Math.round(converted*100)/100).toFixed(2);
      if(curr === 'EUR') return '€' + (Math.round(converted*100)/100).toFixed(2);
      return valMad + ' MAD';
    }

    function formatRange(minMad, maxMad, curr){
      if(minMad == null) minMad = 0; if(maxMad == null) maxMad = minMad;
      if(curr === 'MAD') return `${Math.round(minMad)} - ${Math.round(maxMad)} MAD`;
      const rate = fxRates[curr] || (1/11);
      const mn = (Math.round((minMad * rate)*100)/100).toFixed(2);
      const mx = (Math.round((maxMad * rate)*100)/100).toFixed(2);
      if(curr === 'USD') return `$${mn} - $${mx}`;
      if(curr === 'EUR') return `€${mn} - €${mx}`;
      return `${Math.round(minMad)} - ${Math.round(maxMad)} MAD`;
    }

    function updatePrices(curr) {
      // update any elements with class .price (if present)
      document.querySelectorAll('.price').forEach(p => {
        const base = Number(p.getAttribute('data-price')) || 0; // stored in MAD
        const span = p.querySelector('.price-value');
        const currencySpan = p.querySelector('.currency');
        if (span) span.textContent = (curr === 'MAD') ? Math.round(base) : (Math.round((base * (fxRates[curr] || (1/11))) * 100) / 100).toFixed(2);
        if (currencySpan) currencySpan.textContent = curr;
      });
    }

    if (currencySelect) {
      const saved = localStorage.getItem('currency') || 'MAD';
      currencySelect.value = saved;
      // fetch latest rates, then update UI
      fetchRates().then(()=> updatePrices(saved));
      currencySelect.addEventListener('change', () => {
        const cur = currencySelect.value || 'MAD';
        localStorage.setItem('currency', cur);
        updatePrices(cur);
      });
      // Keep open on hover
      currencySelect.addEventListener('mouseenter', () => {
        currencySelect.size = 3;
      });
      currencySelect.addEventListener('mouseleave', () => {
        currencySelect.size = 1;
        currencySelect.blur();
      });
    } else {
      // still fetch rates in background for formatting functions
      fetchRates();
    }
    // Try to resend any pending reservations saved locally (if any)
    retryPendingReservations();

    // Booking form handler: navigate to results page
    const bookingForm = document.getElementById('bookingForm');
    if (bookingForm) {
      bookingForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const start = bookingForm.elements['start'].value;
        const end = bookingForm.elements['end'].value;
        const passengers = bookingForm.elements['passengers'].value || 1;
        if (!start || !end) { alert('Please provide pickup and return times.'); return; }
        const cur = (currencySelect && currencySelect.value) || localStorage.getItem('currency') || 'MAD';
        const q = new URLSearchParams({ start, end, passengers, currency: cur }).toString();
        window.location.href = 'results.html?' + q;
      });
    }

    // Fleet data
    const fleetData = [
      { id: 'sedan', title: 'Renault Clio', desc: 'Comfort for up to 3 passengers.', extra: 'Essence · 4 seats', price: 350, img: 'assets/Clio5.jpeg' },
      { id: 'executive', title: 'Volkswagen T-Roc', desc: 'Premium experience for business travel.', extra: 'Diesel · 4 seats', price: 650, img: 'assets/Tiguan.jpeg' },
      { id: 'minivan', title: 'Dacia Jogger', desc: 'Spacious option for groups and luggage.', extra: 'Essence · 7 seats', price: 400, img: 'assets/Dacia-Jogger.jpeg' },
      { id: 'suv', title: 'Dacia Duster', desc: 'More space and power for families.', extra: 'Essence · 5 seats', price: 450, img: 'assets/Dacia-Duster.jpeg' },
      { id: 'lux', title: 'MG', desc: 'Top-tier comfort and amenities.', extra: 'Electric · 4 seats', price: 420, img: 'assets/MG-4.jpeg' },
      { id: 'van', title: 'Fiat 500', desc: 'Small and economical.', extra: 'Essence · 4 seats', price: 300, img: 'assets/Fiat-500.jpeg' },
      { id: 'dacia-logan', title: 'Dacia Logan', desc: 'Reliable and economical.', extra: 'Essence · 4 seats', price: 300, img: 'assets/Dacia-Logan.jpeg' },
      { id: 'minibus', title: 'Dacia Sandiro', desc: 'Large groups and long trips.', extra: 'Diesel · 4 seats', price: 300, img: 'assets/Dacia-Sandiro.jpeg' }
    ];

    // Results page rendering
    const resultsList = document.getElementById('resultsList');
    if (resultsList) {
      const params = new URLSearchParams(window.location.search);
      const start = params.get('start');
      const end = params.get('end');
      const passengers = params.get('passengers') || 1;
      const cur = params.get('currency') || localStorage.getItem('currency') || 'MAD';
      const infoEl = document.getElementById('resultsInfo');
      if (infoEl) infoEl.textContent = `From ${start ? new Date(start).toLocaleString() : '?'} to ${end ? new Date(end).toLocaleString() : '?'} — Passengers: ${passengers} — Currency: ${cur}`;
      if (currencySelect) currencySelect.value = cur;
      function render() {
        resultsList.innerHTML = '';
        fleetData.forEach(car => {
          const wrapper = document.createElement('div'); wrapper.className = 'car-item';
          const img = document.createElement('img'); img.src = car.img; img.alt = car.title;
          const body = document.createElement('div'); body.className = 'car-body';
          const h = document.createElement('h4'); h.textContent = car.title;
          const p = document.createElement('p'); p.className = 'car-meta'; p.textContent = car.desc;
          const info = document.createElement('p'); info.className = 'car-info'; 
          info.textContent = car.extra + ' • Automatic • Free second driver • Unlimited mileage • Delivery: Airport / City / Hotel • Baby seat available';
          body.appendChild(h); body.appendChild(p); body.appendChild(info);
            const priceDiv = document.createElement('div'); priceDiv.className = 'car-price';
            // display price or range
            if (car.minPriceMad != null || car.maxPriceMad != null) {
              const mn = car.minPriceMad != null ? car.minPriceMad : car.price;
              const mx = car.maxPriceMad != null ? car.maxPriceMad : car.price;
              priceDiv.textContent = formatRange(mn, mx, cur);
            } else {
              priceDiv.textContent = formatPrice(car.price, cur);
            }
          const btn = document.createElement('button'); btn.className = 'btn primary'; btn.textContent = 'Choose';
        btn.addEventListener('click', () => {
          const q = new URLSearchParams({ start, end, passengers, currency: cur, car: car.id }).toString();
          window.location.href = 'extras.html?' + q;
        });
          const rightWrap = document.createElement('div'); rightWrap.style.display = 'flex'; rightWrap.style.flexDirection = 'column'; rightWrap.style.alignItems = 'flex-end';
          rightWrap.appendChild(priceDiv); rightWrap.appendChild(btn);
          wrapper.appendChild(img); wrapper.appendChild(body); wrapper.appendChild(rightWrap);
          resultsList.appendChild(wrapper);
        });
      }
      render();
      if (currencySelect) {
        currencySelect.addEventListener('change', () => {
          const newCur = currencySelect.value; localStorage.setItem('currency', newCur);
          // re-render results so prices and caution notes update
          render();
        });
      }
    }

    // Details page rendering and reservation submit
    const detailsContainer = document.getElementById('detailsContainer');
    if (detailsContainer) {
      const params = new URLSearchParams(window.location.search);
      const start = params.get('start');
      const end = params.get('end');
      const passengers = params.get('passengers') || 1;
      const cur = params.get('currency') || localStorage.getItem('currency') || 'MAD';
      const carId = params.get('car');
      const extrasParam = params.get('extras') || '';
      const selectedExtras = extrasParam.split(',').filter(e => e.length > 0);
      const car = fleetData.find(c => c.id === carId) || fleetData[0];
      
      const includedFeatures = `
        <div class="included-features">
          <h4>Included in price:</h4>
          <div class="features-grid">
            <span>✓ Full Insurance</span>
            <span>✓ Automatic / Manual transmission</span>
            <span>✓ Free second driver</span>
            <span>✓ Unlimited mileage</span>
            <span>✓ Delivery: Airport / City / Hotel</span>
            <span>✓ Baby seat available</span>
          </div>
        </div>
      `;
      
      const extraOptions = [
        { id: 'insurance', name: 'Assurance avec rachat de la franchise', price: 5 * 11 },
        { id: 'automatic', name: 'Automatic Transmission Upgrade', price: 5 * 11 },
        { id: 'wifi', name: 'Portable WIFI Hotspot', price: 2 * 11 },
        { id: 'gps', name: 'GPS Navigation System', price: 1 * 11 },
        { id: 'driver', name: 'With Professional Driver', price: 20 * 11 }
      ];

      let days = 1;
      try {
        const s = new Date(start); const e = new Date(end); const diff = e - s;
        if (diff > 0) days = Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
      } catch (err) { days = 1; }

      let extrasTotalMad = 0;
      selectedExtras.forEach(extraId => {
        const opt = extraOptions.find(o => o.id === extraId);
        if (opt) extrasTotalMad += opt.price * days;
      });
      
      const amountMad = car.price * days + extrasTotalMad;
      const hasInsurance = selectedExtras.includes('insurance');
      detailsContainer.innerHTML = '';
      const card = document.createElement('div'); card.className = 'details-card';
      const imgWrap = document.createElement('div'); const img = document.createElement('img'); img.src = car.img; img.alt = car.title; imgWrap.appendChild(img);
      const body = document.createElement('div');
      const title = document.createElement('h3'); title.textContent = car.title;
  const desc = document.createElement('p'); desc.textContent = car.desc;
  const extraEl = document.createElement('p'); extraEl.className = 'muted'; extraEl.textContent = car.extra || '';
      const meta = document.createElement('p'); meta.className = 'muted'; meta.textContent = `From ${start ? new Date(start).toLocaleString() : '?'} to ${end ? new Date(end).toLocaleString() : '?'} — ${days} day(s)`;
    const priceLine = document.createElement('p'); priceLine.innerHTML = `Total: <strong>${formatPrice(amountMad, cur)}</strong> <span class="muted">(${days} day(s) × ${formatPrice(car.price, cur)} per day)</span>`;
  body.appendChild(title); body.appendChild(desc); body.appendChild(extraEl); body.appendChild(meta); body.appendChild(priceLine);
  
  const feats = document.createElement('div');
  feats.innerHTML = includedFeatures;
  body.appendChild(feats);
    // show caution/deposit only if insurance NOT selected
    if(!hasInsurance){
      const cautionLine = document.createElement('p'); cautionLine.className = 'muted';
      cautionLine.textContent = 'Caution (deposit): ' + formatPrice(CAUTION_MAD, cur) + ' — returned after inspection.';
      body.appendChild(cautionLine);
    }
      const form = document.createElement('form'); form.className = 'reserve-form';
      form.innerHTML = `
        <label>Name <input name="name" required /></label>
        <label>Email <input name="email" type="email" required /></label>
        <label>Phone <input name="phone" /></label>
        <label>Flight Number <input name="flightNumber" placeholder="Optional - for airport pickup" /></label>
        <div class="reserve-actions">
          <button type="submit" class="btn primary">Send reservation</button>
          <a class="btn ghost" href="results.html?${new URLSearchParams({ start, end, passengers, currency: cur }).toString()}">Back</a>
        </div>
      `;
      body.appendChild(form); card.appendChild(imgWrap); card.appendChild(body); detailsContainer.appendChild(card);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = form.elements['name'].value;
        const email = form.elements['email'].value;
        const phone = form.elements['phone'].value;
        const flight = form.elements['flightNumber'].value || '';
        
        let message = `*New Car Reservation Request*\n\n`;
        message += `🚗 *Car:* ${car.title}\n`;
        message += `📅 *Dates:* ${new Date(start).toLocaleString()} → ${new Date(end).toLocaleString()}\n`;
        message += `⏱ *Duration:* ${days} day(s)\n`;
        message += `💵 *Total:* ${formatPrice(amountMad, cur)}\n\n`;
        message += `👤 *Name:* ${name}\n`;
        message += `📧 *Email:* ${email}\n`;
        message += `📱 *Phone:* ${phone}\n`;
        if(flight) message += `✈️ *Flight Number:* ${flight}\n\n`;
        if(selectedExtras.length > 0) {
          message += `✅ *Selected Extras:*\n`;
          selectedExtras.forEach(ex => {
            const opt = extraOptions.find(o => o.id === ex);
            if(opt) message += ` - ${opt.name}\n`;
          });
        }

        const payload = {
          name,
          email,
          phone,
          carId: car.id,
          start,
          end,
          passengers,
          currency: cur,
          amount: amountMad,
          extras: selectedExtras
        };

        postWithFallbackReservation(payload).then(result => {
          if(result && result.ok){
            showBanner('Reservation sent successfully', false);
            form.reset();
          } else {
            showBanner('Reservation saved locally (offline).', false);
          }
        }).catch(err => {
          console.error('Reservation submission failed', err);
          showBanner('Failed to submit reservation.', true);
          savePendingReservation(payload);
        });
      });
    }

    // Extras page logic
    const extrasList = document.getElementById('extrasList');
    if (extrasList) {
      const params = new URLSearchParams(window.location.search);
      const start = params.get('start');
      const end = params.get('end');
      const passengers = params.get('passengers') || 1;
      const cur = params.get('currency') || localStorage.getItem('currency') || 'MAD';
      const carId = params.get('car');
      const car = fleetData.find(c => c.id === carId) || fleetData[0];
      
      let days = 1;
      try {
        const s = new Date(start); const e = new Date(end); const diff = e - s;
        if (diff > 0) days = Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
      } catch (err) { days = 1; }

      const extraOptions = [
        { id: 'insurance', name: 'Assurance avec rachat de la franchise', price: 5 * 11, tooltip: 'With this option you will NOT have to pay the 5000 MAD security deposit. Full coverage for any damages.' },
        { id: 'automatic', name: 'Automatic Transmission Upgrade', price: 5 * 11 },
        { id: 'wifi', name: 'Portable WIFI Hotspot', price: 2 * 11 },
        { id: 'gps', name: 'GPS Navigation System', price: 1 * 11 },
        { id: 'driver', name: 'With Professional Driver', price: 20 * 11 }
      ];

      let selectedExtras = {};
      const infoEl = document.getElementById('extrasInfo');
      if (infoEl) infoEl.textContent = `${car.title} — ${days} day(s) — All prices are per day`;
      
      const backBtn = document.getElementById('backBtn');
      if (backBtn) backBtn.href = `results.html?${new URLSearchParams({ start, end, passengers, currency: cur }).toString()}`;

      if (currencySelect) currencySelect.value = cur;

      function renderExtras() {
        extrasList.innerHTML = '';
        
        extraOptions.forEach(opt => {
          const item = document.createElement('div');
          item.className = 'extra-item';

          const checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.id = `extra-${opt.id}`;
          checkbox.checked = selectedExtras[opt.id] || false;
          
          const label = document.createElement('label');
          label.htmlFor = `extra-${opt.id}`;
          
          const nameSpan = document.createElement('span');
          nameSpan.className = 'extra-name';
          nameSpan.textContent = opt.name;
          
          if (opt.tooltip) {
            nameSpan.classList.add('has-tooltip');
            const tooltip = document.createElement('span');
            tooltip.className = 'tooltip';
            tooltip.textContent = opt.tooltip;
            nameSpan.appendChild(tooltip);
          }
          
          const priceSpan = document.createElement('span');
          priceSpan.className = 'extra-price';
          priceSpan.textContent = formatPrice(opt.price, cur) + ' / day';
          
          label.appendChild(nameSpan);
          label.appendChild(priceSpan);
          
          item.appendChild(checkbox);
          item.appendChild(label);
          extrasList.appendChild(item);

          checkbox.addEventListener('change', () => {
            selectedExtras[opt.id] = checkbox.checked;
            updateSummary();
          });
        });
      }

      function updateSummary() {
        const summaryEl = document.getElementById('summaryDetails');
        let totalExtra = 0;
        let lines = [];
        
        lines.push(`<div class="summary-line"><span>Base price (${days} days)</span><span>${formatPrice(car.price * days, cur)}</span></div>`);
        
        extraOptions.forEach(opt => {
          if (selectedExtras[opt.id]) {
            const extraTotal = opt.price * days;
            totalExtra += extraTotal;
            lines.push(`<div class="summary-line"><span>${opt.name}</span><span>+ ${formatPrice(extraTotal, cur)}</span></div>`);
          }
        });
        
        const showDeposit = !selectedExtras['insurance'];
        if (showDeposit) {
          lines.push(`<div class="summary-line deposit-line"><span>Security deposit (refundable)</span><span>${formatPrice(CAUTION_MAD, cur)}</span></div>`);
        } else {
          lines.push(`<div class="summary-line insurance-note"><span>✓ Deposit waived with full insurance</span><span>—</span></div>`);
        }
        
        lines.push(`<div class="summary-line total-line"><span><strong>Total Amount</strong></span><span><strong>${formatPrice((car.price * days) + totalExtra, cur)}</strong></span></div>`);
        
        summaryEl.innerHTML = lines.join('');
      }

      renderExtras();
      updateSummary();
      
      if (currencySelect) {
        currencySelect.addEventListener('change', () => {
          const newCur = currencySelect.value; 
          localStorage.setItem('currency', newCur);
          renderExtras();
          updateSummary();
        });
      }

      const extrasForm = document.getElementById('extrasForm');
      if (extrasForm) {
        extrasForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const extrasParam = Object.keys(selectedExtras).filter(k => selectedExtras[k]).join(',');
          const q = new URLSearchParams({ 
            start, end, passengers, currency: cur, car: carId, extras: extrasParam 
          }).toString();
          window.location.href = 'details.html?' + q;
        });
      }
    }

  } catch (err) {
    console.error('Initialization error', err);
    const detailsContainerErr = document.getElementById('detailsContainer');
    if (detailsContainerErr) { detailsContainerErr.innerHTML = '<p class="muted">An error occurred while initializing the page. Check console for details.</p>'; }
  }
});
