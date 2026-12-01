# מוצא מסלולי טיולים בישראל

אתר שבו מקלידים שם של מקום בישראל ומקבלים המלצות למסלולי טיול ולמסעדות בסביבה (בחיפוש חי ב-Google), עם תחזית מזג אוויר וקישורים לתיאור כל מסלול.

**האתר החי:** https://guy4study.github.io/israel-hikes/

## הקבצים

| קובץ | מה יש בו |
|---|---|
| `index.html` | מבנה הדף ו**מספר הגרסה** |
| `style.css` | העיצוב |
| `app.js` | החיפוש הדינמי של מסלולים ומסעדות (Google Places), מזג האוויר והקישורים |
| `places.js` | רשימת שמות מקומות (עברית ואנגלית) לחיפוש מהיר |
| `known-trails.js` | 32 מסלולים מוכרים עם אורך ודרגת קושי (במקום הערכה) |
| `suggest.js` | היסטוריית חיפושים והשלמה אוטומטית בשדה החיפוש |
| `notes.js` | התחברות עם Google ו"הטיולים שלי" (Firebase) |
| `firestore.rules` | כללי האבטחה של מסד הנתונים (מודבקים ב-Firebase Console) |
| `config.js` | מפתח Google API למסלולים ולמסעדות, והגדרות Firebase |
| `CHANGELOG.md` | מה השתנה בכל גרסה |

## איך מוציאים גרסה חדשה

כל שינוי עובר דרך **ענף נפרד ו-Pull Request**. האתר החי מתעדכן רק אחרי שמאשרים וממזגים ל-`main`.

1. יוצרים ענף לשינוי: `git switch -c feature/<שם-קצר>`
2. מבצעים את השינוי בקוד.
3. ב-`index.html` מעלים את מספר הגרסה בכל המקומות: בשורה `גרסה X.Y.Z` בתחתית הדף ובכל `?v=X.Y.Z`.
4. מוסיפים רשומה חדשה בראש `CHANGELOG.md`.
5. שומרים, מעלים את הענף ופותחים Pull Request:
   ```
   git add -A
   git commit -m "..."
   git push -u origin feature/<שם-קצר>
   gh pr create --base main
   ```
6. עוברים על השינויים ב-GitHub ולוחצים **Merge pull request**. אחרי 1–2 דקות האתר החי מתעדכן.
7. אחרי המיזוג מדביקים תג על `main`:
   ```
   git switch main
   git pull
   git tag -a vX.Y.Z -m "גרסה X.Y.Z"
   git push origin vX.Y.Z
   ```

## חזרה לגרסה קודמת (אם משהו נשבר)

לא מוחקים היסטוריה. מחזירים את הקבצים מהגרסה הטובה ומוציאים אותם כגרסה חדשה:

```
git checkout v2.4.0 -- index.html style.css app.js places.js known-trails.js suggest.js notes.js config.js
```

אחר כך מעדכנים את מספר הגרסה ב-`index.html` למספר חדש (למשל 2.0.1), כותבים ב-`CHANGELOG.md` "חזרה לתוכן של 2.0.0", ומבצעים את שלב 4 שלמעלה.

כל הגרסאות שפורסמו מופיעות בדף התגיות של המאגר: https://github.com/guy4study/israel-hikes/tags

> לפני גרסה 2.0.0 קובצי האתר היו שונים (למשל `trails.js` במקום `places.js`). כדי לחזור לגרסה ישנה כזו, מחזירים את כל הקבצים שלה: `git checkout v1.1.1 -- .`

## התחברות ומסד נתונים (Firebase)

- פרויקט Firebase: `israel-hikes` ([console.firebase.google.com](https://console.firebase.google.com)).
- **Authentication:** ספק Google מופעל. ב-Settings ← Authorized domains צריכים להופיע `guy4study.github.io` ו-`localhost`.
- **Firestore:** מיקום `me-west1` (Tel Aviv). הנתונים: `users/{uid}/plans/{placeId}`.
- **שינוי בכללי האבטחה:** עורכים את `firestore.rules`, ואז מדביקים אותו ב-Firestore ← Rules ← Publish (הקובץ בפרויקט הוא התיעוד; מה שקובע הוא מה שפורסם בקונסול).
