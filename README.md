# CopyCheck (AI Handwritten Evaluation)

Monorepo with:
- `server`: Node.js + Express + MongoDB API
- `mobile`: React Native app with Expo Go

## 1) Server Setup (`server`)

### Install
```bash
cd server
npm install
```

### Configure env
```bash
copy .env.example .env
```
Update `JWT_SECRET` and `MONGODB_URI`.

### Run
```bash
npm run dev
```
Server runs at `http://localhost:5000` (or your configured `PORT`).

## 2) Mobile Setup (`mobile`)

### Install
```bash
cd mobile
npm install
```

### Configure API base URL
Set your machine IP in `mobile/app.json`:
- `expo.extra.apiBaseUrl` => `http://<YOUR_LOCAL_IP>:5000/api`

### Run
```bash
npm start
```
Scan the QR code in Expo Go.

## API Overview
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/exam-templates`
- `GET /api/exam-templates`
- `POST /api/exam-templates/:id/question-pages`
- `POST /api/exam-templates/:id/questions`
- `POST /api/students`
- `GET /api/students`
- `POST /api/submissions`
- `POST /api/submissions/:id/answer-pages`
- `POST /api/submissions/:id/analyse`
- `GET /api/submissions/:id/evaluation`
- `POST /api/submissions/:id/finalize`

## Current AI/OCR status
- OCR is integrated with `tesseract.js` in:
  - `server/src/services/ocrService.js`
- The mobile app now uploads image `base64` data for OCR in:
  - `mobile/src/components/SerialImagePicker.js`
  - `mobile/src/screens/CreateExamScreen.js`
  - `mobile/src/screens/NewSubmissionScreen.js`
- Upload options in app:
  - Capture from camera
  - Upload image from device (`jpg/png`)
  - Upload PDF from device
- PDF support:
  - Text-based PDFs are parsed on backend via `pdf-parse`.
  - Scanned-image PDFs may need OCR conversion for best accuracy.
- AI grading is still rule-based scaffold logic in:
  - `server/src/services/aiGradingService.js`
- LLM grading can be enabled with:
  - `GRADING_PROVIDER=llm`
  - `OPENAI_API_KEY=...`
  - `OPENAI_MODEL=gpt-4o-mini`
- Weighted scoring priority:
  - Facts and logic (highest)
  - Grammar
  - Writing style
  - Spelling
  - Handwriting (very small)

## Production hardening checklist
- Add object storage for images (S3/Cloudinary)
- Add input validation (Joi/Zod)
- Add background job queue for analysis
- Add PDF report generation
- Add tests and CI
