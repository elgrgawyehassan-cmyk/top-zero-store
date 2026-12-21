// Public settings only. The anon key is safe to publish: access is protected by Row Level Security.
// NEVER put the service_role key, Gemini key, Resend key or WhatsApp token in this file.
window.TZ_CONFIG = {
  SUPABASE_URL: "https://xtbwgxdxrzkqzsdgdiva.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh0YndneGR4cnprcXpzZGdkaXZhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwMzkyMzUsImV4cCI6MjExMTYxNTIzNX0.mRxkFxXpGwlimfSvKoTHdPwpnnTAaKU8jyPYj8QPf28",
  LOGO: "assets/logo.svg",
  SITE_URL: location.origin + location.pathname.replace(/\/[^\/]*$/, '')
};
