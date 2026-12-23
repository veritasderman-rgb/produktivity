---
date: "2026-12-23"
title: "Supabase: místo klíčů anon a service_role použijte publishable a secret"
titleEn: "Supabase: use publishable and secret keys instead of anon and service_role"
zdroj: "https://supabase.com/docs/guides/api/api-keys"
slugs:
  - "interni-crm-supabase-detailni-navod"
akce: "aktualizovano"
---

Dokumentace Supabase uvádí, že klíče anon a service_role budou na začátku roku 2027 zrušené a nahrazují je publishable a secret klíče. Návod na interní CRM vedl čtenáře ke starým klíčům. V CS i EN verzi jsme upravili postup, kde klíče najít, a komentáře u proměnných prostředí. Kdo má aplikaci na starých klíčích, ať ji před tímto termínem převede.

---EN---

Supabase documentation says the anon and service_role keys will be retired in early 2027, replaced by publishable and secret keys. Our internal CRM guide was sending readers to the old keys. In both CS and EN we updated where to find the keys and the comments next to the environment variables. If your app runs on the old keys, migrate it before then.
