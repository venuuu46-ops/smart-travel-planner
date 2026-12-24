# 🌍 Google Maps AI – Smart Travel Planner

### Intelligent Agentic Travel Planner powered by Artificial Intelligence

## 📌 Project Overview

Google Maps AI – Smart Travel Planner is an AI-powered travel planning application designed to generate personalized travel itineraries based on the user's starting location and destination.

The application uses Google's Gemini AI to generate intelligent, day-wise travel plans with nature-focused recommendations, tourist attractions, activities, and travel suggestions.

## 🎯 Project Objectives

- Generate personalized AI-based travel itineraries.
- Provide day-wise travel recommendations.
- Help users explore new destinations.
- Simplify travel planning through Artificial Intelligence.
- Provide a user-friendly travel planning interface.

## ✨ Key Features

- **AI Travel Planning:** Generate personalized travel plans using Gemini AI.
- **Starting Location:** Enter your starting city.
- **Destination Selection:** Choose your travel destination.
- **Day-wise Itinerary:** Receive detailed daily travel suggestions.
- **Nature-based Recommendations:** Discover beaches, waterfalls, wildlife sanctuaries, and natural attractions.
- **Interactive User Interface:** Simple and modern website design.

## 🛠️ Technologies Used

### Frontend
- Next.js
- React.js
- TypeScript
- Tailwind CSS

### Backend
- Python
- FastAPI
- Uvicorn

### Artificial Intelligence
- Google Gemini AI
- Google Gen AI SDK

## 🏗️ Project Architecture

```text
Google Maps AI
│
├── BACKEND
│   ├── app.py
│   └── requirements.txt
│
├── frontend
│   ├── src
│   │   └── app
│   │       ├── page.tsx
│   │       ├── layout.tsx
│   │       └── globals.css
│   └── package.json
│
├── DATA BASE
│
└── .env
```

## ⚙️ How to Run the Project

### 1. Clone the Repository

```bash
git clone https://github.com/venuuu46-ops/smart-travel-planner.git
```

### 2. Backend Setup

```bash
cd smart-travel-planner
python -m venv venv
```

Activate the virtual environment on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r BACKEND/requirements.txt
```

Add your Gemini API key to the root `.env` file:

```env
GEMINI_API_KEY=your_api_key_here
```

Start the backend:

```bash
cd BACKEND
python -m uvicorn app:app --host 127.0.0.1 --port 8000
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the application:

http://localhost:3000

## 🧪 Sample Input

| Field | Value |
|---|---|
| Starting City | Tirupati |
| Destination | Goa |
| Duration | 5 Days |
| Preference | Nature |

## 📌 Expected Output

The application generates:

- Personalized travel overview.
- Day-wise travel itinerary.
- Tourist attraction suggestions.
- Nature and wildlife recommendations.
- General travel tips and important reminders.

## 🚀 Future
