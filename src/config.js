const path = require("path");
const fs = require("fs");

// .env einlesen (ohne Zusatzpaket). Bereits gesetzte Umgebungsvariablen haben Vorrang.
try {
  for (const line of fs.readFileSync(path.join(__dirname, "..", ".env"), "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}

const env = (k, d = "") => (process.env[k] ?? d).toString().trim();

const config = {
  port: Number(env("PORT", "3000")),
  // "test" = Testversion (zeigt TEST in der Navigation)
  appEnv: env("APP_ENV", "production"),
  baseUrl: env("PUBLIC_BASE_URL", "http://localhost:3000").replace(/\/+$/, ""),
  secret: env("APP_SECRET"),
  inviteCode: env("INVITE_CODE"),
  dataDir: path.resolve(path.join(__dirname, ".."), env("DATA_DIR", "./data")),
  retentionDays: Number(env("RETENTION_DAYS", "14")),
  // Rohmaterial (das große, geladene Video) bleibt nur so lange zum Nachschneiden liegen, danach wird es gelöscht. 0 = sofort nach dem Scan.
  sourceKeepHours: Math.max(0, Number(env("SOURCE_KEEP_HOURS", "24"))),
  // Fertige Clips werden nicht aufbewahrt: Die Videodatei verschwindet so viele Minuten nach dem Laden, der ganze Scan nach projectKeepHours.
  clipKeepMinutes: Math.max(0, Number(env("CLIP_KEEP_MINUTES", "30"))),
  projectKeepHours: Math.max(0.001, Number(env("PROJECT_KEEP_HOURS", "24"))),
  library: env("LIBRARY_ENABLED", "false").toLowerCase() === "true",   // Bibliothek = dauerhaftes Speichern; standardmäßig aus
  // Wie viele Scans gleichzeitig laufen (0 = je vier Kerne einer, mindestens einer, höchstens vier)
  scanParallel: Math.max(0, Number(env("SCAN_PARALLEL", "0"))),
  userMaxOpen: Math.max(1, Number(env("USER_MAX_OPEN", "3"))),          // laufende und wartende Scans je Nutzer
  userHoursMonth: Math.max(0, Number(env("USER_HOURS_MONTH", "0"))),    // gescannte Stunden je Nutzer und Monat (0 = kein Limit)
  tiktok: {
    clientKey: env("TIKTOK_CLIENT_KEY"),
    clientSecret: env("TIKTOK_CLIENT_SECRET"),
    unaudited: env("TIKTOK_UNAUDITED", "true") !== "false",
  },
  instagram: {
    appId: env("INSTAGRAM_APP_ID"),
    appSecret: env("INSTAGRAM_APP_SECRET"),
    version: env("INSTAGRAM_API_VERSION", "v21.0"),
    // Neue Meta-Apps (ab Ende 2026): "Unified Login" über Facebook Login for Business mit Konfigurations-ID
    configId: env("INSTAGRAM_CONFIG_ID"),
    unifiedVersion: env("INSTAGRAM_UNIFIED_VERSION", "v26.0"),
  },
  youtube: {
    clientId: env("YOUTUBE_CLIENT_ID"),
    clientSecret: env("YOUTUBE_CLIENT_SECRET"),
    // public | unlisted | private – ungeprüfte Google-Projekte lädt YouTube trotzdem nur privat hoch
    privacy: ["public", "unlisted", "private"].includes(env("YOUTUBE_PRIVACY")) ? env("YOUTUBE_PRIVACY") : "public",
    categoryId: env("YOUTUBE_CATEGORY_ID", "24"), // 24 = Unterhaltung
  },
  // Verbundene Accounts, Posten und Autopilot. Aus = ClipLab schneidet nur, geladen und gepostet wird von Hand.
  posting: env("POSTING_ENABLED", "false").toLowerCase() === "true",
  clippingAppUrl: env("CLIPPING_APP_URL").replace(/\/+$/, ""),
  // Auto-Clips: Transkription (Whisper auf dem eigenen Server) und Auswahl (Claude)
  whisper: {
    python: env("WHISPER_PYTHON", path.join(__dirname, "..", ".venv", "bin", "python")),
    model: env("WHISPER_MODEL", "small"),
    language: env("WHISPER_LANGUAGE", "auto"),
    threads: env("WHISPER_THREADS", ""),
  },
  groq: {
    apiKey: env("GROQ_API_KEY"),
    model: env("GROQ_MODEL", "whisper-large-v3-turbo"),
    llm: env("GROQ_LLM_MODEL", "openai/gpt-oss-120b"),   // kostenloses Sprachmodell für Auswahl und Titel, wenn kein Claude-Schlüssel da ist ("" = aus)
  },
  twitch: {
    clientId: env("TWITCH_CLIENT_ID"),
    clientSecret: env("TWITCH_CLIENT_SECRET"),
  },
  claude: {
    apiKey: env("ANTHROPIC_API_KEY"),
    model: env("ANTHROPIC_MODEL", "claude-sonnet-5-5"),
  },
  maxProjectMB: Number(env("MAX_PROJECT_MB", "4000")),
  // Clip-Agent: wie oft die Kanäle der Kampagnen auf neue Videos geprüft werden (Minuten, mindestens 10)
  agentIntervalMin: Math.max(10, Number(env("AGENT_INTERVAL_MIN", "30")) || 30),
  // E-Mail-Versand (Bestätigung neuer Clipper)
  smtp: {
    host: env("SMTP_HOST"), port: Number(env("SMTP_PORT", "465")), user: env("SMTP_USER"), pass: env("SMTP_PASS"),
    from: env("MAIL_FROM") || (env("SMTP_USER") ? `ClipLab <${env("SMTP_USER")}>` : ""),
  },
  // Registrierung: "mail" (offen, mit E-Mail-Bestätigung), "invite" (nur mit Code), "closed"; leer = automatisch
  registration: env("REGISTRATION"),
};

if (!config.secret || config.secret.length < 32) {
  console.error("APP_SECRET fehlt oder ist zu kurz (mind. 32 Zeichen). Siehe .env.example.");
  process.exit(1);
}

config.tiktok.enabled = Boolean(config.tiktok.clientKey && config.tiktok.clientSecret);
config.instagram.enabled = Boolean(config.instagram.appId && config.instagram.appSecret);
config.youtube.enabled = Boolean(config.youtube.clientId && config.youtube.clientSecret);

module.exports = config;
