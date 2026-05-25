# Gemini Clone — Setup & Run

## Prerequisites
- Node.js 18+
- MongoDB running locally or accessible via a cloud URI

## Install
```bash
npm install
```

## Run Both Servers
```bash
npm run dev
```

## URLs
- Frontend: http://localhost:3000
- Backend:  http://localhost:5000
- Health:   http://localhost:5000/health

## Environment files
- `backend/.env.example`
- `frontend/.env.example`

Copy these into `backend/.env` and `frontend/.env.local` as needed.

## Notes
- The frontend uses `NEXT_PUBLIC_API_BASE_URL` to connect to the backend.
- The backend requires `JWT_SECRET` and a valid MongoDB URI.
- The app stores auth state in localStorage for persistent login.
