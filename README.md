# Highway Racer Pro 3D

A high-speed 3D endless highway racing game built with **Three.js**, **Vite**, and procedural **Web Audio**.

## Features

- **4 Game Modes**
  - **One Way** — 4-lane expressway with forward traffic (`1.0×` multiplier)
  - **Two Way** — oncoming lanes + continuous Wrong-Way bonus cash (`1.6×` multiplier)
  - **Time Attack** — race through glowing checkpoints to earn bonus time & cash (`1.4×` multiplier)
  - **Free Ride** — endless high-speed cruising with forgiving bounce recovery
- **3 Environments**
  - **Coastal Day** — sunny blue skies, coastal palms, rolling hills
  - **Sunset Canyon** — fiery dusk horizon, red-rock mesas, warm highway lamps
  - **Midnight Express** — illuminated skyscrapers, overhead sign gantries, headlight pools & police light bars
- **5 Playable Cars & Garage**
  - **Apex GT**, **Viper RS**, **Titan X8**, **Monza V10**, and **Phantom Hyper**
  - Live 3D rotating showroom preview
  - 6 glossy metallic paint finishes
  - Upgradeable **Engine**, **Brakes**, and **Nitro** (levels 1–5), saved in `localStorage`
- **Physics & Game Feel**
  - Smooth steering with chassis body roll, pitch on braking/boost, and front wheel steering
  - **3 Camera Views** (`C`): Dynamic Chase Cam, Hood/Bumper Cam, and High Tactical Cam
  - **Nitro Boost** (`Shift` / `Space`): exhaust flames, widened FOV, radial speed lines, jet roar
  - **Horn / High-Beam Flash** (`H` / `F`): forward traffic nudges out of your lane when clear
  - **Near-Miss Combo System**: close overtakes stack multipliers, bonus cash, and nitro recharge
  - **Smart Traffic AI**: sedans, hatchbacks, coupes, SUVs, vans, cargo trucks, city buses, and police cruisers with turn-signal lane changes
  - Full **mobile / touch controls** on touch devices

## Controls

| Action | Keys |
| --- | --- |
| Steer Left / Right | `A` / `D` or `←` / `→` |
| Accelerate | `W` or `↑` |
| Brake | `S` or `↓` |
| Nitro Boost | `Shift` or `Space` |
| Horn / High-Beam | `H` or `F` |
| Switch Camera | `C` |
| Pause / Resume | `Esc` or `P` |
| Toggle Audio | `M` |

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## GitHub Pages Deployment

A workflow is included at `.github/workflows/deploy.yml`. Enable **Settings → Pages → Build and deployment → Source: GitHub Actions** to publish automatically on every push to `main`.
