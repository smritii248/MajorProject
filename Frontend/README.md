# EcoThread 


## Layout

```
src/
  App.jsx                  page routing (which screen is showing)
  main.jsx                 entry point

  components/               small reusable pieces
    StatusBar.jsx
    BottomNav.jsx
    Pill.jsx                filter chip (All / Donate / Sell ...)
    Tag.jsx                 colored badge (Reusable, Donate, ...)
    StatCard.jsx            small metric tile

  screens/                  one file per full page
    HomeScreen.jsx           Assess a garment
    ReportScreen.jsx         Garment report
    PlacesScreen.jsx         Nearby places
    MarketScreen.jsx         Marketplace
    ProfileScreen.jsx        placeholder
```

## Run it

```bash
npm install
npm run dev
```

Open the printed `http://localhost:5173/` link.

## Local demo login

To enter the app without a registered account during local development, set
`VITE_DEMO_AUTH=true` in `Frontend/.env.local`:

```env
VITE_DEMO_AUTH=true
```

Restart Vite after changing the setting. Demo login accepts any validly formatted
email and non-empty password and does not call the authentication API. It is
disabled in production builds; backend authentication remains enabled, and
features that use other backend endpoints still need the backend running.

