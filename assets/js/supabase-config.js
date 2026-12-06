/*
  DIGITALSTORE SUPABASE CONFIG
  1) Tạo project tại https://supabase.com
  2) Vào Project Settings > API
  3) Dán Project URL và anon/public key bên dưới.
  Chỉ dùng anon/public key ở frontend. TUYỆT ĐỐI không dán service_role key.
*/
window.DIGITALSTORE_SUPABASE = {
  url: "YOUR_SUPABASE_PROJECT_URL",
  anonKey: "YOUR_SUPABASE_ANON_PUBLIC_KEY"
};

(function () {
  const cfg = window.DIGITALSTORE_SUPABASE;
  const configured = cfg &&
    cfg.url.startsWith("https://") &&
    !cfg.url.includes("YOUR_") &&
    cfg.anonKey &&
    !cfg.anonKey.includes("YOUR_");

  if (!configured) {
    console.info("[DigitalStore] Supabase chưa được cấu hình. Website đang ở chế độ demo.");
    return;
  }
  if (!window.supabase || !window.supabase.createClient) {
    console.error("[DigitalStore] Không tải được thư viện Supabase.");
    return;
  }
  window.dsSupabase = window.supabase.createClient(cfg.url, cfg.anonKey);
})();
