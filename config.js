// House Menu (households edition): settings.
// This copy is separate from The House Menu: it uses its own Supabase project, never the original one.
// Paste the NEW project's URL and Publishable key below (Supabase → Project Settings → API Keys).

window.RECIPE_CONFIG = {
  supabaseUrl: "https://amezjapdoliafnuhclwq.supabase.co",
  supabaseKey: "sb_publishable_T0CutWEi8fwyehSQp9XY0w_c8btkvtE",

  siteName: "The House Menu",    // the app's name, shown in the header and on the home screen
  siteTag: "Beta",               // a small label shown beside the name in headings; "" for none
  weekStartsOn: 0,               // 0 = Sunday, 1 = Monday
  importFunction: "import-recipe",
  storagePrefix: "hmh-"          // keeps this app's saved settings apart from The House Menu's
};
