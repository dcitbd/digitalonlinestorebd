# Digital Online Store BD — Cross-Browser Sync Fix

## কেন সমস্যা হচ্ছিল

আগের `worker.js` এবং `functions/api/db.js`-এ `STORE_DB` KV binding না থাকলে `fallbackMemoryDb` / `fallbackPagesDb` ব্যবহার করা হচ্ছিল। Worker memory স্থায়ী ডেটাবেস নয় এবং এক ব্রাউজার/এক Worker instance-এর ডেটা অন্য instance বা ব্রাউজারের জন্য নির্ভরযোগ্যভাবে শেয়ার করে না। ফলে এক ব্রাউজারে পরিবর্তন দেখা গেলেও অন্য ব্রাউজারে তা পৌঁছাত না।

## এই আপডেটে পরিবর্তিত ফাইল

1. `worker.js` — Cloudflare Worker API এখন `STORE_DB` KV থেকে ডেটা পড়ে/লিখে। KV binding না থাকলে ভুয়া memory-save না করে HTTP 503 দেয়।
2. `functions/api/db.js` — Cloudflare Pages Functions ব্যবহার করলে একই KV backend চালায়।
3. `wrangler.jsonc` — `STORE_DB` KV binding ঘোষণা এবং `/api/*`-এর জন্য Worker-first routing যোগ করা হয়েছে।
4. `assets/js/db.js` — API save ব্যর্থ হলে তা শনাক্ত করে; localStorage-কে server sync হিসেবে দেখায় না; দ্রুত পরপর save queue করে; খালি KV-তে customer browser-কে ডেটাবেস initialize করতে দেয় না।
5. `assets/js/admin.js` — Admin panel-এ KV binding না থাকলে বা server sync বন্ধ থাকলে status badge দেখায়।

## Deploy করার আগে

**সবচেয়ে গুরুত্বপূর্ণ:** যেই ব্রাউজারে সর্বশেষ/সঠিক ডেটা আছে, সেটির localStorage-ই নতুন KV ডেটাবেসের প্রথম ডেটা হিসেবে ব্যবহার করা হবে। তাই deploy করার আগে ওই ব্রাউজারের ডেটা backup রাখুন এবং প্রথমবার KV চালুর সময় অন্য customer/admin browser-এর পুরোনো সেশন বন্ধ রাখুন।

এই প্রজেক্টে `wrangler.jsonc`-এ `main: worker.js` আছে, অর্থাৎ এটি Workers Static Assets হিসেবে deploy করার configuration-ও বহন করছে। যদি Wrangler দিয়ে `npx wrangler deploy` করেন, `kv_namespaces`-এ `STORE_DB` binding ID ছাড়া রাখা হয়েছে; Wrangler-এর automatic provisioning সমর্থিত হলে deploy-এর সময় namespace তৈরি হবে। আগে থেকেই KV namespace তৈরি করা থাকলে `wrangler.jsonc`-এ তার আসল `id` বসান, নতুন empty namespace তৈরি হতে দেবেন না।

## Cloudflare Workers-এ KV Binding

1. Cloudflare Dashboard → **Workers & Pages** খুলুন।
2. আপনার Worker নির্বাচন করুন।
3. **Settings → Bindings → Add → KV Namespace** নির্বাচন করুন।
4. **Variable name** অবশ্যই `STORE_DB` লিখুন।
5. যে KV namespace-এ ডেটা রাখতে চান সেটি নির্বাচন করুন।
6. **Deploy** চাপুন।

## Cloudflare Pages-এ KV Binding

যদি আপনার সাইট Cloudflare Pages project হিসেবে deploy করা থাকে:

1. Cloudflare Dashboard → **Workers & Pages** → আপনার Pages project খুলুন।
2. **Settings → Bindings → Add → KV namespace** নির্বাচন করুন।
3. **Variable name**-এ `STORE_DB` লিখুন।
4. KV namespace নির্বাচন করে Save করুন।
5. Production environment-এ binding দিন; Preview deployment ব্যবহার করলে Preview environment-এও আলাদা binding দিন।
6. Project পুনরায় deploy করুন।

## প্রথমবার চালুর সঠিক ক্রম

1. সর্বশেষ ডেটা থাকা কম্পিউটার/ব্রাউজারে Admin Login পেজ খুলুন।
2. Admin হিসেবে login করে Admin Panel খুলুন। KV খালি থাকলে এই Admin browser-এর local ডেটা একবার KV-তে initialize হবে।
3. Admin panel-এর status badge-এ `CLOUDFLARE KV LIVE` না আসা পর্যন্ত অন্য browser-এ পরীক্ষা করবেন না।
4. এরপর অন্য browser-এ পেজ refresh করে login করুন।
5. `/api/db` খুলে JSON response-এ `"ok": true` এবং `"storage": "kv"` আছে কি না দেখুন। প্রথম initialization-এর আগে `"empty": true` আসতে পারে।

যদি `503` এবং `STORE_DB` binding missing বার্তা আসে, binding-এর নাম ভুল বা binding deploy হয়নি। `SERVER SYNC OFFLINE` দেখালে API/Binding/Deploy logs পরীক্ষা করুন।

## আপডেট কত দ্রুত দেখা যাবে?

এই প্যাচ KV ব্যবহার করে। Cloudflare KV eventually-consistent; অন্য Cloudflare data center-এ cache expire না হওয়া পর্যন্ত update পৌঁছাতে 60 সেকেন্ড বা তারও বেশি লাগতে পারে। তাই প্যানেল 12 সেকেন্ডে poll করলেও সব অঞ্চলে তাৎক্ষণিক update নিশ্চিত নয়। সত্যিকারের strongly-consistent, near-real-time shared database দরকার হলে Durable Objects-এ backend স্থানান্তর করতে হবে।

## গুরুত্বপূর্ণ নিরাপত্তা সতর্কতা

এই ZIP-এর বিদ্যমান app architecture-এ `/api/db` সম্পূর্ণ database JSON GET/POST করে এবং API-তে server-side user authentication নেই; database-এ password-ও plain text-এ রাখা হয়েছে। KV binding যোগ করলে cross-browser persistence ঠিক হবে, কিন্তু এই security design স্বয়ংক্রিয়ভাবে নিরাপদ হবে না। বাস্তব customer data/payment ব্যবহারের আগে API-তে server-side authentication/authorization, password hashing এবং user-specific data access তৈরি করা জরুরি। Public production ব্যবহারের আগে নিরাপত্তা সংস্করণ ছাড়া এই ডেটাবেসে সংবেদনশীল তথ্য রাখবেন না।
