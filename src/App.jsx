import { useState, useMemo, useEffect, useRef, createContext, useContext } from "react";
import { createPortal } from "react-dom";
import { supabase } from "./supabaseClient";

// Per-event "לפרטים" link clicks (one per device per event). Counts are only
// loaded for the admin and shared with every EventCard via this context.
const ClickCountsContext = createContext({});

function getDeviceId() {
  try {
    let id = localStorage.getItem("rehovoti_device_id");
    if (!id) {
      id = (crypto.randomUUID && crypto.randomUUID()) ||
        Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem("rehovoti_device_id", id);
    }
    return id;
  } catch {
    return null;
  }
}

function trackEventClick(eventId) {
  const deviceId = getDeviceId();
  if (!deviceId) return;
  supabase.from("event_clicks").insert({ event_id: eventId, device_id: deviceId }).then(() => {});
}

const PRESENCE_TTL_MS = 60 * 1000; // consider a viewer "active" for 60s after their last heartbeat

const COLORS = {
  ink: "#33463A",
  inkLight: "#E3EAD8",
  pageBg: "#EDF1E6",
  paper: "#FFFFFF",
  yellow: "#8FA888",
  coral: "#5C7A5A",
  teal: "#7C9A76",
  accent: "#E08D3C",
};

const CATEGORIES = ["סדנה", "כנס", "הרצאה", "קורס", "חוג", "אירוע"];
const BUSINESS_CATEGORIES = ["בית קפה", "מסעדה", "בר", "סטודיו", "חנות", "אחר"];
const TARGET_AUDIENCES = ["כולם", "משפחות", "פעוטות", "ילדים", "נוער", "מבוגרים", "גיל שלישי", "אחר"];
const CATEGORY_ICONS = {
  סדנה: "palette",
  כנס: "microphone-2",
  הרצאה: "school",
  קורס: "book-2",
  חוג: "users-group",
  אירוע: "confetti",
  מפגש: "users",
};

function CategoryIcon({ category, size = 16, color }) {
  const name = CATEGORY_ICONS[category] || "map-pin";
  return <i className={`ti ti-${name}`} style={{ fontSize: size, color }} aria-hidden="true"></i>;
}

const CITIES = [
  "אבן גבירול",
  "אחוזת הנשיא",
  "חצרות המושבה",
  "מרכז העיר",
  "נווה אלון",
  "סלע אפרים",
  "פארק המדע",
  "קריית ההגנה",
  "קריית משה",
  "רחובות ההולנדית",
  "רחובות המדע",
  "רחובות הצעירה",
  "שדרות חן",
  "שכונת אבני חן",
  "שכונת אושיות",
  "שכונת גבעתי",
  "שכונת גינות סביון",
  "שכונת גן פלסטיק",
  "שכונת דניה",
  "שכונת היובל",
  "שכונת היקב",
  "שכונת המדע",
  "שכונת חבצלת",
  "שכונת מילצ'ן",
  "שכונת מקוב",
  "שכונת מרמורק",
  "שכונת נווה יהודה",
  "שכונת נווה עמית",
  "שכונת עין גנים",
  "שכונת קרית דוד",
  "שכונת רחובות החדשה",
  "שכונת רחובות שלי",
  "שכונת רמת אהרון",
  "שכונת שעריים",
  "שכונת שרונה",
];

const SURROUNDING_AREAS = [
  "גבעת ברנר",
  "יבנה",
  "מזכרת בתיה",
  "נס ציונה",
  "קריית עקרון",
];

const TERMS_LAST_UPDATED = "9 באוגוסט 2026";
const EMAILJS_SERVICE_ID = "service_hhojs8f";
const EMAILJS_TEMPLATE_ID = "template_rpy96zi";
const EMAILJS_PUBLIC_KEY = "K8aoKOi9Bnn-4x5de";

function notifyByEmail(type, { name = "", email = "", phone = "", message = "" }) {
  if (!window.emailjs) return;
  const reply_to = email || SITE_CONTACT_EMAIL;
  const messageWithPhone = phone ? `${message}\n\nטלפון לחזרה: ${phone}` : message;
  window.emailjs
    .send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, { type, name, email, message: messageWithPhone, reply_to }, EMAILJS_PUBLIC_KEY)
    .catch(() => {});
}
// Sent to the organizer when the admin approves their event (EmailJS template below).
const EMAILJS_ORGANIZER_TEMPLATE_ID = "template_organizer";
function notifyOrganizerApproved(ev, toEmail) {
  if (!window.emailjs || !toEmail) return;
  const link = "https://rehovoty.co.il/?src=organizer";
  const dateLabel = ev.date
    ? new Date(ev.date + "T00:00:00").toLocaleDateString("he-IL", { day: "2-digit", month: "2-digit", year: "numeric" })
    : "";
  const shareText = `${ev.title}${dateLabel ? " · " + dateLabel : ""} - מפורסם ברחובותי, לוח האירועים של רחובות 💚 ${link}`;
  window.emailjs
    .send(
      EMAILJS_SERVICE_ID,
      EMAILJS_ORGANIZER_TEMPLATE_ID,
      {
        to_email: toEmail,
        organizer_name: ev.vendor_name || "",
        event_title: ev.title || "",
        event_date: dateLabel,
        site_link: link,
        whatsapp_link: "https://wa.me/?text=" + encodeURIComponent(shareText),
        facebook_link: "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(link),
        reply_to: "liatmorgan10@gmail.com",
      },
      EMAILJS_PUBLIC_KEY
    )
    .catch(() => {});
}
const SITE_OPERATOR_NAME = "צוות רחובותי";
const SITE_CONTACT_EMAIL = "liatmorgan10@gmail.com";
const SITE_URL = "https://rehovoty.co.il";

const TERMS_SECTIONS = [
  {
    title: "תקנון ותנאי שימוש - עדכון אחרון: " + TERMS_LAST_UPDATED,
    body: "רחובותי היא פלטפורמה קהילתית המרכזת אירועים, סדנאות, פעילויות, הרצאות, מפגשים ותכנים מקומיים ברחובות והסביבה. השימוש באתר, שליחת פרסום, צפייה באירועים או יצירת קשר דרך האתר מהווים אישור לכך שקראתם את התקנון, הבנתם אותו והסכמתם לפעול לפיו.",
  },
  {
    title: "מהות השירות",
    body: "רחובותי משמשת כלוח פרסום ותיווך מידע בלבד בין מפרסמי אירועים לבין משתמשים המתעניינים בהם. האתר אינו מארגן את האירועים, אינו מפעיל את הסדנאות, אינו אחראי לניהולן, אינו מוכר כרטיסים ואינו צד להתקשרות בין המשתמש לבין מארגן האירוע. כל פרסום נועד למסירת מידע בלבד, ואין לראות בו המלצה, התחייבות או אישור מטעם רחובותי.",
  },
  {
    title: "פרסום אירועים",
    body: "מפרסם ימלא את הפרטים הנדרשים (שם, תיאור, תאריך, שעה, מיקום, מחיר ופרטי קשר). שליחת הטופס אינה מבטיחה שהאירוע יפורסם - כל אירוע נבדק ומאושר ידנית. הנהלת האתר רשאית, לפי שיקול דעתה הבלעדי, לאשר, לדחות, לערוך, להשהות או להסיר כל פרסום, ללא צורך במתן הסבר.",
  },
  {
    title: "אחריות המפרסם",
    body: "המפרסם מצהיר כי כל המידע שמסר נכון ומדויק, וכי יש לו את כל האישורים, ההיתרים והזכויות הנדרשים לקיום האירוע ולפרסום החומרים (תמונות, טקסטים, לוגו) שמסר. אסור לפרסם תוכן שקרי, מטעה, פוגעני, מסית, גזעני, בלתי חוקי או מפר זכויות יוצרים. המפרסם מתחייב לשפות את רחובותי בגין כל נזק שייגרם עקב פרסום שביצע.",
  },
  {
    title: "אחריות המשתמשים",
    body: "משתמשים מתבקשים לבדוק את פרטי האירוע ישירות מול המארגן לפני הגעה או רכישה, שכן פרטים עשויים להשתנות או האירוע עשוי להתבטל. אין להסתמך באופן בלעדי על המידע באתר.",
  },
  {
    title: "הגבלת אחריות",
    body: "רחובותי אינה אחראית לאיכות, בטיחות או קיום בפועל של אירועים, לתוכן שמסר מפרסם, לנזק גוף, נזק רכוש, הפסד כספי או עוגמת נפש שייגרמו כתוצאה מהשתתפות באירוע. רחובותי אינה מתחייבת לזמינות רציפה של האתר וללא תקלות.",
  },
  {
    title: "תשלומים",
    body: "בשלב זה האתר אינו מבצע סליקה ואינו גובה תשלום ממשתמשים. כל תשלום עבור אירוע מתבצע ישירות מול המארגן ובאחריותו המלאה. רחובותי אינה צד לעסקה ואינה אחראית לביטולים, זיכויים או מחלוקות כספיות בין הצדדים.",
  },
  {
    title: "תוכן אסור לפרסום",
    body: "אין לפרסם תוכן שקרי או מטעה; תוכן פוגעני, משפיל, מאיים, אלים, גזעני או מסית; תוכן המפר זכויות יוצרים, סימני מסחר או פרטיות של צד שלישי; תוכן בלתי חוקי; תוכן שאינו מתאים לאופי הקהילתי של האתר; ותמונות או פרטים של קטינים ללא אישור הורה או אפוטרופוס. הנהלת האתר רשאית להסיר תוכן כאמור ללא הודעה מוקדמת.",
  },
  {
    title: "זכויות יוצרים",
    body: "כל הזכויות בעיצוב, בשם, במבנה ובתכנים המקוריים של האתר שייכות לרחובותי. אין להעתיק, לשכפל או להפיץ תכני האתר ללא אישור בכתב. מפרסם מעניק לרחובותי רישיון להשתמש בחומרים שמסר לצורך פרסום האירוע באתר וברשתות החברתיות של רחובותי, ומצהיר כי החומרים שמסר אינם מפרים זכויות של צד שלישי.",
  },
  {
    title: "הודעה והסרה",
    body: "מי שסבור שתוכן שפורסם באתר מפר את זכויותיו (כגון תמונה, טקסט או סימן מסחרי) מוזמן לפנות אלינו במייל " + SITE_CONTACT_EMAIL + " עם שם מלא, פרטי קשר, קישור או צילום מסך של התוכן, והסבר קצר על הזכות שנפגעה. הפנייה תיבחן ותטופל בהתאם לשיקול דעתנו, לרבות הסרה או עריכה.",
  },
  {
    title: "קטינים",
    body: "השימוש באתר מיועד ממגיל 13 ומעלה. קטינים מתחת לגיל 18 מתבקשים להשתמש באתר בידיעת ובהסכמת הורה או אפוטרופוס, לרבות פרסום אירוע או מסירת פרטים אישיים.",
  },
  {
    title: "שינויים ודין",
    body: "הנהלת האתר רשאית לשנות תקנון זה בכל עת; הנוסח המחייב הוא זה המופיע באתר. על התקנון יחולו דיני מדינת ישראל, וסמכות השיפוט נתונה לבתי המשפט המוסמכים בישראל.",
  },
  {
    title: "מדיניות פרטיות",
    body: "רחובותי מכבדת את פרטיות המשתמשים והמפרסמים. במסגרת השימוש באתר עשוי להיאסף מידע שנמסר באופן יזום (שם, טלפון, מייל, פרטי אירוע, תמונות, תוכן פנייה), וכן מידע טכני בסיסי כגון סוג מכשיר ודפדפן. המידע משמש לטיפול בבקשות פרסום, בדיקה ואישור אירועים, יצירת קשר, ושיפור השירות. אין חובה חוקית למסור מידע, אך ייתכן שלא ניתן יהיה לטפל בבקשה בלעדיו.",
  },
  {
    title: "שיתוף מידע",
    body: "רחובותי לא תמכור מידע אישי לצדדים שלישיים. מידע עשוי להימסר לספקי שירות טכנולוגיים (כגון Supabase ו-Vercel המפעילים את האתר), יועצים מקצועיים, או רשויות מוסמכות אם קיימת חובה חוקית לכך, ורק ככל שנדרש לצורך הפעלת האתר.",
  },
  {
    title: "אבטחה ושמירת מידע",
    body: "רחובותי נוקטת אמצעים סבירים להגנה על המידע, אך אין מערכת המאובטחת באופן מוחלט. מידע יישמר למשך הזמן הנדרש לצורך המטרות שלשמן נאסף. ניתן לפנות בבקשה לעיון, תיקון או מחיקה של מידע לכתובת " + SITE_CONTACT_EMAIL + ".",
  },
  {
    title: "הצהרת נגישות",
    body: "רחובותי פועלת לאפשר לכל משתמש, לרבות אנשים עם מוגבלויות, ליהנות מהמידע והשירותים באתר בצורה נוחה וברורה - טקסטים קריאים, מבנה עמודים מסודר, וניגודיות צבעים תקינה. ייתכן שתכנים שהועלו על ידי מפרסמים חיצוניים אינם מונגשים באופן מלא. נגישות פיזית של מקום האירוע (חניה, כניסה, שירותים נגישים) היא באחריות מארגן האירוע בלבד - יש לבדוק זאת ישירות מולו. לפניות בנושא נגישות: " + SITE_CONTACT_EMAIL + ".",
  },
  {
    title: "יצירת קשר ודיווח על תוכן מפר",
    body: "לשאלות, פניות, בקשות הסרה או דיווח על תוכן פוגעני/מפר זכויות, ניתן לפנות אל " + SITE_OPERATOR_NAME + " בכתובת " + SITE_CONTACT_EMAIL + ", או דרך טופס יצירת הקשר שבתחתית העמוד.",
  },
];

const DATE_FILTERS = ["הכל", "היום", "השבוע"];

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function isWithinDays(dateStr, days) {
  const today = new Date(todayStr() + "T00:00:00");
  const d = new Date(dateStr + "T00:00:00");
  const diff = (d - today) / (1000 * 60 * 60 * 24);
  return diff >= 0 && diff <= days;
}

function getWeekendDates(refDateStr) {
  const ref = new Date(refDateStr + "T00:00:00");
  const day = ref.getDay(); // 0=Sun ... 5=Fri, 6=Sat
  let daysToFriday = (5 - day + 7) % 7;
  if (day === 6) daysToFriday = -1; // it's already Saturday - Friday was yesterday
  const friday = new Date(ref);
  friday.setDate(ref.getDate() + daysToFriday);
  const saturday = new Date(friday);
  saturday.setDate(friday.getDate() + 1);
  const fmt = (d) => d.toISOString().slice(0, 10);
  return [fmt(friday), fmt(saturday)];
}

function isNewEvent(createdAt) {
  if (!createdAt) return false;
  const diffDays = (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24);
  return diffDays <= 3;
}

function BusinessCard({ b }) {
  const waLink = `https://wa.me/${b.phone.replace(/\D/g, "")}`;
  return (
    <a
      href={waLink}
      target="_blank"
      rel="noopener noreferrer"
      className="flex flex-shrink-0 items-center gap-3 rounded-full px-3.5 py-2"
      style={{ backgroundColor: "#F7F3EC", border: "0.5px solid #E5DFD0", fontFamily: "Rubik, sans-serif" }}
    >
      <img loading="lazy" decoding="async"
        src={b.image_url}
        alt={b.name}
        className="h-11 w-11 flex-shrink-0 rounded-full object-cover"
        style={{ backgroundColor: COLORS.inkLight }}
      />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium" style={{ color: COLORS.ink }}>
          {b.name}
        </p>
        <p className="truncate text-xs" style={{ color: COLORS.ink, opacity: 0.6 }}>
          {b.category} · {b.city}
        </p>
      </div>
      <i className="ti ti-brand-whatsapp flex-shrink-0" style={{ fontSize: 18, color: COLORS.ink }} aria-hidden="true"></i>
    </a>
  );
}

function InvitePill() {
  return (
    <a
      href="#footer-section"
      className="flex flex-shrink-0 items-center gap-2 rounded-full px-4 py-2"
      style={{ backgroundColor: "#F7F3EC", border: "0.5px dashed #C9BFA8", fontFamily: "Rubik, sans-serif" }}
    >
      <span className="text-sm font-medium" style={{ color: COLORS.ink }}>
        📣 כאן יכול להיות המקום שלכם! עסקים מקומיים - פנו אלינו ליצירת קשר לפרסום
      </span>
    </a>
  );
}

function BusinessMarquee({ businesses }) {
  const items = [];
  businesses.forEach((b, i) => {
    items.push(<BusinessCard key={b.id} b={b} />);
    if ((i + 1) % 3 === 0) items.push(<InvitePill key={`invite-${i}`} />);
  });
  items.push(<InvitePill key="invite-end" />);
  const duration = Math.max(20, items.length * 7);
  return (
    <div dir="ltr" className="overflow-hidden pb-2" style={{ width: "100%" }}>
      <style>{`@keyframes bizMarquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
      .biz-track:hover, .biz-track:active { animation-play-state: paused !important; }`}</style>
      <div
        className="biz-track flex"
        style={{ width: "max-content", animation: `bizMarquee ${duration}s linear infinite` }}
      >
        {[0, 1].map((copy) =>
          items.map((el, i) => (
            <div key={`${copy}-${i}`} dir="rtl" className="flex-shrink-0" style={{ paddingRight: 12 }} aria-hidden={copy === 1}>
              {el}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

const PLACE_AUDIENCES = ["כולם", "משפחות", "פעוטות", "ילדים", "נוער", "מבוגרים", "גיל שלישי"];

function navLink(p) {
  return `https://waze.com/ul?q=${encodeURIComponent(`${p.name}, ${p.address}, רחובות`)}&navigate=yes`;
}

function PlaceImage({ src, className, style }) {
  if (src) return <img loading="lazy" decoding="async" src={src} alt="" className={`${className} object-cover`} style={style} />;
  return (
    <div
      className={`${className} flex items-center justify-center`}
      style={{ ...style, background: `linear-gradient(135deg, ${COLORS.inkLight}, ${COLORS.yellow})` }}
    >
      <i className="ti ti-trees" style={{ fontSize: 34, color: COLORS.ink, opacity: 0.55 }} aria-hidden="true"></i>
    </div>
  );
}

function UpdatesBar({ announcements, onLink }) {
  const [hidden, setHidden] = useState(false);
  if (hidden || announcements.length === 0) return null;
  // כדי שהלולאה תהיה רציפה גם כשיש מעט הודעות, חוזרים עליהן עד שיש לפחות 6 חלונות בכל חצי
  const half = [];
  const total = Math.max(announcements.length, 6);
  for (let i = 0; i < total; i++) half.push(announcements[i % announcements.length]);
  const duration = Math.max(24, total * 5);
  return (
    <div style={{ backgroundColor: COLORS.ink, color: COLORS.paper, fontFamily: "Rubik, sans-serif" }}>
      <div className="flex items-center gap-2 px-4 pt-2 text-xs" style={{ opacity: 0.8 }}>
        <i className="ti ti-speakerphone flex-shrink-0" style={{ fontSize: 14 }} aria-hidden="true"></i>
        <span className="flex-1 font-medium">מה חדש באתר</span>
        <button onClick={() => setHidden(true)} className="flex-shrink-0 px-1" aria-label="סגירה">
          ✕
        </button>
      </div>
      <div dir="ltr" className="overflow-hidden py-2">
        <style>{`@keyframes updatesScroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        .updates-track:hover, .updates-track:active { animation-play-state: paused !important; }`}</style>
        <div
          className="updates-track flex"
          style={{ width: "max-content", animation: `updatesScroll ${duration}s linear infinite` }}
        >
          {[0, 1].map((copy) =>
            half.map((a, i) => (
              <div key={`${copy}-${i}`} dir="rtl" className="flex-shrink-0" style={{ paddingRight: 10 }} aria-hidden={copy === 1}>
                <button
                  onClick={() => a.link && onLink(a.link)}
                  className="flex h-14 w-52 items-center rounded-2xl px-3 text-right text-[13px] leading-snug"
                  style={{ backgroundColor: "rgba(255,255,255,0.12)", cursor: a.link ? "pointer" : "default" }}
                >
                  <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                    {a.text}
                    {a.link && <span style={{ color: COLORS.accent }}> ←</span>}
                  </span>
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function PlaceMiniCard({ p, onOpen }) {
  return (
    <button
      onClick={onOpen}
      className="w-40 flex-shrink-0 overflow-hidden rounded-2xl text-right"
      style={{ backgroundColor: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
    >
      <PlaceImage src={p.image_url} className="h-24 w-full" />
      <div className="p-2.5">
        <p className="truncate text-sm font-medium" style={{ color: COLORS.ink }}>
          {p.name}
        </p>
        <p className="truncate text-xs" style={{ color: COLORS.ink, opacity: 0.6 }}>
          {p.address}
        </p>
      </div>
    </button>
  );
}

function PhotoSubmit({ placeId, onSubmitPhoto }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [name, setName] = useState("");
  const [owns, setOwns] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);

  if (done)
    return (
      <p className="mt-2 border-t pt-2 text-sm" style={{ borderColor: `${COLORS.ink}22`, color: COLORS.ink, opacity: 0.8 }}>
        תודה! 📷 התמונה נשלחה ותופיע אחרי אישור.
      </p>
    );

  return (
    <div className="mt-2 border-t pt-2" style={{ borderColor: `${COLORS.ink}22` }}>
      <button onClick={() => setOpen((s) => !s)} className="text-sm underline" style={{ color: COLORS.ink, opacity: 0.75 }}>
        📷 צילמתם את המקום? שלחו לנו תמונה
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-2 rounded-xl p-3" style={{ backgroundColor: COLORS.inkLight }}>
          <label
            className="flex cursor-pointer items-center justify-center rounded-xl px-3 py-2 text-sm"
            style={{ backgroundColor: COLORS.paper, color: COLORS.ink, border: `1px dashed ${COLORS.ink}44` }}
          >
            {file ? "✓ נבחרה תמונה (להחלפה)" : "בחירת תמונה מהטלפון"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files[0];
                e.target.value = "";
                if (!f) return;
                setFile(f);
                setPreview(URL.createObjectURL(f));
              }}
            />
          </label>
          {preview && <img src={preview} alt="תצוגה מקדימה" className="h-28 w-full rounded-xl object-cover" />}
          <input
            placeholder="השם שלך (אופציונלי, לקרדיט)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-xl px-3 py-2 text-sm"
            style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
          />
          <label className="flex items-center gap-2 text-sm" style={{ color: COLORS.ink }}>
            <input type="checkbox" checked={owns} onChange={(e) => setOwns(e.target.checked)} />
            אני צילמתי את התמונה ומאשר/ת לרחובותי לפרסם אותה
          </label>
          {msg && (
            <p className="text-xs" style={{ color: COLORS.coral }}>
              {msg}
            </p>
          )}
          <button
            disabled={busy}
            onClick={async () => {
              if (!file) return setMsg("נא לבחור תמונה.");
              if (!owns) return setMsg("יש לאשר שצילמת את התמונה ושמותר לפרסם אותה.");
              setMsg("");
              setBusy(true);
              const ok = await onSubmitPhoto(placeId, file, name);
              setBusy(false);
              if (ok) setDone(true);
              else setMsg("השליחה נכשלה, נסו שוב.");
            }}
            className="rounded-full px-4 py-2 text-sm font-semibold"
            style={{ backgroundColor: COLORS.accent, color: COLORS.paper, opacity: busy ? 0.6 : 1 }}
          >
            {busy ? "שולח..." : "שליחת התמונה"}
          </button>
        </div>
      )}
    </div>
  );
}

function PlaceFullCard({ p, isAdmin, onApprove, onDelete, onImage, pending, onSubmitPhoto }) {
  return (
    <div
      id={`place-${p.id}`}
      className="overflow-hidden rounded-2xl"
      style={{ backgroundColor: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
    >
      <PlaceImage src={p.image_url} className="h-40 w-full" />
      <div className="flex flex-col gap-1.5 p-4">
        <h3 className="text-base font-semibold" style={{ color: COLORS.ink, fontFamily: "Suez One, serif" }}>
          {p.name}
        </h3>
        <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.7 }}>
          📍 {p.address}
        </p>
        {p.hours && (
          <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.7 }}>
            🕒 {p.hours}
          </p>
        )}
        {p.description && (
          <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.85 }}>
            {p.description}
          </p>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span className="rounded-full px-2.5 py-1 text-xs" style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink }}>
            כניסה חופשית
          </span>
          {p.target_audience && (
            <span className="rounded-full px-2.5 py-1 text-xs" style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink }}>
              {p.target_audience}
            </span>
          )}
          <a
            href={navLink(p)}
            target="_blank"
            rel="noopener noreferrer"
            className="mr-auto rounded-full px-4 py-1.5 text-sm font-semibold"
            style={{ backgroundColor: COLORS.accent, color: COLORS.paper }}
          >
            ניווט
          </a>
        </div>
        {!isAdmin && !pending && onSubmitPhoto && <PhotoSubmit placeId={p.id} onSubmitPhoto={onSubmitPhoto} />}
        {isAdmin && (
          <div className="mt-2 flex flex-col gap-2 border-t pt-2" style={{ borderColor: `${COLORS.ink}22` }}>
            {pending && (
              <>
                <p className="text-xs font-semibold" style={{ color: COLORS.accent }}>
                  ⚠️ לפני אישור: לוודא שהכניסה למקום באמת חינמית
                </p>
                {(p.submitter_name || p.submitter_phone) && (
                  <p className="text-xs" style={{ color: COLORS.ink, opacity: 0.7 }}>
                    הוצע ע"י {p.submitter_name || "אנונימי"} {p.submitter_phone ? `· 📞 ${p.submitter_phone}` : ""}
                  </p>
                )}
              </>
            )}
            <div className="flex flex-wrap gap-2">
              {pending && (
                <button
                  onClick={() => onApprove(p.id)}
                  className="rounded-full px-3 py-1.5 text-xs font-semibold"
                  style={{ backgroundColor: COLORS.teal, color: COLORS.paper }}
                >
                  אישור ופרסום
                </button>
              )}
              <label
                className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold"
                style={{ backgroundColor: COLORS.yellow, color: COLORS.ink }}
              >
                {p.image_url ? "החלפת תמונה" : "הוספת תמונה"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files[0];
                    e.target.value = "";
                    if (f) onImage(p.id, f);
                  }}
                />
              </label>
              <button
                onClick={() => window.confirm(`למחוק את "${p.name}"?`) && onDelete(p.id)}
                className="rounded-full px-3 py-1.5 text-xs font-semibold"
                style={{ backgroundColor: COLORS.ink, color: COLORS.paper }}
              >
                {pending ? "דחייה ומחיקה" : "מחיקה"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function recurDates(start, until) {
  const out = [];
  if (!start || !until) return out;
  const d = new Date(start + "T00:00:00");
  const end = new Date(until + "T00:00:00");
  while (d <= end && out.length < 26) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    out.push(`${y}-${m}-${day}`);
    d.setDate(d.getDate() + 7);
  }
  return out;
}

function ImageEditor({ file, onCancel, onDone }) {
  const RATIOS = [
    { label: "כמו בכרטיס", r: 2.5 },
    { label: "4:3", r: 4 / 3 },
    { label: "ריבוע", r: 1 },
  ];
  const canvasRef = useRef(null);
  const imgRef = useRef(null);
  const drag = useRef(null);
  const [ready, setReady] = useState(false);
  const [rot, setRot] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [ratioIdx, setRatioIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ratio = RATIOS[ratioIdx].r;
  const PW = 320;
  const PH = Math.round(PW / ratio);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setReady(true);
    };
    img.onerror = () => setErr("לא הצלחנו לפתוח את התמונה.");
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // מחשב גבולות הזזה כך שהתמונה תמיד תכסה את המסגרת
  function geometry(w, h) {
    const img = imgRef.current;
    const swap = rot % 180 !== 0;
    const rw = swap ? img.height : img.width;
    const rh = swap ? img.width : img.height;
    const scale = Math.max(w / rw, h / rh) * zoom;
    const maxX = Math.max(0, (rw * scale - w) / 2);
    const maxY = Math.max(0, (rh * scale - h) / 2);
    return { scale, maxX, maxY };
  }

  function draw(canvas, w, h) {
    const img = imgRef.current;
    const { scale, maxX, maxY } = geometry(w, h);
    const ox = Math.max(-1, Math.min(1, off.x)) * maxX;
    const oy = Math.max(-1, Math.min(1, off.y)) * maxY;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2 + ox, h / 2 + oy);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.scale(scale, scale);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
  }

  useEffect(() => {
    if (!ready || !canvasRef.current) return;
    draw(canvasRef.current, PW, PH);
  });

  function onPointerDown(e) {
    drag.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e) {
    if (!drag.current || !ready) return;
    const { maxX, maxY } = geometry(PW, PH);
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    const nx = maxX ? drag.current.ox + dx / maxX : 0;
    const ny = maxY ? drag.current.oy + dy / maxY : 0;
    setOff({ x: Math.max(-1, Math.min(1, nx)), y: Math.max(-1, Math.min(1, ny)) });
  }
  function onPointerUp() {
    drag.current = null;
  }

  function rotate(dir) {
    setRot((r) => (r + dir * 90 + 360) % 360);
    setOff({ x: 0, y: 0 });
  }

  function save() {
    setBusy(true);
    const W = 1000;
    const H = Math.round(W / ratio);
    const c = document.createElement("canvas");
    // התזוזה נשמרת ביחס, כך שהתוצאה זהה לתצוגה המקדימה
    draw(c, W, H);
    c.toBlob(
      (blob) => {
        setBusy(false);
        if (blob) onDone(blob);
        else setErr("השמירה נכשלה, נסו שוב.");
      },
      "image/jpeg",
      0.8
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
      dir="rtl"
    >
      <div className="w-full max-w-sm rounded-2xl p-4" style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}>
        <p className="mb-2 text-sm font-medium">עריכת תמונה - גררו להזזה</p>
        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            style={{ width: PW, height: PH, maxWidth: "100%", touchAction: "none", borderRadius: 12, background: "#eee", cursor: "grab" }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          />
        </div>
        <div className="mt-3 flex items-center gap-2 text-sm">
          <span>זום</span>
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(e) => setZoom(parseFloat(e.target.value))}
            className="flex-1"
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          <button type="button" onClick={() => rotate(-1)} className="rounded-xl px-3 py-1.5" style={{ border: `1px solid ${COLORS.ink}33` }}>
            ↺ סיבוב
          </button>
          <button type="button" onClick={() => rotate(1)} className="rounded-xl px-3 py-1.5" style={{ border: `1px solid ${COLORS.ink}33` }}>
            ↻ סיבוב
          </button>
          {RATIOS.map((x, i) => (
            <button
              key={x.label}
              type="button"
              onClick={() => {
                setRatioIdx(i);
                setOff({ x: 0, y: 0 });
              }}
              className="rounded-xl px-3 py-1.5"
              style={{
                border: `1px solid ${COLORS.ink}33`,
                backgroundColor: i === ratioIdx ? COLORS.teal : "transparent",
                color: i === ratioIdx ? "#fff" : COLORS.ink,
              }}
            >
              {x.label}
            </button>
          ))}
        </div>
        {err && (
          <p className="mt-2 text-xs" style={{ color: COLORS.coral }}>
            {err}
          </p>
        )}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            disabled={!ready || busy}
            onClick={save}
            className="flex-1 rounded-xl px-3 py-2 text-sm font-medium text-white"
            style={{ backgroundColor: COLORS.coral, opacity: !ready || busy ? 0.6 : 1 }}
          >
            {busy ? "שומר..." : "שמירה והעלאה"}
          </button>
          <button type="button" onClick={onCancel} className="rounded-xl px-4 py-2 text-sm" style={{ border: `1px solid ${COLORS.ink}33` }}>
            ביטול
          </button>
        </div>
      </div>
    </div>
  );
}

function Spinner({ size = 28 }) {
  return (
    <div className="flex justify-center py-4">
      <div
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          border: `3px solid ${COLORS.inkLight}`,
          borderTopColor: COLORS.accent,
          animation: "spin 0.8s linear infinite",
        }}
      />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function EventCard({ ev, isAdmin, onDelete, onEdit, onToggleFeatured, compact = false }) {
  const [descExpanded, setDescExpanded] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const clickCounts = useContext(ClickCountsContext);
  const dateObj = new Date(ev.date + "T00:00:00");
  const day = dateObj.toLocaleDateString("he-IL", { day: "2-digit" });
  const month = dateObj.toLocaleDateString("he-IL", { month: "short" });
  const weekday = dateObj.toLocaleDateString("he-IL", { weekday: "short" });

  function addToCalendar() {
    const pad = (n) => String(n).padStart(2, "0");
    const [y, m, d] = ev.date.split("-");
    let startStr, endStr;
    if (ev.time) {
      const [hh, mm] = ev.time.split(":");
      startStr = `${y}${m}${d}T${pad(hh)}${pad(mm)}00`;
      const endDate = new Date(`${ev.date}T${ev.time}`);
      endDate.setHours(endDate.getHours() + 2);
      endStr = `${endDate.getFullYear()}${pad(endDate.getMonth() + 1)}${pad(endDate.getDate())}T${pad(
        endDate.getHours()
      )}${pad(endDate.getMinutes())}00`;
    } else {
      startStr = `${y}${m}${d}`;
      const endDate = new Date(`${ev.date}T00:00:00`);
      endDate.setDate(endDate.getDate() + 1);
      endStr = `${endDate.getFullYear()}${pad(endDate.getMonth() + 1)}${pad(endDate.getDate())}`;
    }
    const dateLine = ev.time ? `DTSTART:${startStr}\nDTEND:${endStr}` : `DTSTART;VALUE=DATE:${startStr}\nDTEND;VALUE=DATE:${endStr}`;
    const location = [ev.venue, ev.city].filter(Boolean).join(", ");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      dateLine,
      `SUMMARY:${ev.title}`,
      location ? `LOCATION:${location}` : "",
      ev.description ? `DESCRIPTION:${ev.description.replace(/\n/g, "\\n")}` : "",
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .filter(Boolean)
      .join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${ev.title}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function shareEvent() {
    const dateLabel = dateObj.toLocaleDateString("he-IL", { day: "2-digit", month: "2-digit", year: "numeric" });
    const text = `${ev.title}\n📅 ${dateLabel}${ev.time ? ` בשעה ${ev.time}` : ""}\n📍 ${ev.city}${
      ev.venue ? ` · ${ev.venue}` : ""
    }\n\nעוד אירועים ופעילויות ב-רחובותי: ${SITE_URL}/?src=share`;

    if (navigator.share) {
      if (ev.image_url) {
        try {
          const res = await fetch(ev.image_url);
          const blob = await res.blob();
          const file = new File([blob], "event.jpg", { type: blob.type || "image/jpeg" });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ title: ev.title, text, files: [file] });
            return;
          }
        } catch {
          // fall through to text-only share below
        }
      }
      navigator.share({ title: ev.title, text }).catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
    }
  }

  return (
    <div
      className="event-card-anim flex h-full flex-col overflow-hidden rounded-2xl shadow-sm transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
      style={{ backgroundColor: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
    >
      <div className={`relative w-full flex-shrink-0 ${compact ? "h-20" : "h-32"}`} style={{ backgroundColor: COLORS.inkLight }}>
        {isNewEvent(ev.created_at) && (
          <span
            className="absolute left-2 top-2 z-10 rounded-full px-2 py-0.5 text-xs font-semibold shadow-sm"
            style={{ backgroundColor: COLORS.accent, color: COLORS.paper }}
          >
            חדש
          </span>
        )}
        {ev.image_url ? (
          <img loading="lazy" decoding="async"
            src={ev.image_url}
            alt={ev.title}
            className="h-full w-full object-cover"
            onError={(e) => {
              e.target.style.display = "none";
              e.target.nextSibling.style.display = "flex";
            }}
          />
        ) : null}
        <div
          className="absolute inset-0 flex items-center justify-center text-4xl"
          style={{ display: ev.image_url ? "none" : "flex" }}
        >
          <CategoryIcon category={ev.category} size={40} color={COLORS.ink} />
        </div>
        <div
          className="absolute top-2 right-2 flex flex-col items-center rounded-lg px-2 py-1 text-center shadow-sm"
          style={{ backgroundColor: COLORS.paper }}
        >
          <span className="text-xs font-medium" style={{ color: COLORS.ink, opacity: 0.6 }}>
            {weekday}
          </span>
          <span style={{ fontFamily: "Suez One, serif", fontSize: "1.1rem", lineHeight: 1, color: COLORS.ink }}>
            {day}
          </span>
          <span className="text-xs" style={{ color: COLORS.ink, opacity: 0.6 }}>
            {month}
          </span>
        </div>
      </div>

      <div className={`flex flex-1 flex-col ${compact ? "gap-2 p-3" : "gap-2.5 p-4"}`}>
        <div className="flex flex-wrap items-center gap-1.5">
          {ev.featured && (
            <span
              className="rounded-full px-2 py-0.5 text-xs font-bold"
              style={{ backgroundColor: COLORS.accent, color: COLORS.paper }}
            >
              ⭐ מומלץ
            </span>
          )}
          <span
            className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
            style={{ backgroundColor: COLORS.teal, color: COLORS.paper }}
          >
            <CategoryIcon category={ev.category} size={13} color={COLORS.paper} /> {ev.category}
          </span>
          {ev.target_audience && !compact && (
            <span
              className="rounded-full px-2 py-0.5 text-xs font-medium"
              style={{ backgroundColor: COLORS.yellow, color: COLORS.ink }}
            >
              👥 {ev.target_audience}
            </span>
          )}
        </div>
        <h3
          className={`${compact ? "text-sm" : "text-base"} font-semibold leading-snug`}
          style={{ color: COLORS.ink, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
        >
          {ev.title}
        </h3>
        <p className={`text-xs ${compact ? "truncate" : ""}`} style={{ color: COLORS.ink, opacity: 0.65 }}>
          📍 {ev.city} · {ev.venue}
          {ev.time ? ` · 🕒 ${ev.time}` : ""}
        </p>
        {ev.description && !compact && (
          <div>
            <p
              className="text-xs"
              style={
                descExpanded
                  ? { color: COLORS.ink, opacity: 0.75 }
                  : {
                      color: COLORS.ink,
                      opacity: 0.75,
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }
              }
            >
              {ev.description}
            </p>
            {ev.description.length > 60 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDescExpanded((s) => !s);
                }}
                className="text-xs font-semibold"
                style={{ color: COLORS.accent }}
              >
                {descExpanded ? "הצג פחות" : "עוד..."}
              </button>
            )}
          </div>
        )}
        {isAdmin && ev.contact_phone && (
          <p className="text-xs font-semibold" style={{ color: COLORS.accent }}>
            📞 {ev.contact_phone} (למנהל/ת בלבד)
          </p>
        )}
        {isAdmin && ev.vendor_url && (
          <p className="text-xs font-semibold" style={{ color: COLORS.accent }}>
            👆 {clickCounts[ev.id] || 0} לחצו על "לפרטים" (למנהל/ת בלבד)
          </p>
        )}
        <div className={`mt-auto flex justify-between gap-2 pt-1 ${compact ? "flex-col items-start" : "items-center"}`}>
          <span className="text-xs" style={{ color: COLORS.ink, opacity: 0.7 }}>
            {ev.price}
          </span>
          <div className={`flex items-center gap-2 ${compact ? "flex-wrap" : ""}`}>
            {isAdmin && (
              <button
                onClick={() => onToggleFeatured(ev.id, ev.featured)}
                aria-label="הצגת מומלץ"
                className="flex items-center justify-center rounded-full p-2"
                style={{
                  backgroundColor: ev.featured ? COLORS.accent : COLORS.inkLight,
                  color: ev.featured ? COLORS.paper : COLORS.ink,
                }}
              >
                <i className="ti ti-star" style={{ fontSize: 16 }} aria-hidden="true"></i>
              </button>
            )}
            {isAdmin && (
              <button
                onClick={() => onEdit(ev)}
                className="rounded-lg px-2 py-1.5 text-xs font-semibold"
                style={{ backgroundColor: COLORS.teal, color: COLORS.paper }}
              >
                עריכה
              </button>
            )}
            {isAdmin && (
              <button
                onClick={() => onDelete(ev.id)}
                className="rounded-lg px-2 py-1.5 text-xs font-semibold"
                style={{ backgroundColor: COLORS.ink, color: COLORS.paper }}
              >
                מחיקה
              </button>
            )}
            <button
              onClick={addToCalendar}
              aria-label="הוספה ליומן"
              className="flex items-center justify-center rounded-full p-2"
              style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink }}
            >
              <i className="ti ti-calendar-plus" style={{ fontSize: 16 }} aria-hidden="true"></i>
            </button>
            <button
              onClick={shareEvent}
              aria-label="שיתוף האירוע"
              className="flex items-center justify-center rounded-full p-2"
              style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81a3 3 0 100-6 3 3 0 00-3 3c0 .24.04.47.09.7L8.04 9.81A2.99 2.99 0 006 9a3 3 0 000 6c.76 0 1.44-.3 1.96-.77l7.13 4.16c-.05.21-.08.43-.08.65a2.96 2.96 0 105.92 0 2.96 2.96 0 00-2.93-3z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setShowDetails(true)}
              className="rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
              style={{ backgroundColor: COLORS.accent, color: COLORS.paper }}
            >
              לפרטים ←
            </button>
          </div>
        </div>
      </div>
      {showDetails && (
        <EventDetailsModal
          ev={ev}
          isAdmin={isAdmin}
          onClose={() => setShowDetails(false)}
          onShare={shareEvent}
          onCalendar={addToCalendar}
        />
      )}
    </div>
  );
}

function EventDetailsModal({ ev, isAdmin, onClose, onShare, onCalendar }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const dateObj = new Date(ev.date + "T00:00:00");
  const dateLabel = dateObj.toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const timeLabel = ev.time ? (ev.end_time ? `${ev.end_time} - ${ev.time}` : ev.time) : "";
  const place = [ev.venue, ev.city].filter(Boolean).join(" · ");

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      style={{ backgroundColor: "rgba(0,0,0,0.5)", fontFamily: "Rubik, sans-serif" }}
      onClick={onClose}
      dir="rtl"
    >
      <div
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl sm:rounded-2xl"
        style={{ backgroundColor: COLORS.paper }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="סגירה"
          className="absolute left-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full text-lg shadow"
          style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
        >
          ✕
        </button>
        {ev.image_url && (
          <img src={ev.image_url} alt={ev.title} className="w-full object-cover" style={{ maxHeight: "40vh" }} />
        )}
        <div className="flex flex-col gap-3 p-5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
              style={{ backgroundColor: COLORS.teal, color: COLORS.paper }}
            >
              <CategoryIcon category={ev.category} size={13} color={COLORS.paper} /> {ev.category}
            </span>
            {ev.target_audience && (
              <span
                className="rounded-full px-2 py-0.5 text-xs font-medium"
                style={{ backgroundColor: COLORS.yellow, color: COLORS.ink }}
              >
                👥 {ev.target_audience}
              </span>
            )}
          </div>
          <h2 className="text-lg font-bold leading-snug" style={{ color: COLORS.ink }}>
            {ev.title}
          </h2>
          <div className="flex flex-col gap-1 text-sm" style={{ color: COLORS.ink }}>
            <span>📅 {dateLabel}</span>
            {timeLabel && <span>🕒 {timeLabel}</span>}
            {place && <span>📍 {place}</span>}
            {ev.price && <span>💰 {ev.price}</span>}
            {ev.vendor_name && <span>🏷️ {ev.vendor_name}</span>}
            {isAdmin && ev.contact_phone && (
              <span className="font-semibold" style={{ color: COLORS.accent }}>
                📞 {ev.contact_phone} (למנהל/ת בלבד)
              </span>
            )}
          </div>
          {ev.description && (
            <p className="whitespace-pre-line text-sm leading-relaxed" style={{ color: COLORS.ink, opacity: 0.85 }}>
              {ev.description}
            </p>
          )}
          <div className="flex flex-col gap-2 pt-2">
            {ev.vendor_url && (
              <a
                href={ev.vendor_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => { if (!isAdmin) trackEventClick(ev.id); }}
                className="rounded-full px-4 py-2.5 text-center text-sm font-semibold"
                style={{ backgroundColor: COLORS.accent, color: COLORS.paper }}
              >
                לרישום ולפרטים נוספים ←
              </a>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onCalendar}
                className="flex-1 rounded-full px-4 py-2 text-sm font-medium"
                style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink }}
              >
                📅 הוספה ליומן
              </button>
              <button
                type="button"
                onClick={onShare}
                className="flex-1 rounded-full px-4 py-2 text-sm font-medium"
                style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink }}
              >
                שיתוף
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function dedupeSeries(list) {
  const seen = new Set();
  return list.filter((ev) => {
    if (!ev.series_id) return true;
    if (seen.has(ev.series_id)) return false;
    seen.add(ev.series_id);
    return true;
  });
}

function EventStrip({ id, label, bg, color, icon, events, isAdmin, onDelete, onEdit, onToggleFeatured }) {
  if (!events || events.length === 0) return null;
  return (
    <section id={id} className="mx-auto mb-5 max-w-3xl px-4 sm:px-6">
      <div className="mb-2 flex items-center gap-2">
        <span
          className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold"
          style={{ backgroundColor: bg, color, fontFamily: "Rubik, sans-serif" }}
        >
          {icon} {label}
        </span>
        <span className="text-xs" style={{ color: COLORS.ink, opacity: 0.5, fontFamily: "Rubik, sans-serif" }}>
          {events.length}
        </span>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {events.map((ev) => (
          <div key={ev.id} className="w-52 flex-shrink-0">
            <EventCard ev={ev} isAdmin={isAdmin} onDelete={onDelete} onEdit={onEdit} onToggleFeatured={onToggleFeatured} compact />
          </div>
        ))}
      </div>
    </section>
  );
}

const HOME_CATEGORY_ROWS = [
  { label: "סדנאות", cats: ["סדנה"] },
  { label: "כנסים", cats: ["כנס"] },
  { label: "הרצאות", cats: ["הרצאה"] },
  { label: "קורסים", cats: ["קורס"] },
  { label: "אירועים", cats: ["אירוע", "מפגש"] },
  { label: "חוגים", cats: ["חוג"] },
];

function EventRow({ events, isAdmin, onDelete, onEdit, onToggleFeatured, emptyText }) {
  if (events.length === 0) {
    return (
      <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.5, fontFamily: "Rubik, sans-serif" }}>
        {emptyText}
      </p>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {events.map((ev) => (
        <EventCard key={ev.id} ev={ev} isAdmin={isAdmin} onDelete={onDelete} onEdit={onEdit} onToggleFeatured={onToggleFeatured} />
      ))}
    </div>
  );
}

// Groups events by date and renders a date header above each day's events,
// in chronological order.
function DateGroupedEvents({ events, isAdmin, onDelete, onEdit, onToggleFeatured, emptyText }) {
  return (
    <div className="list-fade-anim">
      <DateGroupedEventsInner events={events} isAdmin={isAdmin} onDelete={onDelete} onEdit={onEdit} onToggleFeatured={onToggleFeatured} emptyText={emptyText} />
    </div>
  );
}

function DateGroupedEventsInner({ events, isAdmin, onDelete, onEdit, onToggleFeatured, emptyText }) {
  if (events.length === 0) {
    return (
      <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.5, fontFamily: "Rubik, sans-serif" }}>
        {emptyText}
      </p>
    );
  }
  const sorted = [...events].sort((a, b) => `${a.date}T${a.time || "00:00"}`.localeCompare(`${b.date}T${b.time || "00:00"}`));
  const groups = [];
  sorted.forEach((ev) => {
    const last = groups[groups.length - 1];
    if (last && last.date === ev.date) last.events.push(ev);
    else groups.push({ date: ev.date, events: [ev] });
  });
  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => {
        const dateObj = new Date(group.date + "T00:00:00");
        const label = dateObj.toLocaleDateString("he-IL", {
          weekday: "long",
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
        return (
          <div key={group.date}>
            <h3
              className="mb-2 text-sm font-bold"
              style={{ color: COLORS.ink, fontFamily: "Suez One, serif" }}
            >
              {label}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {group.events.map((ev) => (
                <EventCard key={ev.id} ev={ev} isAdmin={isAdmin} onDelete={onDelete} onEdit={onEdit} onToggleFeatured={onToggleFeatured} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function App() {
  const [events, setEvents] = useState([]);
  const [organizerEmails, setOrganizerEmails] = useState({}); // admin-only: contact_key -> email
  const [businesses, setBusinesses] = useState([]);
  const [showBusinessForm, setShowBusinessForm] = useState(false);
  const [uploadingBusinessImage, setUploadingBusinessImage] = useState(false);
  const [businessForm, setBusinessForm] = useState({
    name: "",
    category: BUSINESS_CATEGORIES[0],
    city: CITIES[0],
    phone: "",
    description: "",
    imageUrl: "",
    websiteUrl: "",
  });
  const [businessError, setBusinessError] = useState("");
  const [places, setPlaces] = useState([]);
  const [showPlaces, setShowPlaces] = useState(false);
  const [showPlaceForm, setShowPlaceForm] = useState(false);
  const [placeError, setPlaceError] = useState("");
  const [placeNotice, setPlaceNotice] = useState("");
  const [uploadingPlaceImage, setUploadingPlaceImage] = useState(false);
  const emptyPlaceForm = {
    name: "",
    address: "",
    description: "",
    hours: "",
    targetAudience: PLACE_AUDIENCES[0],
    imageUrl: "",
    submitterName: "",
    submitterPhone: "",
    freeEntry: false,
    agreedToTerms: false,
  };
  const [placeForm, setPlaceForm] = useState(emptyPlaceForm);
  const [announcements, setAnnouncements] = useState([]);
  const [showAnnouncementsAdmin, setShowAnnouncementsAdmin] = useState(false);
  const [announcementText, setAnnouncementText] = useState("");
  const [announcementLink, setAnnouncementLink] = useState("");
  const [loading, setLoading] = useState(true);
  const [saveError, setSaveError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("הכל");
  const [city, setCity] = useState("הכל");
  const [dateFilter, setDateFilter] = useState("הכל");
  const [specificDate, setSpecificDate] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [session, setSession] = useState(null);
  const isAdmin = !!session;
  const [clickCounts, setClickCounts] = useState({});

  useEffect(() => {
    if (!isAdmin) { setClickCounts({}); return; }
    supabase.rpc("event_click_counts").then(({ data }) => {
      const map = {};
      (data || []).forEach((r) => { map[r.event_id] = Number(r.clicks); });
      setClickCounts(map);
    });
  }, [isAdmin]);
  const [showLogin, setShowLogin] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [viewerCount, setViewerCount] = useState(1);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactSent, setContactSent] = useState(false);
  const [contactError, setContactError] = useState("");
  const [showContact, setShowContact] = useState(false);
  const [contactMessages, setContactMessages] = useState([]);
  const [showInbox, setShowInbox] = useState(false);
  const [showPending, setShowPending] = useState(false);
  const [editingEventId, setEditingEventId] = useState(null);
  const [showTrash, setShowTrash] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [deviceStats, setDeviceStats] = useState(null);
  const [sourceStats, setSourceStats] = useState([]);
  const [weeklyStats, setWeeklyStats] = useState([]);
  const [monthlyStats, setMonthlyStats] = useState([]);
  const [showPastEvents, setShowPastEvents] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [editorFile, setEditorFile] = useState(null);
  const [lastPickedFile, setLastPickedFile] = useState(null);
  const [submitNotice, setSubmitNotice] = useState("");
  const [lastPublishedShareText, setLastPublishedShareText] = useState("");
  const [form, setForm] = useState({
    title: "",
    category: CATEGORIES[0],
    city: CITIES[0],
    date: "",
    time: "",
    endTime: "",
    venue: "",
    price: "",
    description: "",
    targetAudience: TARGET_AUDIENCES[0],
    vendorName: "",
    organizerEmail: "",
    contactPhone: "",
    vendorUrl: "",
    imageUrl: "",
    recurring: false,
    recurUntil: "",
    agreedToTerms: false,
  });

  // Load events from Supabase on mount, then keep listening for live changes
  // from other visitors (new publishes / deletes) via Supabase Realtime.

  useEffect(() => {
    if (document.getElementById("tabler-icons-css")) return;
    const link = document.createElement("link");
    link.id = "tabler-icons-css";
    link.rel = "stylesheet";
    link.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/dist/tabler-icons.min.css";
    document.head.appendChild(link);
  }, []);
  useEffect(() => {
    let cancelled = false;

    async function load() {
      // Visitors only need upcoming events; the admin also sees past ones.
      let query = supabase.from("events").select("*").order("date", { ascending: true });
      if (!isAdmin) {
        const todayLocal = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local time
        query = query.gte("date", todayLocal);
      }
      const { data, error } = await query;
      if (!cancelled) {
        if (error) setSaveError("שגיאה בטעינת האירועים.");
        else setEvents(data || []);
        setLoading(false);
      }
    }
    load();

    const channel = supabase
      .channel("events-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, () => {
        load();
      })
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [isAdmin]);

  // Load businesses (featured listings), also live-updating via Realtime.
  useEffect(() => {
    let cancelled = false;

    async function loadBusinesses() {
      const { data } = await supabase.from("businesses").select("*").order("created_at", { ascending: true });
      if (!cancelled) setBusinesses(data || []);
    }
    loadBusinesses();

    const channel = supabase
      .channel("businesses-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "businesses" }, () => {
        loadBusinesses();
      })
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, []);

  // Daily visitor count via the `daily_visits` table: each session records
  // one row per day; the count is everyone who visited today. We also record
  // where they came from (via a ?src= link) so we can see what's working.
  useEffect(() => {
    const sessionId = Math.random().toString(36).slice(2);
    let cancelled = false;

    async function countToday() {
      const today = new Date().toISOString().slice(0, 10);
      const params = new URLSearchParams(window.location.search);
      const source = params.get("src") || "ישיר";
      await supabase.from("daily_visits").upsert({ day: today, session_id: sessionId, source });
      const { count } = await supabase
        .from("daily_visits")
        .select("*", { count: "exact", head: true })
        .eq("day", today);
      if (!cancelled) setViewerCount(Math.max(1, count || 1));
    }

    countToday();
    return () => {
      cancelled = true;
    };
  }, []);

  // Private unique-device count (admin-only data, not shown on the site):
  // each device keeps a stable random ID and is recorded once per day in
  // `device_visits`. No personal details are stored.
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    let deviceId = null;
    try {
      deviceId = localStorage.getItem("rehovoti_device_id");
      if (!deviceId) {
        deviceId = (crypto.randomUUID && crypto.randomUUID()) ||
          Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem("rehovoti_device_id", deviceId);
      }
      if (localStorage.getItem("rehovoti_device_day") === today) return;
    } catch {
      return; // storage blocked (private mode etc.) — skip silently
    }
    supabase
      .from("device_visits")
      .insert({ day: today, device_id: deviceId })
      .then(({ error }) => {
        if (!error || error.code === "23505") {
          try { localStorage.setItem("rehovoti_device_day", today); } catch {}
        }
      });
  }, []);

  // Admin-only: load organizer emails (kept in a separate private table).
  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    supabase
      .from("event_contacts")
      .select("contact_key,email")
      .then(({ data }) => {
        if (cancelled || !data) return;
        const map = {};
        data.forEach((r) => (map[r.contact_key] = r.email));
        setOrganizerEmails(map);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  // Direct link to the publish form: rehovoty.co.il/?publish
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("publish")) return;
    setShowForm(true);
    setTimeout(() => document.getElementById("publish-section")?.scrollIntoView({ behavior: "smooth" }), 400);
  }, []);

  // Track the logged-in admin session (real Supabase Auth, not just a UI toggle).
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError("");
    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail,
      password: loginPassword,
    });
    if (error) {
      setLoginError("התחברות נכשלה. בדקו מייל וסיסמה.");
      return;
    }
    setLoginEmail("");
    setLoginPassword("");
    setShowLogin(false);
  }

  function compressImage(file, maxWidth = 1000, quality = 0.75) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const reader = new FileReader();
      reader.onload = (ev) => {
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("compress failed"))), "image/jpeg", quality);
        };
        img.onerror = reject;
        img.src = ev.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function handleImageUpload(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setLastPickedFile(file);
    setEditorFile(file);
  }

  async function uploadEditedImage(blob) {
    const file = editorFile;
    setEditorFile(null);
    setUploadingImage(true);
    try {
      const baseName = (file?.name || "image").replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9\-_]/g, "");
      const fileName = `${Date.now()}-${baseName || "image"}.jpg`;
      const { data: uploadData, error } = await supabase.storage.from("event-images").upload(fileName, blob, {
        contentType: "image/jpeg",
      });
      if (error) throw error;
      const { data } = supabase.storage.from("event-images").getPublicUrl(uploadData.path);
      setForm((f) => ({ ...f, imageUrl: data.publicUrl }));
    } catch {
      setSaveError("העלאת התמונה נכשלה, נסו שוב.");
    }
    setUploadingImage(false);
  }

  async function handleBusinessImageUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingBusinessImage(true);
    try {
      const compressed = await compressImage(file);
      const baseName = file.name.replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9\-_]/g, "");
      const fileName = `biz-${Date.now()}-${baseName || "image"}.jpg`;
      const { data: uploadData, error } = await supabase.storage.from("event-images").upload(fileName, compressed, {
        contentType: "image/jpeg",
      });
      if (error) throw error;
      const { data } = supabase.storage.from("event-images").getPublicUrl(uploadData.path);
      setBusinessForm((f) => ({ ...f, imageUrl: data.publicUrl }));
    } catch {
      setBusinessError("העלאת התמונה נכשלה, נסו שוב.");
    }
    setUploadingBusinessImage(false);
  }

  async function handleAddBusiness(e) {
    e.preventDefault();
    if (!businessForm.name || !businessForm.phone || !businessForm.imageUrl) {
      setBusinessError("נא למלא שם, טלפון, ולהעלות תמונה/לוגו.");
      return;
    }
    setBusinessError("");
    const { error } = await supabase.from("businesses").insert({
      name: businessForm.name,
      category: businessForm.category,
      city: businessForm.city,
      phone: businessForm.phone,
      description: businessForm.description || null,
      image_url: businessForm.imageUrl,
      website_url: businessForm.websiteUrl || null,
    });
    if (error) {
      setBusinessError("ההוספה נכשלה: " + error.message);
      return;
    }
    setBusinessForm({
      name: "",
      category: BUSINESS_CATEGORIES[0],
      city: CITIES[0],
      phone: "",
      description: "",
      imageUrl: "",
      websiteUrl: "",
    });
    setShowBusinessForm(false);
  }

  async function deleteBusiness(id) {
    await supabase.from("businesses").delete().eq("id", id);
  }

  // Places (free-entry spots) + top updates bar. Admin sees everything via RLS,
  // the public only sees approved places / active announcements.
  async function loadPlaces() {
    // The submitter's phone is for the admin only, so visitors never receive it.
    const columns = isAdmin
      ? "*"
      : "id, created_at, name, address, description, hours, target_audience, image_url, free_entry, status";
    const { data } = await supabase.from("places").select(columns).order("created_at", { ascending: true });
    setPlaces(data || []);
  }
  async function loadAnnouncements() {
    const { data } = await supabase.from("announcements").select("*").order("created_at", { ascending: false });
    setAnnouncements(data || []);
  }
  const [pendingPhotos, setPendingPhotos] = useState([]);
  async function loadPendingPhotos() {
    if (!isAdmin) return setPendingPhotos([]);
    const { data } = await supabase
      .from("place_photos")
      .select("*")
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    setPendingPhotos(data || []);
  }
  useEffect(() => {
    loadPlaces();
    loadAnnouncements();
    loadPendingPhotos();
  }, [isAdmin]);

  // Visitor sends a photo of a place; it waits for admin approval.
  async function submitPlacePhoto(placeId, file, name) {
    try {
      const url = await uploadPlaceFile(file);
      const { error } = await supabase.from("place_photos").insert({
        place_id: placeId,
        image_url: url,
        submitter_name: name || null,
        owns_rights: true,
        status: "pending",
      });
      if (error) return false;
      const place = places.find((p) => p.id === placeId);
      notifyByEmail("תמונה חדשה של מקום ממתינה לאישור", { name, message: place ? place.name : "" });
      return true;
    } catch {
      return false;
    }
  }

  async function approvePhoto(photo) {
    const { error } = await supabase.from("places").update({ image_url: photo.image_url }).eq("id", photo.place_id);
    if (error) return window.alert("האישור נכשל, נסו שוב.");
    await supabase.from("place_photos").update({ status: "approved" }).eq("id", photo.id);
    setPlaces((prev) => prev.map((p) => (p.id === photo.place_id ? { ...p, image_url: photo.image_url } : p)));
    setPendingPhotos((prev) => prev.filter((x) => x.id !== photo.id));
  }

  async function rejectPhoto(id) {
    const { error } = await supabase.from("place_photos").delete().eq("id", id);
    if (!error) setPendingPhotos((prev) => prev.filter((x) => x.id !== id));
  }

  const approvedPlaces = useMemo(() => places.filter((p) => p.status === "approved"), [places]);
  const pendingPlaces = useMemo(() => places.filter((p) => p.status === "pending"), [places]);
  const activeAnnouncements = useMemo(() => announcements.filter((a) => a.active), [announcements]);

  function openPlaces(placeId) {
    setShowPlaces(true);
    setShowMenu(false);
    if (placeId) setTimeout(() => document.getElementById(`place-${placeId}`)?.scrollIntoView({ behavior: "smooth" }), 80);
    else window.scrollTo(0, 0);
  }

  function handleAnnouncementLink(link) {
    if (link === "#places-section" || link === "#places") return openPlaces();
    if (link.startsWith("#")) return document.getElementById(link.slice(1))?.scrollIntoView({ behavior: "smooth" });
    window.open(link, "_blank", "noopener");
  }

  async function uploadPlaceFile(file) {
    const compressed = await compressImage(file);
    const fileName = `place-${Date.now()}.jpg`;
    const { data: up, error } = await supabase.storage.from("event-images").upload(fileName, compressed, {
      contentType: "image/jpeg",
    });
    if (error) throw error;
    return supabase.storage.from("event-images").getPublicUrl(up.path).data.publicUrl;
  }

  async function handlePlaceImageUpload(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setUploadingPlaceImage(true);
    try {
      const url = await uploadPlaceFile(file);
      setPlaceForm((f) => ({ ...f, imageUrl: url }));
    } catch {
      setPlaceError("העלאת התמונה נכשלה, נסו שוב.");
    }
    setUploadingPlaceImage(false);
  }

  async function handlePlaceSubmit(e) {
    e.preventDefault();
    if (!placeForm.name.trim() || !placeForm.address.trim()) {
      setPlaceError("נא למלא שם מקום וכתובת.");
      return;
    }
    if (!placeForm.freeEntry) {
      setPlaceError("אפשר להציע רק מקומות עם כניסה חינמית - נא לאשר את הסימון.");
      return;
    }
    if (!isAdmin && !placeForm.agreedToTerms) {
      setPlaceError("יש לאשר את תקנון האתר לפני השליחה.");
      return;
    }
    setPlaceError("");
    const { error } = await supabase.from("places").insert({
      name: placeForm.name.trim(),
      address: placeForm.address.trim(),
      description: placeForm.description || null,
      hours: placeForm.hours || null,
      target_audience: placeForm.targetAudience,
      image_url: placeForm.imageUrl || null,
      submitter_name: placeForm.submitterName || null,
      submitter_phone: placeForm.submitterPhone || null,
      free_entry: true,
      status: isAdmin ? "approved" : "pending",
    });
    if (error) {
      setPlaceError("השליחה נכשלה: " + error.message);
      return;
    }
    if (!isAdmin) {
      notifyByEmail("מקום חדש ממתין לאישור", {
        name: placeForm.submitterName,
        message: `${placeForm.name} · ${placeForm.address}`,
      });
    }
    setPlaceNotice(isAdmin ? "המקום נוסף ✓" : "תודה! המקום נשלח ✓ הוא יופיע באתר לאחר אישור.");
    setPlaceForm(emptyPlaceForm);
    setShowPlaceForm(false);
    loadPlaces();
  }

  async function approvePlace(id) {
    const { error } = await supabase.from("places").update({ status: "approved" }).eq("id", id);
    if (!error) setPlaces((prev) => prev.map((p) => (p.id === id ? { ...p, status: "approved" } : p)));
  }

  async function deletePlace(id) {
    const { error } = await supabase.from("places").delete().eq("id", id);
    if (!error) setPlaces((prev) => prev.filter((p) => p.id !== id));
  }

  async function changePlaceImage(id, file) {
    try {
      const url = await uploadPlaceFile(file);
      const { error } = await supabase.from("places").update({ image_url: url }).eq("id", id);
      if (!error) setPlaces((prev) => prev.map((p) => (p.id === id ? { ...p, image_url: url } : p)));
    } catch {
      window.alert("העלאת התמונה נכשלה, נסו שוב.");
    }
  }

  async function addAnnouncement(e) {
    e.preventDefault();
    if (!announcementText.trim()) return;
    const { error } = await supabase
      .from("announcements")
      .insert({ text: announcementText.trim(), link: announcementLink.trim() || null });
    if (!error) {
      setAnnouncementText("");
      setAnnouncementLink("");
      loadAnnouncements();
    }
  }

  async function toggleAnnouncement(a) {
    const { error } = await supabase.from("announcements").update({ active: !a.active }).eq("id", a.id);
    if (!error) setAnnouncements((prev) => prev.map((x) => (x.id === a.id ? { ...x, active: !a.active } : x)));
  }

  async function deleteAnnouncement(id) {
    const { error } = await supabase.from("announcements").delete().eq("id", id);
    if (!error) setAnnouncements((prev) => prev.filter((x) => x.id !== id));
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  async function handleContactSubmit(e) {
    e.preventDefault();
    if (!contactMessage.trim()) return;
    if (!contactPhone.trim() && !contactEmail.trim()) {
      setContactError("נא למלא טלפון או אימייל, כדי שנוכל לחזור אליכם.");
      return;
    }
    const { error } = await supabase.from("contact_messages").insert({
      name: contactName || null,
      email: contactEmail || null,
      phone: contactPhone || null,
      message: contactMessage,
    });
    if (error) {
      setContactError("השליחה נכשלה, נסו שוב.");
      return;
    }
    setContactError("");
    setContactSent(true);
    notifyByEmail("פנייה חדשה מטופס יצירת קשר", {
      name: contactName,
      email: contactEmail,
      phone: contactPhone,
      message: contactMessage,
    });
    setContactName("");
    setContactEmail("");
    setContactPhone("");
    setContactMessage("");
  }

  // Admin-only: load the contact inbox once logged in.
  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    async function loadInbox() {
      const { data } = await supabase
        .from("contact_messages")
        .select("*")
        .order("created_at", { ascending: false });
      if (!cancelled) setContactMessages(data || []);
    }
    loadInbox();
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  // Admin-only: load full visit history (all-time) and break it down by
  // source, by week, and by month. Re-runs whenever the panel is opened.
  // Fetches in pages of 1000 since that's Supabase's default per-request row cap.
  useEffect(() => {
    if (!isAdmin || !showStats) return;
    let cancelled = false;
    async function loadStats() {
      supabase.rpc("device_stats").then(({ data }) => {
        if (!cancelled && data) setDeviceStats(data);
      });
      let allRows = [];
      let from = 0;
      const pageSize = 1000;
      while (true) {
        const { data } = await supabase
          .from("daily_visits")
          .select("source, day")
          .order("day", { ascending: true })
          .range(from, from + pageSize - 1);
        if (!data || data.length === 0) break;
        allRows = allRows.concat(data);
        if (data.length < pageSize) break;
        from += pageSize;
      }
      if (cancelled) return;

      const counts = {};
      allRows.forEach((row) => {
        const src = row.source || "ישיר";
        counts[src] = (counts[src] || 0) + 1;
      });
      setSourceStats(
        Object.entries(counts)
          .map(([source, count]) => ({ source, count }))
          .sort((a, b) => b.count - a.count)
      );

      // Weekly: bucket by the Sunday that starts each row's week, last 8 weeks.
      const weekCounts = {};
      allRows.forEach((row) => {
        const d = new Date(row.day + "T00:00:00");
        d.setDate(d.getDate() - d.getDay());
        const key = d.toISOString().slice(0, 10);
        weekCounts[key] = (weekCounts[key] || 0) + 1;
      });
      setWeeklyStats(
        Object.entries(weekCounts)
          .sort((a, b) => b[0].localeCompare(a[0]))
          .slice(0, 8)
          .map(([weekStart, count]) => ({ weekStart, count }))
      );

      // Monthly: bucket by year-month.
      const monthCounts = {};
      allRows.forEach((row) => {
        const key = row.day.slice(0, 7);
        monthCounts[key] = (monthCounts[key] || 0) + 1;
      });
      setMonthlyStats(
        Object.entries(monthCounts)
          .sort((a, b) => b[0].localeCompare(a[0]))
          .slice(0, 6)
          .map(([month, count]) => ({ month, count }))
      );
    }
    loadStats();
    return () => {
      cancelled = true;
    };
  }, [isAdmin, showStats]);

  // Ticks every minute so events with a specific time disappear right when
  // they start, not just at midnight.
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const approvedEvents = useMemo(() => {
    const now = new Date(nowTick);
    return events.filter((ev) => {
      if (ev.status !== "approved") return false;
      if (ev.date < todayStr()) return false;
      if (ev.date === todayStr() && ev.time) {
        const effectiveTime = ev.end_time || ev.time;
        const eventDateTime = new Date(`${ev.date}T${effectiveTime}`);
        return eventDateTime.getTime() >= now.getTime();
      }
      return true;
    });
  }, [events, nowTick]);
  const pendingEvents = useMemo(() => events.filter((ev) => ev.status === "pending"), [events]);
  const trashEvents = useMemo(() => events.filter((ev) => ev.status === "trashed"), [events]);
  // Admin-only: approved events that have already happened (hidden from the public).
  const pastApprovedEvents = useMemo(() => {
    const now = new Date(nowTick);
    return events
      .filter((ev) => {
        if (ev.status !== "approved") return false;
        if (ev.date < todayStr()) return true;
        if (ev.date === todayStr() && ev.time) {
          const effectiveTime = ev.end_time || ev.time;
          const eventDateTime = new Date(`${ev.date}T${effectiveTime}`);
          return eventDateTime.getTime() < now.getTime();
        }
        return false;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [events, nowTick]);

  const cityBreakdown = useMemo(() => {
    const counts = {};
    approvedEvents.forEach((ev) => {
      counts[ev.city] = (counts[ev.city] || 0) + 1;
    });
    return [...CITIES, ...SURROUNDING_AREAS]
      .map((c) => ({ city: c, count: counts[c] || 0 }))
      .filter((c) => c.count > 0);
  }, [approvedEvents]);

  const filtered = useMemo(() => {
    return approvedEvents
      .filter((ev) => (query ? ev.title.includes(query) || (ev.venue || "").includes(query) : true))
      .filter((ev) => (category === "הכל" ? true : ev.category === category))
      .filter((ev) => (city === "הכל" ? true : ev.city === city))
      .filter((ev) => (specificDate ? ev.date === specificDate : true))
      .filter((ev) => {
        if (specificDate) return true;
        if (dateFilter === "היום") return ev.date === todayStr();
        if (dateFilter === "השבוע") return isWithinDays(ev.date, 7);
        return true;
      })
      .sort((a, b) => `${a.date}T${a.time || "00:00"}`.localeCompare(`${b.date}T${b.time || "00:00"}`));
  }, [approvedEvents, query, category, city, dateFilter, specificDate]);

  const newEvents = useMemo(() => {
    return approvedEvents
      .filter((ev) => ev.created_at && Date.now() - new Date(ev.created_at).getTime() <= 24 * 60 * 60 * 1000)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [approvedEvents]);

  async function deleteEvent(id) {
    const target = events.find((ev) => ev.id === id);
    const wholeSeries =
      target?.series_id && window.confirm("זה אירוע חוזר. למחוק את כל המועדים בסדרה?\nאישור = כל הסדרה, ביטול = רק המועד הזה");
    let q = supabase.from("events").update({ status: "trashed" });
    q = wholeSeries ? q.eq("series_id", target.series_id) : q.eq("id", id);
    const { error } = await q;
    if (error) setSaveError("מחיקה נכשלה, נסו שוב.");
    else
      setEvents((prev) =>
        prev.map((ev) => (ev.id === id || (wholeSeries && ev.series_id === target.series_id) ? { ...ev, status: "trashed" } : ev))
      );
  }

  async function toggleFeatured(id, current) {
    const { error } = await supabase.from("events").update({ featured: !current }).eq("id", id);
    if (!error) setEvents((prev) => prev.map((ev) => (ev.id === id ? { ...ev, featured: !current } : ev)));
  }

  async function restoreEvent(id) {
    const { error } = await supabase.from("events").update({ status: "approved" }).eq("id", id);
    if (error) setSaveError("השחזור נכשל, נסו שוב.");
    else setEvents((prev) => prev.map((ev) => (ev.id === id ? { ...ev, status: "approved" } : ev)));
  }

  async function permanentlyDeleteEvent(id) {
    const { error } = await supabase.from("events").delete().eq("id", id);
    if (error) setSaveError("מחיקה נכשלה, נסו שוב.");
    else setEvents((prev) => prev.filter((ev) => ev.id !== id));
  }

  async function approveEvent(id) {
    const target = events.find((ev) => ev.id === id);
    let q = supabase.from("events").update({ status: "approved" });
    q = target?.series_id ? q.eq("series_id", target.series_id) : q.eq("id", id);
    const { error } = await q;
    if (error) setSaveError("האישור נכשל, נסו שוב.");
    else {
      if (target?.contact_key && target.status !== "approved") notifyOrganizerApproved(target, organizerEmails[target.contact_key]);
      setEvents((prev) =>
        prev.map((ev) => (ev.id === id || (target?.series_id && ev.series_id === target.series_id) ? { ...ev, status: "approved" } : ev))
      );
    }
  }

  function handleEditStart(ev) {
    setEditingEventId(ev.id);
    setForm({
      title: ev.title || "",
      category: ev.category || CATEGORIES[0],
      city: ev.city || CITIES[0],
      date: ev.date || "",
      time: ev.time || "",
      endTime: ev.end_time || "",
      venue: ev.venue || "",
      price: ev.price || "",
      description: ev.description || "",
      targetAudience: ev.target_audience || TARGET_AUDIENCES[0],
      vendorName: ev.vendor_name || "",
      contactPhone: ev.contact_phone || "",
      vendorUrl: ev.vendor_url || "",
      imageUrl: ev.image_url || "",
      recurring: false,
      recurUntil: "",
      agreedToTerms: true,
    });
    setShowForm(true);
    setSubmitNotice("");
    document.getElementById("publish-section")?.scrollIntoView({ behavior: "smooth" });
  }

  function resetForm() {
    setForm({
      title: "",
      category: CATEGORIES[0],
      city: CITIES[0],
      date: "",
      time: "",
      endTime: "",
      venue: "",
      price: "",
      description: "",
      targetAudience: TARGET_AUDIENCES[0],
      vendorName: "",
      organizerEmail: "",
      contactPhone: "",
      vendorUrl: "",
      imageUrl: "",
      recurring: false,
    recurUntil: "",
    agreedToTerms: false,
    });
    setEditingEventId(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title || !form.date) {
      setSaveError("נא למלא שם אירוע ותאריך.");
      return;
    }
    if (form.recurring && !editingEventId && !form.recurUntil) {
      setSaveError("נא לבחור עד איזה תאריך האירוע חוזר.");
      return;
    }
    if (!editingEventId && !isAdmin && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((form.organizerEmail || "").trim())) {
      setSaveError("נא למלא כתובת מייל תקינה, כדי שנעדכן אתכם כשהאירוע יפורסם.");
      return;
    }
    if (!form.agreedToTerms) {
      setSaveError("יש לאשר את תקנון האתר לפני הפרסום.");
      return;
    }
    const occurrenceDates = form.recurring && !editingEventId ? recurDates(form.date, form.recurUntil) : [form.date];
    const isDuplicate = events.some(
      (ev) =>
        ev.status === "approved" &&
        ev.id !== editingEventId &&
        occurrenceDates.includes(ev.date) &&
        (ev.time || "") === (form.time || "") &&
        ev.title.trim().toLowerCase() === form.title.trim().toLowerCase()
    );
    if (isDuplicate) {
      setSaveError("אירוע עם אותו שם, תאריך ושעה כבר קיים באתר. אם זה עדכון לאירוע קיים, פנו אלינו דרך יצירת קשר.");
      return;
    }
    setSaveError("");
    const payload = {
      title: form.title,
      category: form.category,
      city: form.city === "אחר" ? form.customCity : form.city,
      date: form.date,
      time: form.time || null,
      end_time: form.endTime || null,
      venue: form.venue,
      price: form.price,
      description: form.description || null,
      target_audience: form.targetAudience,
      vendor_name: form.vendorName,
      contact_phone: form.contactPhone || null,
      vendor_url: form.vendorUrl || null,
      image_url: form.imageUrl || null,
    };

    if (editingEventId) {
      const { error } = await supabase.from("events").update(payload).eq("id", editingEventId);
      if (error) {
        setSaveError("העדכון נכשל: " + error.message);
        return;
      }
      setEvents((prev) => prev.map((ev) => (ev.id === editingEventId ? { ...ev, ...payload } : ev)));
      setSubmitNotice("האירוע עודכן ✓");
      resetForm();
      setShowForm(false);
      return;
    }

    const seriesId = occurrenceDates.length > 1 ? crypto.randomUUID() : null;
    const organizerEmail = (form.organizerEmail || "").trim();
    const contactKey = organizerEmail ? crypto.randomUUID() : null;
    if (contactKey) {
      const { error: contactError } = await supabase
        .from("event_contacts")
        .insert({ contact_key: contactKey, email: organizerEmail });
      if (contactError) {
        setSaveError("הפרסום נכשל, נסו שוב.");
        return;
      }
    }
    const base = contactKey ? { ...payload, contact_key: contactKey } : payload;
    const rows = occurrenceDates.map((d) => (seriesId ? { ...base, date: d, series_id: seriesId } : { ...base, date: d }));
    const { error } = await supabase.from("events").insert(rows);
    if (error) {
      setSaveError("הפרסום נכשל: " + error.message);
      return;
    }
    if (contactKey && isAdmin) setOrganizerEmails((prev) => ({ ...prev, [contactKey]: organizerEmail }));
    setSubmitNotice("האירוע נשלח ✓ הוא יופיע באתר לאחר אישור מנהל/ת.");
    notifyByEmail("אירוע חדש ממתין לאישור", {
      name: form.vendorName,
      message: `${form.title} · ${form.city} · ${form.date}${occurrenceDates.length > 1 ? ` (חוזר שבועי, ${occurrenceDates.length} מועדים)` : ""}`,
    });
    const dateLabel = new Date(form.date + "T00:00:00").toLocaleDateString("he-IL", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    setLastPublishedShareText(
      `${form.title}\n📅 ${occurrenceDates.length > 1 ? `כל ${new Date(form.date + "T00:00:00").toLocaleDateString("he-IL", { weekday: "long" })}, החל מ-` : ""}${dateLabel}${form.time ? ` בשעה ${form.time}` : ""}\n📍 ${form.city}${
        form.venue ? ` · ${form.venue}` : ""
      }\n\nעוד אירועים ופעילויות ב-רחובותי: ${SITE_URL}/?src=share`
    );
    resetForm();
    setShowForm(false);
  }

  return (
    <ClickCountsContext.Provider value={clickCounts}>
    <div dir="rtl" style={{ backgroundColor: COLORS.pageBg, minHeight: "100vh" }}>
      <style>{`
        @keyframes cardFadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        .event-card-anim { animation: cardFadeIn 0.35s ease-out both; }
        @keyframes listFadeIn { from { opacity: 0; } to { opacity: 1; } }
        .list-fade-anim { animation: listFadeIn 0.3s ease-out; }
        @keyframes menuSlideIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
        .menu-slide-anim { animation: menuSlideIn 0.2s ease-out; }
      `}</style>
      {/* updates bar - announcements managed by the admin */}
      <UpdatesBar announcements={activeAnnouncements} onLink={handleAnnouncementLink} />
      {/* top menu bar */}
      <div className="sticky top-0 z-10 flex justify-end px-4 py-2" style={{ backgroundColor: COLORS.pageBg }}>
        <div className="relative">
          <button
            onClick={() => setShowMenu((s) => !s)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-lg"
            style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            aria-label="תפריט"
          >
            ☰
          </button>
          {showMenu && (
            <div
              className="menu-slide-anim absolute left-0 mt-2 flex w-48 flex-col overflow-hidden rounded-xl shadow-lg"
              style={{ backgroundColor: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
            >
              <button
                onClick={() => {
                  setShowForm(true);
                  setShowMenu(false);
                  document.getElementById("publish-section")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="px-4 py-3 text-right text-sm"
                style={{ color: COLORS.ink }}
              >
                📢 פרסום אירוע
              </button>
              <button onClick={() => openPlaces()} className="px-4 py-3 text-right text-sm" style={{ color: COLORS.ink }}>
                🌳 פינות חמד חינמיות
                {isAdmin && pendingPlaces.length + pendingPhotos.length > 0 && (
                  <span className="mr-1 text-xs font-bold" style={{ color: COLORS.accent }}>
                    ({pendingPlaces.length + pendingPhotos.length})
                  </span>
                )}
              </button>
              {isAdmin && (
                <button
                  onClick={() => {
                    setShowAnnouncementsAdmin(true);
                    setShowMenu(false);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="px-4 py-3 text-right text-sm"
                  style={{ color: COLORS.ink }}
                >
                  📣 ניהול עדכונים
                </button>
              )}
              {isAdmin && (
                <button
                  onClick={() => {
                    setShowStats(true);
                    setShowMenu(false);
                    setTimeout(() => document.getElementById("stats-section")?.scrollIntoView({ behavior: "smooth" }), 50);
                  }}
                  className="px-4 py-3 text-right text-sm"
                  style={{ color: COLORS.ink }}
                >
                  📊 נתוני כניסות
                </button>
              )}
              {isAdmin && (
                <button
                  onClick={() => {
                    setShowBusinessForm(true);
                    setShowMenu(false);
                    document.getElementById("business-section")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="px-4 py-3 text-right text-sm"
                  style={{ color: COLORS.ink }}
                >
                  🏪 הוספת עסק
                </button>
              )}
              <button
                onClick={() => {
                  if (isAdmin) setShowInbox(true);
                  else setShowContact(true);
                  setShowMenu(false);
                  document.getElementById("footer-section")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="px-4 py-3 text-right text-sm"
                style={{ color: COLORS.ink }}
              >
                📥 פניות
              </button>
              <button
                onClick={() => {
                  setShowAbout(true);
                  setShowMenu(false);
                  document.getElementById("footer-section")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="px-4 py-3 text-right text-sm"
                style={{ color: COLORS.ink }}
              >
                💚 על רחובותי
              </button>
              <button
                onClick={() => {
                  setShowTerms(true);
                  setShowMenu(false);
                  document.getElementById("footer-section")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="px-4 py-3 text-right text-sm"
                style={{ color: COLORS.ink }}
              >
                📜 תקנון
              </button>
            </div>
          )}
        </div>
      </div>

        {showStats && isAdmin && (
        <div id="stats-section" className="mx-auto mt-2 max-w-3xl px-4 sm:px-6">
          <div
            className="flex flex-col gap-4 rounded-2xl p-4"
            style={{ backgroundColor: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold" style={{ color: COLORS.ink, fontFamily: "Suez One, serif" }}>
                📊 נתוני כניסות
              </h2>
              <button onClick={() => setShowStats(false)} className="text-sm underline" style={{ color: COLORS.ink, opacity: 0.6 }}>
                סגירה
              </button>
            </div>

            {deviceStats && (
              <div>
                <p className="mb-2 text-sm font-semibold" style={{ color: COLORS.ink }}>
                  מכשירים שונים (מאז {new Date(deviceStats.since + "T00:00:00").toLocaleDateString("he-IL")})
                </p>
                <div className="mb-2 flex gap-2">
                  <div className="flex-1 rounded-xl p-3 text-center" style={{ backgroundColor: COLORS.inkLight }}>
                    <p className="text-xl font-bold" style={{ color: COLORS.ink }}>{deviceStats.total}</p>
                    <p className="text-xs" style={{ color: COLORS.ink, opacity: 0.65 }}>מכשירים</p>
                  </div>
                  <div className="flex-1 rounded-xl p-3 text-center" style={{ backgroundColor: COLORS.inkLight }}>
                    <p className="text-xl font-bold" style={{ color: COLORS.ink }}>{deviceStats.returning}</p>
                    <p className="text-xs" style={{ color: COLORS.ink, opacity: 0.65 }}>חזרו יותר מיום אחד</p>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  {(deviceStats.days || []).map(({ day, n }) => (
                    <div key={day} className="flex items-center justify-between gap-2">
                      <span className="text-sm" style={{ color: COLORS.ink }}>
                        {new Date(day + "T00:00:00").toLocaleDateString("he-IL", { weekday: "short", day: "numeric", month: "numeric" })}
                      </span>
                      <span className="text-xs" style={{ color: COLORS.ink, opacity: 0.6 }}>
                        {n} מכשירים
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 text-sm font-semibold" style={{ color: COLORS.ink }}>
                לפי מקור (מאז ומעולם - {sourceStats.reduce((sum, s) => sum + s.count, 0)} כניסות)
              </p>
              {sourceStats.length === 0 ? (
                <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.6 }}>
                  אין עדיין נתונים.
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {sourceStats.map(({ source, count }) => {
                    const total = sourceStats.reduce((sum, s) => sum + s.count, 0);
                    const pct = Math.round((count / total) * 100);
                    return (
                      <div key={source} className="flex items-center justify-between gap-2">
                        <span className="text-sm" style={{ color: COLORS.ink }}>
                          {source}
                        </span>
                        <span className="text-xs" style={{ color: COLORS.ink, opacity: 0.6 }}>
                          {count} כניסות · {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold" style={{ color: COLORS.ink }}>
                לפי שבוע (8 שבועות אחרונים)
              </p>
              <div className="flex flex-col gap-1.5">
                {weeklyStats.map(({ weekStart, count }) => (
                  <div key={weekStart} className="flex items-center justify-between gap-2">
                    <span className="text-sm" style={{ color: COLORS.ink }}>
                      שבוע של {new Date(weekStart + "T00:00:00").toLocaleDateString("he-IL")}
                    </span>
                    <span className="text-xs" style={{ color: COLORS.ink, opacity: 0.6 }}>
                      {count} כניסות
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold" style={{ color: COLORS.ink }}>
                לפי חודש
              </p>
              <div className="flex flex-col gap-1.5">
                {monthlyStats.map(({ month, count }) => (
                  <div key={month} className="flex items-center justify-between gap-2">
                    <span className="text-sm" style={{ color: COLORS.ink }}>
                      {new Date(month + "-01T00:00:00").toLocaleDateString("he-IL", { month: "long", year: "numeric" })}
                    </span>
                    <span className="text-xs" style={{ color: COLORS.ink, opacity: 0.6 }}>
                      {count} כניסות
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-xs" style={{ color: COLORS.ink, opacity: 0.45 }}>
              כדי לתייג קישור: הוסיפו ?src=whatsapp או ?src=facebook לסוף כתובת האתר בקישור ששולחים.
            </p>
          </div>
        </div>
        )}

      {/* admin-only: manage the updates bar */}
      {isAdmin && showAnnouncementsAdmin && (
        <div className="mx-auto mt-2 max-w-3xl px-4 sm:px-6">
          <div className="flex flex-col gap-3 rounded-2xl p-4" style={{ backgroundColor: COLORS.paper, fontFamily: "Rubik, sans-serif" }}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold" style={{ color: COLORS.ink, fontFamily: "Suez One, serif" }}>
                📣 ניהול פס העדכונים
              </h2>
              <button onClick={() => setShowAnnouncementsAdmin(false)} className="text-sm underline" style={{ color: COLORS.ink, opacity: 0.6 }}>
                סגירה
              </button>
            </div>
            <form onSubmit={addAnnouncement} className="flex flex-col gap-2">
              <input
                placeholder="טקסט העדכון (קצר)"
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                maxLength={120}
                className="rounded-xl px-3 py-2 text-sm"
                style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink }}
              />
              <input
                placeholder="קישור (אופציונלי) - כתובת אתר, או #places-section לפינות החמד"
                value={announcementLink}
                onChange={(e) => setAnnouncementLink(e.target.value)}
                className="rounded-xl px-3 py-2 text-sm"
                style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink }}
                dir="ltr"
              />
              <button type="submit" className="rounded-full px-4 py-2 text-sm font-semibold" style={{ backgroundColor: COLORS.accent, color: COLORS.paper }}>
                הוספת עדכון
              </button>
            </form>
            {announcements.length === 0 ? (
              <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.6 }}>
                אין עדיין עדכונים.
              </p>
            ) : (
              announcements.map((a) => (
                <div key={a.id} className="flex flex-col gap-2 border-t pt-2" style={{ borderColor: `${COLORS.ink}22` }}>
                  <p className="text-sm" style={{ color: COLORS.ink, opacity: a.active ? 1 : 0.45 }}>
                    {a.text}
                    {!a.active && " (מוסתר)"}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => toggleAnnouncement(a)}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold"
                      style={{ backgroundColor: COLORS.yellow, color: COLORS.ink }}
                    >
                      {a.active ? "הסתרה" : "הצגה"}
                    </button>
                    <button
                      onClick={() => deleteAnnouncement(a.id)}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold"
                      style={{ backgroundColor: COLORS.ink, color: COLORS.paper }}
                    >
                      מחיקה
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* hero */}
      <header className="px-4 pb-5 pt-6 text-center sm:px-10 sm:pt-8">
        <div className="mb-1 flex justify-center">
          <img loading="lazy" decoding="async"
            src="/logo.jpg"
            alt="רחובותי - אירועים ופעילויות ברחובות והסביבה"
            className="h-auto w-full max-w-[150px] sm:max-w-[190px]"
            style={{ objectFit: "contain" }}
          />
        </div>

        <h1
          style={{
            fontFamily: "Suez One, serif",
            color: COLORS.ink,
            fontSize: "clamp(1.6rem, 6vw, 2.4rem)",
            lineHeight: 1.2,
          }}
        >
          מה עושים היום <span style={{ color: COLORS.accent }}>ברחובות?</span>
        </h1>

        <p
          className="mx-auto mt-1.5 max-w-md text-sm"
          style={{ color: COLORS.ink, opacity: 0.75, fontFamily: "Rubik, sans-serif" }}
        >
          כל האירועים, הסדנאות והפעילויות של העיר - במקום אחד.
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <p
            className="text-xs tracking-wide"
            style={{ color: COLORS.ink, opacity: 0.55, fontFamily: "Heebo, sans-serif" }}
          >
            אירועים • סדנאות • פנאי • תרבות • רחובות • קהילה
          </p>
        </div>
      </header>

      {/* category icon chips */}
      <div className="mx-auto mb-5 max-w-3xl px-4 sm:px-6">
        <div className="flex gap-1 pb-1">
          <button
            onClick={() => setCategory("הכל")}
            className="flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5 text-[11px] font-medium transition-colors"
            style={{
              backgroundColor: category === "הכל" ? COLORS.accent : COLORS.paper,
              color: category === "הכל" ? COLORS.paper : COLORS.ink,
              fontFamily: "Rubik, sans-serif",
            }}
          >
            <i className="ti ti-layout-grid text-lg" aria-hidden="true"></i>
            הכל
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className="flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5 text-[11px] font-medium transition-colors"
              style={{
                backgroundColor: category === c ? COLORS.accent : COLORS.paper,
                color: category === c ? COLORS.paper : COLORS.ink,
                fontFamily: "Rubik, sans-serif",
              }}
            >
              <CategoryIcon category={c} size={19} color={category === c ? COLORS.paper : COLORS.ink} />
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* search + secondary filters */}
      <div className="mx-auto mb-6 max-w-3xl px-4 sm:px-6">
        <div className="flex flex-col gap-2 rounded-2xl p-3" style={{ backgroundColor: COLORS.paper }}>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="🔎 חיפוש לפי שם אירוע או מקום..."
            className="w-full rounded-xl border-0 px-3 py-2.5 text-sm focus:outline-none focus:ring-2"
            style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink, fontFamily: "Rubik, sans-serif" }}
          />
          <button
            onClick={() => setShowMoreFilters((s) => !s)}
            className="self-start text-xs underline"
            style={{ color: COLORS.ink, opacity: 0.6, fontFamily: "Rubik, sans-serif" }}
          >
            {showMoreFilters ? "הסתרת סינון מתקדם" : "סינון לפי שכונה / תאריך ⌄"}
          </button>
          {showMoreFilters && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="rounded-xl px-3 py-2 text-sm sm:flex-1"
                style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink, fontFamily: "Rubik, sans-serif" }}
              >
                <option>הכל</option>
                <optgroup label="שכונות רחובות">
                  {CITIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </optgroup>
                <optgroup label="יישובי הסביבה">
                  {SURROUNDING_AREAS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </optgroup>
              </select>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-xl px-3 py-2 text-sm sm:flex-1"
                style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink, fontFamily: "Rubik, sans-serif" }}
              >
                {DATE_FILTERS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <div className="relative sm:flex-1">
                {!specificDate && (
                  <span
                    className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm"
                    style={{ color: COLORS.ink, opacity: 0.5, fontFamily: "Rubik, sans-serif" }}
                  >
                    תאריך ספציפי
                  </span>
                )}
                <input
                  type="date"
                  value={specificDate}
                  onChange={(e) => {
                    const v = e.target.value;
                    setSpecificDate(v);
                    if (v) {
                      setTimeout(() => {
                        const el = document.getElementById("filter-results");
                        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                      }, 150);
                    }
                  }}
                  className="w-full rounded-xl px-3 py-2 text-sm"
                  style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink, fontFamily: "Rubik, sans-serif" }}
                />
                {specificDate && (
                  <button
                    type="button"
                    onClick={() => setSpecificDate("")}
                    aria-label="נקה תאריך"
                    className="absolute inset-y-0 my-auto flex h-7 w-7 items-center justify-center rounded-full text-xs"
                    style={{ left: "44px", backgroundColor: COLORS.paper, color: COLORS.ink }}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* publish CTA - moved higher so it stays visible even as more events are published */}
      <div id="publish-section" className="mx-auto mb-6 max-w-3xl px-4 sm:px-6">
        <div
          className="flex flex-col items-start justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center"
          style={{ backgroundColor: COLORS.inkLight }}
        >
          <div>
            <h2 className="text-base font-semibold" style={{ color: COLORS.ink, fontFamily: "Suez One, serif" }}>
              מארגנים אירוע או פעילות שכונתית?
            </h2>
            <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.65, fontFamily: "Rubik, sans-serif" }}>
              פרסמו כאן בחינם - האירוע יופיע לאחר אישור קצר, וההרשמה נשארת תמיד אצלכם.
            </p>
          </div>
          <button
            onClick={() => {
              if (showForm) resetForm();
              setShowForm((s) => !s);
              setSubmitNotice("");
            }}
            className="whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-semibold"
            style={{ backgroundColor: COLORS.accent, color: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
          >
            {showForm ? "סגירה" : "+ פרסום אירוע"}
          </button>
        </div>
        {editingEventId && showForm && (
          <p className="mt-2 text-sm font-semibold" style={{ color: COLORS.teal, fontFamily: "Rubik, sans-serif" }}>
            ✏️ עורכים אירוע קיים
          </p>
        )}
        {submitNotice && (
          <div className="mt-2 flex flex-col items-start gap-2">
            <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.75, fontFamily: "Rubik, sans-serif" }}>
              {submitNotice}
            </p>
            {lastPublishedShareText && (
              <a
                href={`https://wa.me/?text=${encodeURIComponent(lastPublishedShareText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full px-4 py-2 text-sm font-semibold"
                style={{ backgroundColor: "#25D366", color: "#fff", fontFamily: "Rubik, sans-serif" }}
              >
                שתפו את האירוע בוואטסאפ 📤
              </a>
            )}
          </div>
        )}
      </div>

      {/* add event form - moved up here so it opens right under the CTA button above */}
      {showForm && (
        <div className="mx-auto mb-8 max-w-3xl px-4 sm:px-6">
          <p
            className="mb-2 text-xs"
            style={{ color: COLORS.ink, opacity: 0.6, fontFamily: "Rubik, sans-serif" }}
          >
            שליחת הטופס אינה מבטיחה פרסום - כל אירוע נבדק ומאושר ידנית. המפרסם/ת אחראי/ת באופן מלא לנכונות הפרטים, לזכויות בתמונות ובחומרים שצורפו, ולכל עניין הקשור לאירוע.
          </p>
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2"
            style={{ backgroundColor: COLORS.inkLight, fontFamily: "Rubik, sans-serif" }}
          >
            {saveError && (
              <div
                className="rounded-lg px-3 py-2 text-sm sm:col-span-2"
                style={{ backgroundColor: COLORS.coral, color: COLORS.paper }}
              >
                {saveError}
              </div>
            )}
            <input
              required
              placeholder="שם האירוע"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="rounded-xl px-3 py-2 text-sm sm:col-span-2"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="rounded-xl px-3 py-2 text-sm"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="rounded-xl px-3 py-2 text-sm"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            >
              <optgroup label="השכונה בה יתקיים האירוע">
                {CITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </optgroup>
              <optgroup label="יישובי הסביבה">
                {SURROUNDING_AREAS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </optgroup>
              <optgroup label="אחר">
                <option>אחר</option>
              </optgroup>
            </select>
            {form.city === "אחר" && (
              <input
                required
                placeholder="ציינו את המיקום"
                value={form.customCity || ""}
                onChange={(e) => setForm({ ...form, customCity: e.target.value })}
                className="rounded-xl px-3 py-2 text-sm sm:col-span-2"
                style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
              />
            )}
            <div className="relative">
              {!form.date && (
                <span
                  className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm"
                  style={{ color: COLORS.ink, opacity: 0.5 }}
                >
                  תאריך האירוע *
                </span>
              )}
              <input
                required
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-xl px-3 py-2 text-sm"
                style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
              />
            </div>
            <div className="relative">
              {!form.time && (
                <span
                  className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm"
                  style={{ color: COLORS.ink, opacity: 0.5 }}
                >
                  שעת האירוע (אופציונלי)
                </span>
              )}
              <input
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="w-full rounded-xl px-3 py-2 text-sm"
                style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
              />
            </div>
            <div className="relative">
              {!form.endTime && (
                <span
                  className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm"
                  style={{ color: COLORS.ink, opacity: 0.5 }}
                >
                  שעת סיום (אופציונלי)
                </span>
              )}
              <input
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full rounded-xl px-3 py-2 text-sm"
                style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
              />
            </div>
            <p className="-mt-1 text-xs sm:col-span-2" style={{ color: COLORS.ink, opacity: 0.55 }}>
              לאירוע מתמשך (כמו שוק או מכירה) יש לציין שעת סיום - כל עוד היא לא הגיעה, האירוע ימשיך להופיע באתר.
            </p>
            <input
              placeholder="מקום (אולם/כתובת)"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              className="rounded-xl px-3 py-2 text-sm"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            />
            <input
              placeholder="מחיר / הערה"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="rounded-xl px-3 py-2 text-sm"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            />
            <select
              value={form.targetAudience}
              onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
              className="rounded-xl px-3 py-2 text-sm"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            >
              {TARGET_AUDIENCES.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            <textarea
              placeholder="תיאור האירוע (אופציונלי)"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              className="rounded-xl px-3 py-2 text-sm sm:col-span-2"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            />
            <input
              placeholder="שם הספק / אתר המכירה"
              value={form.vendorName}
              onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
              className="rounded-xl px-3 py-2 text-sm"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            />
            <div>
              <input
                type="tel"
                placeholder="טלפון ליצירת קשר (לצוות רחובותי בלבד, לא יפורסם)"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="w-full rounded-xl px-3 py-2 text-sm"
                style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
              />
            </div>
            {!editingEventId && (
              <div>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required={!isAdmin}
                  placeholder={isAdmin ? "מייל המארגן/ת (רשות)" : "מייל * (לעדכון כשהאירוע מתפרסם, לא יפורסם)"}
                  value={form.organizerEmail}
                  onChange={(e) => setForm({ ...form, organizerEmail: e.target.value })}
                  className="w-full rounded-xl px-3 py-2 text-sm"
                  style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                />
              </div>
            )}
            {!editingEventId && (
              <div className="sm:col-span-2">
                <label className="flex items-center gap-2 text-sm" style={{ color: COLORS.ink }}>
                  <input
                    type="checkbox"
                    checked={form.recurring}
                    onChange={(e) => setForm({ ...form, recurring: e.target.checked })}
                  />
                  🔁 אירוע שחוזר כל שבוע (באותו יום ובאותה שעה)
                </label>
                {form.recurring && (
                  <div className="mt-2">
                    <div className="relative">
                      {!form.recurUntil && (
                        <span
                          className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm"
                          style={{ color: COLORS.ink, opacity: 0.5 }}
                        >
                          חוזר עד תאריך *
                        </span>
                      )}
                      <input
                        type="date"
                        value={form.recurUntil}
                        min={form.date || undefined}
                        onChange={(e) => setForm({ ...form, recurUntil: e.target.value })}
                        className="w-full rounded-xl px-3 py-2 text-sm"
                        style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                      />
                    </div>
                    {form.date && form.recurUntil && (
                      <p className="mt-1 text-xs" style={{ color: COLORS.ink, opacity: 0.6 }}>
                        ייווצרו {recurDates(form.date, form.recurUntil).length} מועדים, כרטיס נפרד לכל מועד (עד 26 מועדים).
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
            <input
              placeholder="קישור לרכישה/הרשמה (אופציונלי - השאירו ריק אם האירוע חינמי ללא הרשמה)"
              value={form.vendorUrl}
              onChange={(e) => setForm({ ...form, vendorUrl: e.target.value })}
              className="rounded-xl px-3 py-2 text-sm sm:col-span-2"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            />
            <input
              placeholder="קישור לתמונה/פלייר של האירוע (אופציונלי)"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              className="rounded-xl px-3 py-2 text-sm sm:col-span-2"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            />
            <p className="-mt-1 text-xs sm:col-span-2" style={{ color: COLORS.ink, opacity: 0.55 }}>
              רק קישור ישיר לתמונה (מסתיים ב-jpg/png וכו') - קישור לעמוד באינסטגרם/פייסבוק לא יעבוד. הכי פשוט: העלו ישירות מהטלפון בכפתור שמתחת.
            </p>
            <label
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm sm:col-span-2"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink, border: `1px dashed ${COLORS.ink}44` }}
            >
              {uploadingImage ? "מעלה תמונה..." : "📷 או העלו תמונה מהטלפון"}
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
            {lastPickedFile && form.imageUrl && (
              <button
                type="button"
                onClick={() => setEditorFile(lastPickedFile)}
                className="rounded-xl px-3 py-2 text-sm sm:col-span-2"
                style={{ backgroundColor: COLORS.paper, color: COLORS.ink, border: `1px solid ${COLORS.ink}33` }}
              >
                ✂️ עריכת התמונה (הזזה, זום, חיתוך וסיבוב)
              </button>
            )}
            {editorFile && <ImageEditor file={editorFile} onCancel={() => setEditorFile(null)} onDone={uploadEditedImage} />}
            {form.imageUrl && (
              <div className="sm:col-span-2">
                <img loading="lazy" decoding="async"
                  src={form.imageUrl}
                  alt="תצוגה מקדימה"
                  className="h-32 w-full rounded-xl object-cover"
                  onError={(e) => {
                    e.target.style.display = "none";
                    e.target.nextSibling.style.display = "block";
                  }}
                  onLoad={(e) => {
                    e.target.style.display = "block";
                    e.target.nextSibling.style.display = "none";
                  }}
                />
                <p className="text-xs" style={{ color: COLORS.coral, display: "none" }}>
                  לא הצלחנו לטעון תמונה מהקישור הזה - ודאו שהוא קישור ישיר לתמונה.
                </p>
              </div>
            )}
            <label
              className="flex items-center gap-2 text-sm sm:col-span-2"
              style={{ color: COLORS.ink, opacity: 0.85 }}
            >
              <input
                type="checkbox"
                checked={form.agreedToTerms}
                onChange={(e) => setForm({ ...form, agreedToTerms: e.target.checked })}
              />
              קראתי ואני מאשר/ת את{" "}
              <button
                type="button"
                onClick={() => setShowTerms(true)}
                className="underline"
                style={{ color: COLORS.accent }}
              >
                תקנון האתר ומדיניות הפרטיות
              </button>
              , ומצהיר/ה כי הפרטים נכונים ושיש לי זכות לפרסם את התוכן שצירפתי. ידוע לי שהפרסום כפוף לאישור ידני.
            </label>
            <button
              type="submit"
              className="rounded-full px-4 py-2 text-sm font-semibold sm:col-span-2"
              style={{ backgroundColor: COLORS.accent, color: COLORS.paper }}
            >
              {editingEventId ? "עדכון האירוע" : "פרסום האירוע"}
            </button>
          </form>
        </div>
      )}

      {/* admin-only: events awaiting approval - stays near the publish CTA above */}
      {isAdmin && pendingEvents.length > 0 && (
        <div className="mx-auto mb-6 max-w-3xl px-4 sm:px-6">
          <button
            onClick={() => setShowPending((s) => !s)}
            className="text-sm font-medium underline"
            style={{ color: COLORS.accent, fontFamily: "Rubik, sans-serif" }}
          >
            {showPending ? "סגירת רשימת ההמתנה" : `ממתינים לאישור (${pendingEvents.length})`}
          </button>
          {showPending && (
            <div className="mt-3 flex flex-col gap-3">
              {pendingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col gap-2 rounded-xl p-3"
                  style={{ backgroundColor: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
                >
                  <p className="text-sm font-semibold" style={{ color: COLORS.ink }}>
                    <CategoryIcon category={ev.category} size={14} color={COLORS.ink} /> {ev.title}
                  </p>
                  <p className="text-xs" style={{ color: COLORS.ink, opacity: 0.65 }}>
                    {ev.city} · {ev.venue} · {ev.date}
                  </p>
                  {(ev.vendor_name || ev.vendor_url) && (
                    <p className="text-xs" style={{ color: COLORS.ink, opacity: 0.65 }}>
                      {ev.vendor_name ? `${ev.vendor_name} · ` : ""}
                      {ev.vendor_url && (
                        <a href={ev.vendor_url} target="_blank" rel="noopener noreferrer" className="underline">
                          קישור
                        </a>
                      )}
                    </p>
                  )}
                  {ev.contact_phone && (
                    <p className="text-xs font-semibold" style={{ color: COLORS.accent }}>
                      📞 {ev.contact_phone}
                    </p>
                  )}
                  {ev.contact_key && organizerEmails[ev.contact_key] && (
                    <p className="text-xs font-semibold" style={{ color: COLORS.accent }}>
                      ✉️ {organizerEmails[ev.contact_key]} · יקבל/תקבל מייל עם האישור
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button
                      onClick={() => approveEvent(ev.id)}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold"
                      style={{ backgroundColor: COLORS.teal, color: COLORS.paper }}
                    >
                      אישור ופרסום
                    </button>
                    <button
                      onClick={() => handleEditStart(ev)}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold"
                      style={{ backgroundColor: COLORS.yellow, color: COLORS.ink }}
                    >
                      עריכה
                    </button>
                    <button
                      onClick={() => deleteEvent(ev.id)}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold"
                      style={{ backgroundColor: COLORS.ink, color: COLORS.paper }}
                    >
                      דחייה ומחיקה
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!loading && (query || category !== "הכל" || city !== "הכל" || dateFilter !== "הכל" || specificDate) ? (
        <main id="filter-results" className="mx-auto max-w-3xl scroll-mt-20 px-4 pb-10 sm:px-6">
          {saveError && (
            <div
              className="mb-3 rounded-lg px-3 py-2 text-sm"
              style={{ backgroundColor: COLORS.coral, color: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
            >
              {saveError}
            </div>
          )}
          <p className="mb-3 text-sm" style={{ color: COLORS.ink, opacity: 0.6, fontFamily: "Heebo, sans-serif" }}>
            {filtered.length} אירועים נמצאו
          </p>
          <DateGroupedEvents
            events={filtered}
            isAdmin={isAdmin}
            onDelete={deleteEvent}
            onEdit={handleEditStart}
            onToggleFeatured={toggleFeatured}
            emptyText="לא נמצאו אירועים תואמים. נסו לשנות את החיפוש או הסינון."
          />
        </main>
      ) : (
        <>
          <EventStrip
            id="new-events"
            label="אירועים חדשים"
            icon="✨"
            bg={COLORS.accent}
            color={COLORS.paper}
            events={dedupeSeries(newEvents)}
            isAdmin={isAdmin}
            onDelete={deleteEvent}
            onEdit={handleEditStart}
            onToggleFeatured={toggleFeatured}
          />
          <EventStrip
            id="today-events"
            label="אירועים היום"
            icon="📅"
            bg={COLORS.teal}
            color={COLORS.paper}
            events={filtered.filter((ev) => ev.date === todayStr())}
            isAdmin={isAdmin}
            onDelete={deleteEvent}
            onEdit={handleEditStart}
            onToggleFeatured={toggleFeatured}
          />

          <section id="business-section" className="mx-auto mb-6 max-w-3xl px-4 sm:px-6">
            <div className="mb-2 flex items-center gap-2">
              <span
                className="rounded-full px-2.5 py-1 text-xs font-bold"
                style={{ backgroundColor: "#8FA888", color: "#173404" }}
              >
                🏪 עסקים ומקומות מומלצים
              </span>
            </div>
            <BusinessMarquee businesses={businesses} />
            {isAdmin && showBusinessForm && (
              <form
                onSubmit={handleAddBusiness}
                className="mt-3 grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2"
                style={{ backgroundColor: COLORS.inkLight, fontFamily: "Rubik, sans-serif" }}
              >
                  {businessError && (
                    <div
                      className="rounded-lg px-3 py-2 text-sm sm:col-span-2"
                      style={{ backgroundColor: COLORS.coral, color: COLORS.paper }}
                    >
                      {businessError}
                    </div>
                  )}
                  <input
                    placeholder="שם העסק"
                    value={businessForm.name}
                    onChange={(e) => setBusinessForm({ ...businessForm, name: e.target.value })}
                    className="rounded-xl px-3 py-2 text-sm sm:col-span-2"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                  />
                  <select
                    value={businessForm.category}
                    onChange={(e) => setBusinessForm({ ...businessForm, category: e.target.value })}
                    className="rounded-xl px-3 py-2 text-sm"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                  >
                    {BUSINESS_CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    value={businessForm.city}
                    onChange={(e) => setBusinessForm({ ...businessForm, city: e.target.value })}
                    className="rounded-xl px-3 py-2 text-sm"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                  >
                    {CITIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    placeholder="טלפון/וואטסאפ"
                    value={businessForm.phone}
                    onChange={(e) => setBusinessForm({ ...businessForm, phone: e.target.value })}
                    className="rounded-xl px-3 py-2 text-sm"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                  />
                  <input
                    placeholder="קישור נוסף (אופציונלי)"
                    value={businessForm.websiteUrl}
                    onChange={(e) => setBusinessForm({ ...businessForm, websiteUrl: e.target.value })}
                    className="rounded-xl px-3 py-2 text-sm"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                  />
                  <input
                    placeholder="תיאור קצר (אופציונלי)"
                    value={businessForm.description}
                    onChange={(e) => setBusinessForm({ ...businessForm, description: e.target.value })}
                    className="rounded-xl px-3 py-2 text-sm sm:col-span-2"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                  />
                  <label
                    className="flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm sm:col-span-2"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink, border: `1px dashed ${COLORS.ink}44` }}
                  >
                    {uploadingBusinessImage ? "מעלה תמונה..." : "📷 העלו לוגו/תמונה (חובה)"}
                    <input type="file" accept="image/*" onChange={handleBusinessImageUpload} className="hidden" />
                  </label>
                  {businessForm.imageUrl && (
                    <img loading="lazy" decoding="async"
                      src={businessForm.imageUrl}
                      alt="תצוגה מקדימה"
                      className="h-16 w-16 rounded-full object-cover sm:col-span-2"
                    />
                  )}
                  <div className="flex gap-2 sm:col-span-2">
                    <button
                      type="submit"
                      className="rounded-full px-4 py-2 text-sm font-semibold"
                      style={{ backgroundColor: COLORS.accent, color: COLORS.paper }}
                    >
                      הוספת עסק
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBusinessForm(false)}
                      className="rounded-full px-4 py-2 text-sm font-semibold"
                      style={{ backgroundColor: COLORS.ink, color: COLORS.paper }}
                    >
                      סגירה
                    </button>
                  </div>
                </form>
              )}
              {isAdmin && businesses.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {businesses.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => deleteBusiness(b.id)}
                      className="rounded-full px-3 py-1 text-xs"
                      style={{ backgroundColor: COLORS.ink, color: COLORS.paper }}
                    >
                      מחיקת {b.name}
                    </button>
                  ))}
                </div>
              )}
            </section>

          {(approvedPlaces.length > 0 || isAdmin) && (
            <section id="places-section" className="mx-auto mb-6 max-w-3xl px-4 sm:px-6">
              <div className="mb-2 flex items-center gap-2">
                <span className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ backgroundColor: COLORS.teal, color: COLORS.paper }}>
                  🌳 פינות חמד בכניסה חופשית
                </span>
                {isAdmin && pendingPlaces.length + pendingPhotos.length > 0 && (
                  <button onClick={() => openPlaces()} className="text-xs font-semibold underline" style={{ color: COLORS.accent }}>
                    {pendingPlaces.length + pendingPhotos.length} ממתינים לאישור
                  </button>
                )}
                <button
                  onClick={() => openPlaces()}
                  className="mr-auto text-xs underline"
                  style={{ color: COLORS.ink, opacity: 0.7, fontFamily: "Rubik, sans-serif" }}
                >
                  לכל המקומות ←
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {approvedPlaces.map((p) => (
                  <PlaceMiniCard key={p.id} p={p} onOpen={() => openPlaces(p.id)} />
                ))}
                <button
                  onClick={() => {
                    openPlaces();
                    setShowPlaceForm(true);
                  }}
                  className="flex w-40 flex-shrink-0 flex-col items-center justify-center gap-1 rounded-2xl p-3 text-center text-sm"
                  style={{ border: `1px dashed ${COLORS.ink}55`, color: COLORS.ink, fontFamily: "Rubik, sans-serif" }}
                >
                  <i className="ti ti-map-pin-plus" style={{ fontSize: 26 }} aria-hidden="true"></i>
                  מכירים מקום שווה? הציעו אותו
                </button>
              </div>
            </section>
          )}

          {saveError && (
            <div className="mx-auto mb-3 max-w-3xl px-4 sm:px-6">
              <div
                className="rounded-lg px-3 py-2 text-sm"
                style={{ backgroundColor: COLORS.coral, color: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
              >
                {saveError}
              </div>
            </div>
          )}
          {loading ? (
            <Spinner />
          ) : filtered.length === 0 ? (
            <p className="mx-auto max-w-3xl px-4 text-sm sm:px-6" style={{ color: COLORS.ink, opacity: 0.5, fontFamily: "Rubik, sans-serif" }}>
              אין עדיין אירועים באתר.
            </p>
          ) : (
            <>
              {HOME_CATEGORY_ROWS.map((row) => (
                <EventStrip
                  key={row.label}
                  id={`cat-${row.label}`}
                  label={row.label}
                  icon={<CategoryIcon category={row.cats[0]} size={14} color={COLORS.paper} />}
                  bg={COLORS.teal}
                  color={COLORS.paper}
                  events={dedupeSeries(filtered.filter((ev) => row.cats.includes(ev.category)))}
                  isAdmin={isAdmin}
                  onDelete={deleteEvent}
                  onEdit={handleEditStart}
                  onToggleFeatured={toggleFeatured}
                />
              ))}
              <EventStrip
                id="cat-other"
                label="נוספים"
                icon="•"
                bg={COLORS.teal}
                color={COLORS.paper}
                events={dedupeSeries(filtered.filter((ev) => !HOME_CATEGORY_ROWS.some((r) => r.cats.includes(ev.category))))}
                isAdmin={isAdmin}
                onDelete={deleteEvent}
                onEdit={handleEditStart}
                onToggleFeatured={toggleFeatured}
              />
            </>
          )}
        </>
      )}

      {/* neighborhood breakdown */}
      <div className="mx-auto mb-6 max-w-3xl px-4 sm:px-6">
        <p className="mb-2 text-sm font-medium" style={{ color: COLORS.ink, opacity: 0.6, fontFamily: "Rubik, sans-serif" }}>
          עיון לפי שכונה
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCity("הכל")}
            className="rounded-full px-3 py-1.5 text-sm font-medium transition-colors"
            style={{
              fontFamily: "Rubik, sans-serif",
              backgroundColor: city === "הכל" ? COLORS.yellow : COLORS.inkLight,
              color: COLORS.ink,
            }}
          >
            כל השכונות · {approvedEvents.length}
          </button>
          {cityBreakdown.map(({ city: c, count }) => (
            <button
              key={c}
              onClick={() => setCity(c)}
              className="rounded-full px-3 py-1.5 text-sm font-medium transition-colors"
              style={{
                fontFamily: "Rubik, sans-serif",
                backgroundColor: city === c ? COLORS.yellow : COLORS.inkLight,
                color: COLORS.ink,
              }}
            >
              {c} · {count}
            </button>
          ))}
        </div>
      </div>

      {/* contact - panels only; the toggle button now lives in the footer row below */}
      <div className="mx-auto mb-6 max-w-3xl px-4 sm:px-6">
        {!isAdmin && showContact && (
          <div
            className="mt-3 rounded-2xl p-4"
            style={{ backgroundColor: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
          >
            {contactSent ? (
              <p className="text-sm" style={{ color: COLORS.ink }}>
                ההודעה נשלחה, תודה! נחזור אליכם בהקדם.
              </p>
            ) : (
              <form onSubmit={handleContactSubmit} className="flex flex-col gap-2">
                <input
                  placeholder="שם (אופציונלי)"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="rounded-xl px-3 py-2 text-sm"
                  style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink }}
                />
                <input
                  type="tel"
                  placeholder="טלפון לחזרה"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="rounded-xl px-3 py-2 text-sm"
                  style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink }}
                />
                <input
                  type="email"
                  placeholder="או אימייל לחזרה"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="rounded-xl px-3 py-2 text-sm"
                  style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink }}
                />
                <p className="text-xs" style={{ color: COLORS.ink, opacity: 0.6 }}>
                  נא למלא טלפון או אימייל, כדי שנוכל לחזור אליכם.
                </p>
                <textarea
                  required
                  placeholder="ההודעה שלכם"
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  rows={4}
                  className="rounded-xl px-3 py-2 text-sm"
                  style={{ backgroundColor: COLORS.inkLight, color: COLORS.ink }}
                />
                {contactError && (
                  <p className="text-xs" style={{ color: COLORS.coral }}>
                    {contactError}
                  </p>
                )}
                <button
                  type="submit"
                  className="rounded-full px-4 py-2 text-sm font-semibold"
                  style={{ backgroundColor: COLORS.accent, color: COLORS.paper }}
                >
                  שליחה
                </button>
              </form>
            )}
          </div>
        )}

        {isAdmin && showInbox && (
          <div
            className="mt-3 flex flex-col gap-3 rounded-xl p-4"
            style={{ backgroundColor: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
          >
            {contactMessages.length === 0 ? (
              <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.6 }}>
                אין עדיין פניות.
              </p>
            ) : (
              contactMessages.map((m) => (
                <div key={m.id} className="border-b pb-2" style={{ borderColor: `${COLORS.ink}22` }}>
                  <p className="text-sm font-semibold" style={{ color: COLORS.ink }}>
                    {m.name || "אנונימי"} {m.phone ? `· ${m.phone}` : ""} {m.email ? `· ${m.email}` : ""}
                  </p>
                  <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.8 }}>
                    {m.message}
                  </p>
                  <p className="text-xs" style={{ color: COLORS.ink, opacity: 0.5 }}>
                    {new Date(m.created_at).toLocaleString("he-IL")}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* terms + admin toggle */}
      <footer id="footer-section" className="mx-auto max-w-3xl px-4 pb-10 sm:px-6">
        <div className="flex flex-wrap items-center gap-4">
          <button
            onClick={() => setShowAbout((s) => !s)}
            className="text-sm underline"
            style={{ color: COLORS.ink, opacity: 0.6, fontFamily: "Rubik, sans-serif" }}
          >
            על רחובותי
          </button>
          <button
            onClick={() => setShowTerms((s) => !s)}
            className="text-sm underline"
            style={{ color: COLORS.ink, opacity: 0.6, fontFamily: "Rubik, sans-serif" }}
          >
            תקנון האתר
          </button>
          <button
            onClick={() => (isAdmin ? setShowInbox((s) => !s) : setShowContact((s) => !s))}
            className="text-sm underline"
            style={{ color: COLORS.ink, opacity: 0.6, fontFamily: "Rubik, sans-serif" }}
          >
            {isAdmin
              ? showInbox
                ? "סגירת תיבת הפניות"
                : `תיבת פניות (${contactMessages.length})`
              : showContact
              ? "סגירת טופס יצירת קשר"
              : "יצירת קשר עם צוות רחובותי"}
          </button>
          {isAdmin && trashEvents.length > 0 && (
            <button
              onClick={() => setShowTrash((s) => !s)}
              className="text-sm underline"
              style={{ color: COLORS.ink, opacity: 0.6, fontFamily: "Rubik, sans-serif" }}
            >
              {showTrash ? "סגירת הסל" : `סל מחיקה (${trashEvents.length})`}
            </button>
          )}
          {isAdmin && pastApprovedEvents.length > 0 && (
            <button
              onClick={() => setShowPastEvents((s) => !s)}
              className="text-sm underline"
              style={{ color: COLORS.ink, opacity: 0.6, fontFamily: "Rubik, sans-serif" }}
            >
              {showPastEvents ? "סגירת אירועים שעברו" : `אירועים שעברו (${pastApprovedEvents.length})`}
            </button>
          )}
          {isAdmin ? (
            <button
              onClick={handleLogout}
              className="text-sm underline"
              style={{ color: "#B5651D", fontFamily: "Rubik, sans-serif" }}
            >
              מצב ניהול פעיל - התנתקות
            </button>
          ) : (
            <button
              onClick={() => setShowLogin((s) => !s)}
              className="text-sm underline"
              style={{ color: COLORS.ink, opacity: 0.6, fontFamily: "Rubik, sans-serif" }}
            >
              כניסת מנהל/ת
            </button>
          )}
        </div>
        {showTrash && isAdmin && (
          <div className="mt-3 flex flex-col gap-3">
            {trashEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col gap-2 rounded-xl p-3"
                style={{ backgroundColor: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
              >
                <p className="text-sm font-semibold" style={{ color: COLORS.ink }}>
                  <CategoryIcon category={ev.category} size={14} color={COLORS.ink} /> {ev.title}
                </p>
                <p className="text-xs" style={{ color: COLORS.ink, opacity: 0.65 }}>
                  {ev.city} · {ev.venue} · {ev.date}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => restoreEvent(ev.id)}
                    className="rounded-full px-3 py-1.5 text-xs font-semibold"
                    style={{ backgroundColor: COLORS.teal, color: COLORS.paper }}
                  >
                    שחזור
                  </button>
                  <button
                    onClick={() => permanentlyDeleteEvent(ev.id)}
                    className="rounded-full px-3 py-1.5 text-xs font-semibold"
                    style={{ backgroundColor: COLORS.ink, color: COLORS.paper }}
                  >
                    מחיקה לצמיתות
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {showPastEvents && isAdmin && (
          <div className="mt-3 flex flex-col gap-3">
            {pastApprovedEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col gap-2 rounded-xl p-3"
                style={{ backgroundColor: COLORS.paper, fontFamily: "Rubik, sans-serif" }}
              >
                <p className="text-sm font-semibold" style={{ color: COLORS.ink }}>
                  <CategoryIcon category={ev.category} size={14} color={COLORS.ink} /> {ev.title}
                </p>
                <p className="text-xs" style={{ color: COLORS.ink, opacity: 0.65 }}>
                  {ev.city} · {ev.venue} · {ev.date}
                  {ev.time ? ` · ${ev.time}` : ""}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleEditStart(ev)}
                    className="rounded-full px-3 py-1.5 text-xs font-semibold"
                    style={{ backgroundColor: COLORS.yellow, color: COLORS.ink }}
                  >
                    עריכה
                  </button>
                  <button
                    onClick={() => deleteEvent(ev.id)}
                    className="rounded-full px-3 py-1.5 text-xs font-semibold"
                    style={{ backgroundColor: COLORS.ink, color: COLORS.paper }}
                  >
                    מחיקה
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {showLogin && !isAdmin && (
          <form
            onSubmit={handleLogin}
            className="mt-3 flex flex-col gap-2 rounded-xl p-4"
            style={{ backgroundColor: COLORS.inkLight, fontFamily: "Rubik, sans-serif" }}
          >
            <input
              type="email"
              required
              placeholder="אימייל"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              className="rounded-lg px-3 py-2 text-sm"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            />
            <input
              type="password"
              required
              placeholder="סיסמה"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              className="rounded-lg px-3 py-2 text-sm"
              style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
            />
            {loginError && (
              <p className="text-xs" style={{ color: COLORS.coral }}>
                {loginError}
              </p>
            )}
            <button
              type="submit"
              className="rounded-full px-4 py-2 text-sm font-semibold"
              style={{ backgroundColor: COLORS.accent, color: COLORS.paper }}
            >
              התחברות
            </button>
          </form>
        )}
        {showPlaces && (
          <div className="fixed inset-0 z-50 overflow-y-auto" style={{ backgroundColor: COLORS.pageBg, fontFamily: "Rubik, sans-serif" }}>
            <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
              <button
                onClick={() => {
                  setShowPlaces(false);
                  setShowPlaceForm(false);
                  setPlaceNotice("");
                }}
                className="mb-4 text-sm underline"
                style={{ color: COLORS.ink, opacity: 0.7 }}
              >
                ← חזרה לאתר
              </button>
              <h2 className="text-xl font-semibold" style={{ color: COLORS.ink, fontFamily: "Suez One, serif" }}>
                🌳 פינות חמד ברחובות
              </h2>
              <p className="mb-4 mt-1 text-sm" style={{ color: COLORS.ink, opacity: 0.7 }}>
                פארקים, גנים ומקומות מיוחדים בעיר - כל המקומות כאן בכניסה חופשית.
              </p>

              <button
                onClick={() => {
                  setShowPlaceForm((s) => !s);
                  setPlaceNotice("");
                  setPlaceError("");
                }}
                className="mb-3 rounded-full px-5 py-2.5 text-sm font-semibold"
                style={{ backgroundColor: COLORS.accent, color: COLORS.paper }}
              >
                {showPlaceForm ? "סגירה" : isAdmin ? "+ הוספת מקום" : "+ הציעו מקום"}
              </button>
              {placeNotice && (
                <p className="mb-3 text-sm" style={{ color: COLORS.ink, opacity: 0.8 }}>
                  {placeNotice}
                </p>
              )}

              {showPlaceForm && (
                <form onSubmit={handlePlaceSubmit} className="mb-5 flex flex-col gap-3 rounded-2xl p-4" style={{ backgroundColor: COLORS.inkLight }}>
                  {placeError && (
                    <div className="rounded-lg px-3 py-2 text-sm" style={{ backgroundColor: COLORS.coral, color: COLORS.paper }}>
                      {placeError}
                    </div>
                  )}
                  <input
                    placeholder="שם המקום *"
                    value={placeForm.name}
                    onChange={(e) => setPlaceForm({ ...placeForm, name: e.target.value })}
                    className="rounded-xl px-3 py-2 text-sm"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                  />
                  <input
                    placeholder="כתובת או רחוב *"
                    value={placeForm.address}
                    onChange={(e) => setPlaceForm({ ...placeForm, address: e.target.value })}
                    className="rounded-xl px-3 py-2 text-sm"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                  />
                  <textarea
                    placeholder="מה יש שם? (מדשאות, צל, מתקנים, משהו מיוחד...)"
                    value={placeForm.description}
                    onChange={(e) => setPlaceForm({ ...placeForm, description: e.target.value })}
                    rows={3}
                    className="rounded-xl px-3 py-2 text-sm"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                  />
                  <input
                    placeholder="שעות פתיחה (אופציונלי)"
                    value={placeForm.hours}
                    onChange={(e) => setPlaceForm({ ...placeForm, hours: e.target.value })}
                    className="rounded-xl px-3 py-2 text-sm"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                  />
                  <select
                    value={placeForm.targetAudience}
                    onChange={(e) => setPlaceForm({ ...placeForm, targetAudience: e.target.value })}
                    className="rounded-xl px-3 py-2 text-sm"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                  >
                    {PLACE_AUDIENCES.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                  <label
                    className="flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm"
                    style={{ backgroundColor: COLORS.paper, color: COLORS.ink, border: `1px dashed ${COLORS.ink}44` }}
                  >
                    {uploadingPlaceImage ? "מעלה תמונה..." : placeForm.imageUrl ? "✓ תמונה הועלתה (להחלפה)" : "📷 תמונה של המקום (אופציונלי)"}
                    <input type="file" accept="image/*" onChange={handlePlaceImageUpload} className="hidden" />
                  </label>
                  {placeForm.imageUrl && <img loading="lazy" decoding="async" src={placeForm.imageUrl} alt="תצוגה מקדימה" className="h-28 w-full rounded-xl object-cover" />}
                  {!isAdmin && (
                    <>
                      <input
                        placeholder="השם שלך (אופציונלי)"
                        value={placeForm.submitterName}
                        onChange={(e) => setPlaceForm({ ...placeForm, submitterName: e.target.value })}
                        className="rounded-xl px-3 py-2 text-sm"
                        style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                      />
                      <input
                        type="tel"
                        placeholder="טלפון (לצוות רחובותי בלבד, לא יפורסם)"
                        value={placeForm.submitterPhone}
                        onChange={(e) => setPlaceForm({ ...placeForm, submitterPhone: e.target.value })}
                        className="rounded-xl px-3 py-2 text-sm"
                        style={{ backgroundColor: COLORS.paper, color: COLORS.ink }}
                      />
                    </>
                  )}
                  <label className="flex items-center gap-2 text-sm font-semibold" style={{ color: COLORS.ink }}>
                    <input
                      type="checkbox"
                      checked={placeForm.freeEntry}
                      onChange={(e) => setPlaceForm({ ...placeForm, freeEntry: e.target.checked })}
                    />
                    הכניסה למקום חינמית *
                  </label>
                  {!isAdmin && (
                    <label className="flex items-center gap-2 text-sm" style={{ color: COLORS.ink, opacity: 0.85 }}>
                      <input
                        type="checkbox"
                        checked={placeForm.agreedToTerms}
                        onChange={(e) => setPlaceForm({ ...placeForm, agreedToTerms: e.target.checked })}
                      />
                      <span>
                        קראתי ואני מאשר/ת את{" "}
                        <button
                          type="button"
                          onClick={() => {
                            setShowPlaces(false);
                            setShowTerms(true);
                            setTimeout(() => document.getElementById("footer-section")?.scrollIntoView({ behavior: "smooth" }), 50);
                          }}
                          className="underline"
                          style={{ color: COLORS.accent }}
                        >
                          תקנון האתר
                        </button>
                        . ידוע לי שההצעה תפורסם רק לאחר אישור.
                      </span>
                    </label>
                  )}
                  <button type="submit" className="rounded-full px-4 py-2 text-sm font-semibold" style={{ backgroundColor: COLORS.accent, color: COLORS.paper }}>
                    {isAdmin ? "הוספה ופרסום" : "שליחת ההצעה"}
                  </button>
                </form>
              )}

              {isAdmin && pendingPhotos.length > 0 && (
                <div className="mb-5">
                  <p className="mb-2 text-sm font-semibold" style={{ color: COLORS.accent }}>
                    📷 תמונות ממתינות לאישור ({pendingPhotos.length})
                  </p>
                  <div className="flex flex-col gap-3">
                    {pendingPhotos.map((ph) => {
                      const place = places.find((p) => p.id === ph.place_id);
                      return (
                        <div key={ph.id} className="overflow-hidden rounded-2xl" style={{ backgroundColor: COLORS.paper }}>
                          <img src={ph.image_url} alt="" className="h-44 w-full object-cover" />
                          <div className="flex flex-col gap-2 p-3">
                            <p className="text-sm font-semibold" style={{ color: COLORS.ink }}>
                              {place ? place.name : "מקום שנמחק"}
                            </p>
                            <p className="text-xs" style={{ color: COLORS.ink, opacity: 0.65 }}>
                              צולם ע"י {ph.submitter_name || "אנונימי"} · {new Date(ph.created_at).toLocaleDateString("he-IL")}
                            </p>
                            <div className="flex gap-2">
                              <button
                                onClick={() => approvePhoto(ph)}
                                className="rounded-full px-3 py-1.5 text-xs font-semibold"
                                style={{ backgroundColor: COLORS.teal, color: COLORS.paper }}
                              >
                                אישור - להחליף את התמונה של המקום
                              </button>
                              <button
                                onClick={() => rejectPhoto(ph.id)}
                                className="rounded-full px-3 py-1.5 text-xs font-semibold"
                                style={{ backgroundColor: COLORS.ink, color: COLORS.paper }}
                              >
                                דחייה
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {isAdmin && pendingPlaces.length > 0 && (
                <div className="mb-5">
                  <p className="mb-2 text-sm font-semibold" style={{ color: COLORS.accent }}>
                    ממתינים לאישור ({pendingPlaces.length})
                  </p>
                  <div className="flex flex-col gap-3">
                    {pendingPlaces.map((p) => (
                      <PlaceFullCard
                        key={p.id}
                        p={p}
                        pending
                        isAdmin
                        onApprove={approvePlace}
                        onDelete={deletePlace}
                        onImage={changePlaceImage}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-3">
                {approvedPlaces.length === 0 ? (
                  <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.6 }}>
                    אין עדיין מקומות.
                  </p>
                ) : (
                  approvedPlaces.map((p) => (
                    <PlaceFullCard
                      key={p.id}
                      p={p}
                      isAdmin={isAdmin}
                      onApprove={approvePlace}
                      onDelete={deletePlace}
                      onImage={changePlaceImage}
                      onSubmitPhoto={submitPlacePhoto}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        )}
        {showAbout && (
          <div
            className="fixed inset-0 z-50 overflow-y-auto"
            style={{ backgroundColor: COLORS.pageBg, fontFamily: "Rubik, sans-serif" }}
          >
            <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
              <button
                onClick={() => setShowAbout(false)}
                className="mb-4 text-sm underline"
                style={{ color: COLORS.ink, opacity: 0.7 }}
              >
                ← חזרה לאתר
              </button>
              <h2 className="mb-4 text-xl font-semibold" style={{ color: COLORS.ink, fontFamily: "Suez One, serif" }}>
                על רחובותי
              </h2>
              <div className="flex flex-col gap-4">
                <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.85 }}>
                  רחובותי עלה לאוויר באוגוסט 2026, מתוך רצון פשוט - שיהיה מקום אחד שבו כל מי שגר או מבקר ברחובות יוכל
                  למצוא בקלות מה קורה בעיר. לפני רחובותי, המידע על אירועים ופעילויות היה מפוזר בין עשרות קבוצות
                  וואטסאפ, עמודי פייסבוק ולוחות מודעות שכונתיים - וקל היה לפספס בדיוק את מה שחיפשתם.
                </p>
                <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.85 }}>
                  היום תמצאו כאן במקום אחד סדנאות, הרצאות, כנסים, קורסים ואירועים - מסודרים לפי שכונה ולפי תאריך, כדי
                  שתוכלו למצוא בדיוק מה שמתאים לכם, קרוב לבית.
                </p>
                <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.85 }}>
                  האתר מנוהל על ידי צוות רחובותי, ומתעדכן כל הזמן - כל מי שרוצה לפרסם אירוע מוזמן/ת, בחינם. החזון
                  שלנו: שרחובותי יהפוך למקום המרכזי לכל מה שקורה בעיר - הכתובת הראשונה שאליה פונים, גם תושבים וגם
                  עסקים מקומיים שרוצים להיות חלק מהקהילה.
                </p>
                <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.85 }}>
                  יש לכם שאלה, רעיון, או משהו שכדאי שנדע? נשמח לשמוע - דרך "יצירת קשר" בתחתית העמוד.
                </p>
              </div>
            </div>
          </div>
        )}
        {showTerms && (
          <div
            className="mt-3 flex flex-col gap-3 rounded-xl p-4"
            style={{ backgroundColor: COLORS.inkLight, fontFamily: "Rubik, sans-serif" }}
          >
            {TERMS_SECTIONS.map((s) => (
              <div key={s.title}>
                <h4 className="mb-1 text-sm font-semibold" style={{ color: COLORS.ink }}>
                  {s.title}
                </h4>
                <p className="text-sm" style={{ color: COLORS.ink, opacity: 0.75 }}>
                  {s.body}
                </p>
              </div>
            ))}
          </div>
        )}
        <p
          className="mt-6 text-xs"
          style={{ color: COLORS.ink, opacity: 0.45, fontFamily: "Rubik, sans-serif" }}
        >
          © כל הזכויות שמורות לרחובותי. האירועים מתפרסמים באחריות המפרסמים בלבד.
        </p>
      </footer>
    </div>
    </ClickCountsContext.Provider>
  );
}
