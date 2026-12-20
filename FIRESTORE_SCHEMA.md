# Cloud Firestore Data Architecture & Schema

## 1. Top-Level Collection: `users`
Documents are indexed strictly by the student's Firebase Auth UID (`/users/{userId}`).

### Schema for `/users/{userId}`:
```json
{
  "uid": "string (matches request.auth.uid)",
  "email": "string | null",
  "displayName": "string (<= 128 chars)",
  "photoURL": "string (optional URL)",
  "institution": "string (optional college/university)",
  "course": "string (optional major)",
  "yearOfStudy": "string",
  "learningObjective": "string",
  "experienceLevel": "Beginner | Intermediate | Advanced",
  "preferredLanguage": "English | Hinglish",
  "dailyLearningGoal": 20,
  "timezone": "string (e.g. Asia/Kolkata, America/New_York)",
  "createdAt": "ISO 8601 string",
  "updatedAt": "ISO 8601 string"
}
```

## 2. Subcollections Under `/users/{userId}`

### A. `/users/{userId}/lessonProgress/{lessonId}`
Tracks module and lesson completion state.
```json
{
  "lessonId": "m01_l01",
  "moduleId": "m01_intro_ai",
  "completed": true,
  "completedAt": "2026-12-20T16:00:00Z",
  "score": 100
}
```

### B. `/users/{userId}/quizAttempts/{attemptId}`
Records quiz scores and evaluation details.
```json
{
  "attemptId": "attempt_1766248900",
  "quizId": "basics",
  "score": 5,
  "totalQuestions": 5,
  "completedAt": "2026-12-20T16:05:00Z"
}
```

### C. `/users/{userId}/bookmarks/{bookmarkId}`
Pinned lessons, glossary terms, and formulas.
```json
{
  "bookmarkId": "bm_gradient_descent",
  "targetType": "visualiser",
  "targetId": "gradient-descent",
  "title": "Gradient Descent Visualiser",
  "createdAt": "2026-12-20T16:10:00Z"
}
```

### D. `/users/{userId}/notes/{noteId}`
Personal Markdown study notes.
```json
{
  "noteId": "note_1766249100",
  "lessonId": "m06_l02",
  "title": "Logistic Regression vs SVM",
  "content": "Logistic regression outputs calibrated probabilities via sigmoid...",
  "updatedAt": "2026-12-20T16:15:00Z"
}
```

### E. `/users/{userId}/projects/{projectId}`
Metadata for saved projects in ML Studio or Python Playground.
```json
{
  "projectId": "proj_heart_disease",
  "title": "Heart Disease Risk Classifier",
  "type": "studio",
  "description": "Trained with Random Forest (94.2% accuracy)",
  "lastModified": "2026-12-20T16:20:00Z"
}
```

### F. `/users/{userId}/achievements/{badgeId}`
Unlocked illustrated badges.
```json
{
  "badgeId": "first_step",
  "unlocked": true,
  "unlockedAt": "2026-12-20T16:00:00Z",
  "progress": 1,
  "maxProgress": 1
}
```

### G. `/users/{userId}/dailyActivity/{dateId}`
Activity log for the contribution calendar.
```json
{
  "dateKey": "2026-12-20",
  "activeMinutes": 25,
  "completedActivities": 3,
  "xpEarned": 50
}
```
