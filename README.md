# LastBite setup (about 20 minutes)

1. Supabase: create a free project. Open SQL Editor, paste all of schema.sql, click Run.
2. Supabase > Authentication > Sign In / Providers > Email: switch OFF "Confirm email" (so demo accounts log in instantly).
3. Supabase > Project Settings > API: copy the Project URL and the anon public key into config.js. Never use the service_role key.
4. Test on your computer (optional): in this folder run `python3 -m http.server 8000`, open http://localhost:8000
5. GitHub: create a repository and upload every file in this folder (drag and drop works).
6. Vercel: Add New > Project > import the repository. Framework: Other. Leave build settings empty. Deploy.
7. Booth prep: make 2 stall accounts and 1 student account, post listings with real photos, and open the site the day before (free Supabase projects pause after a week of no use).

How it works: the price falls in a straight line from the start price to the lowest price between posting time and closing time. The website shows it live, and the database recalculates it when someone reserves.
