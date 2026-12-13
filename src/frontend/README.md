# TradeFlow Frontend

Next.js 16 + Tailwind CSS 4 + TypeScript frontend for the TradeFlow simulator.

## Pages

| Route | Description |
|---|---|
| `/login` | Sign in |
| `/register` | Create account (starts with $100,000) |
| `/dashboard` | Portfolio overview — balance, holdings, recent orders |
| `/markets` | Browse all instruments and their simulated prices |
| `/trade` | Place BUY/SELL market or limit orders |
| `/orders` | Full order history with filtering, pagination, cancel |

## Running

**1. Start the backend** (from the project root):
```bash
npm run dev
```

**2. Start the frontend** (from this directory):
```bash
npm run dev
```

Frontend runs on **http://localhost:3001**  
Backend runs on **http://localhost:3000**

The Next.js rewrite proxy forwards all `/api/v1/*` requests to the backend automatically — no CORS issues.

## Stack

- **Next.js 16** — App Router, Server Components
- **Tailwind CSS 4** — utility-first styling
- **lucide-react** — icons
- **TypeScript 5** — full type safety
