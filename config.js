// House Menu (households edition): settings.
// This copy is separate from The House Menu: it uses its own Supabase project, never the original one.
// Paste the NEW project's URL and Publishable key below (Supabase → Project Settings → API Keys).
// While these still say YOUR-, the page runs as a preview with sample data held in memory.

window.RECIPE_CONFIG = {
  supabaseUrl: "https://YOUR-PROJECT-REF.supabase.co",
  supabaseKey: "YOUR-PUBLISHABLE-KEY",

  siteName: "House Menu Beta",   // the app's name, shown in the header and on the home screen
  weekStartsOn: 0,               // 0 = Sunday, 1 = Monday
  importFunction: "import-recipe",
  storagePrefix: "hmh-"          // keeps this app's saved settings apart from The House Menu's
};
