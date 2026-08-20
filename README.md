# Smart Medical Reminder backend

This Express and Firebase Admin backend implements the database design in `Smart_Medical_Reminder_Database_Tables_Updated.docx`. Each application entity is stored in its own top-level Firestore collection.

## Setup

1. Create a Cloud Firestore database for `imasha-project`.
2. Generate a Firebase service-account key and save it outside this project.
3. Copy `.env.example` to `.env`, then set `GOOGLE_APPLICATION_CREDENTIALS` to that key's absolute path.
4. Run `npm install` and `npm start`.

For local Flutter web development, the API allows all origins by default. Set
`CORS_ORIGIN` to a comma-separated allowlist before deploying.

## Firestore database structure

```text
users/{userId}

medicines/{medicineId}
  userId
schedules/{scheduleId}
  userId, medicineId
medicineUseLogs/{logId}
  userId, medicineId, scheduleId
notifications/{notificationId}
  userId, medicineId
locations/{locationId}
  userId
medicalBoxReminders/{reminderId}
  userId, medicineId
aiChats/{chatId}
  userId
```

`userId` is generated during account registration and stored on every user-owned document. Firestore document IDs replace the MySQL auto-increment primary keys. The medical box is configured with the registered user email; the IoT routes resolve that email to its user record before accessing only that user's data.

| Original table | Firestore location | Main fields |
| --- | --- | --- |
| User | `users/{userId}` | `name`, `email`, `phoneNumber`, `dateOfBirth`, `height`, `weight`, `gender` |
| Medicine | `medicines/{medicineId}` | `userId`, `name`, `description`, `type`, `dosage`, `additionalNote` |
| Medicine Schedule | `schedules/{scheduleId}` | `userId`, `medicineId`, `day`, `hour`, `minute`, `mealTime`, `beforeAfterMeal` |
| Medicine Use Log | `medicineUseLogs/{logId}` | `userId`, `medicineId`, `scheduleId`, `scheduledTime`, `takenTime`, `status`, `note` |
| Notification | `notifications/{notificationId}` | `userId`, `medicineId`, `title`, `message`, `isRead`, `scheduledAt`, `sentAt` |
| Location | `locations/{locationId}` | `userId`, `latitude`, `longitude`, `source`, `createdAt` |
| Medical box reminder | `medicalBoxReminders/{reminderId}` | `userId`, `medicineId`, `scheduledAt`, `status`, `takenAt` |
| AI Chat | `aiChats/{chatId}` | `userId`, `conversationId`, `userMessage`, `aiResponse`, `status`, `createdAt`, `repliedAt` |

All API field names use JavaScript camelCase. Timestamp fields are stored as Firestore timestamps; `dateOfBirth` remains an ISO `YYYY-MM-DD` string to prevent timezone shifts. A password-authenticated account stores its bcrypt `passwordHash` inside its own `users/{userId}` document; it is never included in an API response.

Passwords are never stored in plain text. The email/password endpoints store a bcrypt hash only in the account's own `users/{userId}` document and remove it from every API response.

## API routes

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create an email/password account and profile |
| POST | `/api/auth/login` | Sign in and receive an eight-hour access token |
| POST | `/api/users/:userId/ai-chats/respond` or `/api/users/:userId/ai-chats` | Save a user message, get the ChatAI reply, and complete the saved chat turn |
| GET, DELETE | `/api/users/:userId/ai-chats` | List or clear persisted chat history |
| GET | `/health` | API health and Firebase project status |
| POST | `/api/users` | Create a user profile |
| GET, PATCH | `/api/users/:userId` | Read or update a profile |
| GET | `/api/users?email=...` | Find a profile by email (legacy/admin use) |
| GET, POST | `/api/users/:userId/medicines` | List or create medicines |
| GET, PATCH | `/api/users/:userId/medicines/:medicineId` | Read or update a medicine |
| DELETE | `/api/users/:userId/medicines/:medicineId` | Delete a medicine |
| GET, POST | `/api/users/:userId/medicines/:medicineId/schedules` | List or create schedules |
| GET, PATCH | `/api/users/:userId/medicines/:medicineId/schedules/:scheduleId` | Read or update a schedule |
| GET, POST | `/api/users/:userId/use-logs` | List or create medicine-use logs |
| GET, PATCH | `/api/users/:userId/use-logs/:logId` | Read or update a dose log |
| GET, POST | `/api/users/:userId/notifications` | List or create notifications |
| PATCH | `/api/users/:userId/notifications/:notificationId` | Update a notification/read state |
| GET, POST | `/api/users/:userId/locations` | List or record locations |
| POST | `/api/iot/location` | User-email-configured location update from SIM808 |
| POST | `/api/iot/reminders/active` | Get the current `MEDICAL_BOX` reminder for the email in the request body |
| POST | `/api/iot/reminders/taken` | Confirm a physical dose through the medical box |
| POST | `/api/iot/heartbeat` | Record a device heartbeat |
| GET, POST, DELETE | `/api/users/:userId/ai-chats` | List, save, or clear AI chat interactions |

## Example requests

```bash
# Register an email/password account. The API creates the userId.
curl -X POST http://localhost:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Asha Perera","email":"asha@example.com","password":"SecurePass123"}'

# Add a medicine for that user.
curl -X POST http://localhost:3000/api/users/USER_ID/medicines \
  -H 'Authorization: Bearer ACCESS_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"name":"Amoxicillin","type":"CAPSULE","dosage":"500 mg","additionalNote":"Finish the prescribed course."}'

# Add a recurring schedule for the medicine.
curl -X POST http://localhost:3000/api/users/USER_ID/medicines/MEDICINE_ID/schedules \
  -H 'Authorization: Bearer ACCESS_TOKEN' \
  -H 'Content-Type: application/json' \
  -d '{"day":"MONDAY","hour":8,"minute":30,"mealTime":"BREAKFAST","beforeAfterMeal":"AFTER_MEAL"}'
```

## Security

For local development, `REQUIRE_AUTH=false` permits direct API testing. Before deployment, set `REQUIRE_AUTH=true` and configure a long, random `AUTH_JWT_SECRET`. The backend then requires the access token returned by `/api/auth/login` or `/api/auth/register` and restricts every medical-data route to its account owner. Firebase ID tokens remain supported for integrations that use Firebase Authentication.

Keep `.env` and service-account files out of version control. Chat history returns every saved turn so the mobile client can restore a complete conversation. Add cursor pagination before production if account histories become very large.

## ChatAI connection

The Flutter client talks only to this Backend. The Backend writes the user message to Firestore before calling ChatAI, then updates that same chat turn with the generated reply and a `completed` status. If ChatAI cannot reply, the saved turn is marked `failed`, so a message is never silently lost. This keeps the ChatAI URL private from clients and gives every account its own history.

Start ChatAI first from `ChatAI/`:

```bash
. .venv/bin/activate
python main.py
```

Then set `CHAT_AI_URL=http://127.0.0.1:8000` in the Backend `.env` (or use the address of the machine/container running ChatAI) and start the Backend. `GET /health` reports whether ChatAI is reachable and whether its models are ready.

## Realtime updates

The HTTP server also runs Socket.IO on the same port. The Flutter client joins
its private `user:<userId>` room after profile selection and reloads relevant
screens whenever it receives `data:changed`.

```text
data:changed { userId, entity, action, data, occurredAt }
```

Clients pass `userId` in the Socket.IO handshake query. With
`REQUIRE_AUTH=true`, they must also pass the login access token in the handshake
`auth.token`; the backend verifies it and allows a subscription only to that
user's room.

### IoT medical boxes

After registering the user, place that user's email in the SIM808 sketch in
`../IOT/SmartMedicationBox/`. The box uses this email on every REST request and
no user ID, device registration, or token is part of the association.

Each `POST /api/iot/location` request writes a `locations` history document for
the configured user. The box communicates only with REST; the backend emits
user-level real-time events for new locations and confirmed doses.

The backend never creates or stores a device record. It stores only the user's
medicine schedules, pending reminders, locations, and confirmed-dose logs.

When adding a medicine, `appSchedule.reminderType` is `MOBILE_APP` by default.
For `MEDICAL_BOX`, its scheduled dose becomes a persisted pending reminder for
that user during the configurable active window. The box configured with that
user email is the only caller that changes it to `TAKEN`. Attempts through the
normal user dose-log endpoint receive HTTP 403.

The Uno sketch calls `POST /api/iot/heartbeat` after a GPRS connection and once
per minute. A successful response proves the configured email is valid. This
is the first API call to check when diagnosing a SIM808 connection; HTTP 400/404
identifies a missing or invalid configured email, while a request timeout
indicates a cellular/APN/public-host problem.

## Project structure

```text
src/
  config/        Environment and Firebase Admin setup
  constants/     Domain enums from the supplied data model
  controllers/   HTTP/database operations per entity
  middleware/    Authentication and error handling
  routes/        Endpoint definitions
  schemas/       Input validation and Firestore document builders
  utils/         Firestore references, timestamps, validation, serialisation
  app.js         Express application setup
  server.js      HTTP server startup
```
