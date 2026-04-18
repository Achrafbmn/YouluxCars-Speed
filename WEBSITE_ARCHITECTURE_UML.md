%%{init: {'theme':'neutral', 'themeVariables': { 'primaryColor': '#eff6ff', 'primaryBorderColor': '#2563eb', 'lineColor': '#2563eb' } } }%%
flowchart TB
    subgraph "YouLux Cars Speed Website Architecture"
        
        subgraph "CLIENT SIDE (All files run locally - No server required)"
            direction TB
            index.html[index.html<br/><small>Home / Landing Page</small>]
            results.html[results.html<br/><small>Search Results Page</small>]
            extras.html[extras.html<br/><small>Addons & Extras Page</small>]
            details.html[details.html<br/><small>Booking & Final Page</small>]
            
            css[css/styles.css<br/><small>Styles + Animations</small>]
            js[js/script.js<br/><small>Full logic & business code</small>]
            
            assets[assets/ folder<br/><small>Images Logos Cars</small>]
        end
        
        subgraph "USER FLOW"
            direction LR
            A[User opens<br/>index.html] --> B[Fill dates, passengers]
            B --> C[Click Search<br/>→ results.html]
            C --> D[Select a car<br/>→ extras.html]
            D --> E[Choose options<br/>→ details.html]
            E --> F[Fill personal info]
            F --> G[Click Send Reservation<br/>→ WhatsApp Opens]
        end
        
        subgraph "javascript / js/script.js MODULES"
            direction TB
            Navbar[Navbar + Scroll Animations]
            Currency[Currency Switcher MAD/USD/EUR]
            Fleet[Fleet Data Management]
            Booking[Booking Flow Logic]
            Pricing[Price Calculations]
            Extras[Extras Addons Logic]
            WhatsApp[WhatsApp Integration]
        end
        
        subgraph "EXTERNAL INTEGRATIONS"
            WhatsAppAPI[WhatsApp Messenger<br/>Direct Link API]
            ExchangeAPI[Exchange Rate API<br/>Live Currency Rates]
        end
        
        subgraph "FEATURES INCLUDED"
            direction LR
            feat1[✅ Full insurance option]
            feat2[✅ Automatic transmission option]
            feat3[✅ WIFI + GPS + Driver options]
            feat4[✅ Unlimited mileage]
            feat5[✅ Airport delivery]
            feat6[✅ Baby seat available]
        end
    end

    %% Connections
    index.html --> js
    results.html --> js
    extras.html --> js
    details.html --> js
    
    js --> Currency
    js --> Navbar
    js --> Fleet
    js --> Booking
    js --> Pricing
    js --> Extras
    js --> WhatsApp
    
    js --> ExchangeAPI
    WhatsApp --> WhatsAppAPI
    
    style A fill:#ecfdf5,stroke:#059669
    style G fill:#dbeafe,stroke:#2563eb
```

---

# ✅ Full UML Architecture Diagram

## 📋 Technical Summary:

| Type | Details |
|---|---|
| **Website Type** | Pure Client Side Static Website |
| **No Server Required** | ✅ Runs 100% offline, open index.html directly |
| **Backend** | ❌ NO Node.js / NO npm / NO server needed |
| **Database** | ❌ None |
| **Payments** | ❌ None |
| **Reservations** | ✅ Send directly via WhatsApp API |

---

## 🔄 Complete User Workflow:

```mermaid
sequenceDiagram
    participant User
    participant index.html
    participant results.html
    participant extras.html
    participant details.html
    participant WhatsApp

    User->>index.html: Open website
    index.html->>User: Show search form
    User->>index.html: Enter dates + passengers
    index.html->>results.html: Navigate with parameters
    results.html->>User: Show available cars
    User->>results.html: Select desired car
    results.html->>extras.html: Navigate
    extras.html->>User: Show extra options
    User->>extras.html: Select addons
    extras.html->>details.html: Navigate
    details.html->>User: Show final summary
    User->>details.html: Enter contact info
    details.html->>WhatsApp: Open with full reservation pre-filled
    WhatsApp->>User: Client sends message directly to owner
```

---

## 📦 File Structure Map:

```
YouLux-Cars-Speed/
├── index.html          ✅ Home page
├── results.html        ✅ Cars search results
├── extras.html         ✅ Addons & options
├── details.html        ✅ Final booking page
├── css/
│   └── styles.css      ✅ All styles + animations
├── js/
│   └── script.js       ✅ Full business logic
├── assets/             ✅ All images/logos/cars
└── README.md
```

---

## 🚀 Ready to deploy:
✅ Can be hosted on any static hosting  
✅ Can run from USB stick / folder / desktop  
✅ Works on all browsers: Chrome, Edge, Firefox  
✅ Fully responsive mobile design  
✅ All animations and effects are client side