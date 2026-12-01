// מפתח Google Maps API (Places API New) – לחיפוש מסלולים ומסעדות.
// המפתח מוגבל בגוגל כך שיעבוד רק מהאתר שלנו ורק עם Places API.
// אם המפתח ריק, אזור המסעדות פשוט לא יוצג.
const GOOGLE_API_KEY = "AIzaSyB1XzbI3bg2hCalTQFL3lA9QodZnBhHi08";

// הגדרות Firebase – להתחברות עם Google ולשמירת "הטיולים שלי" (notes.js).
// הערכים האלה ציבוריים מטבעם (כמו בכל אתר שמשתמש ב-Firebase); ההגנה על המידע
// היא בכללי האבטחה של Firestore (הקובץ firestore.rules).
// כל עוד זה null – כפתור ההתחברות והאזור "הטיולים שלי" לא מוצגים.
const FIREBASE_CONFIG = null;
