# Christmas Game Night

## Put it online (no terminal)

1. Sign in at vercel.com, then go to vercel.com/drop.
2. Drag the christmas-game-night.zip file onto the page (no need to unzip it), name the project, and select Deploy.
3. In the project, open Storage and add Upstash for Redis (Free plan). Connect it to this project with Production selected.
4. In Settings > Environment Variables, add HOST_PIN with your PIN, for Production.
5. In Deployments, open the ... menu on the newest one and select Redeploy.

Check it: open YOUR-LINK/api/state. You should see text starting with {"now":
If you get a 404 page instead, use the terminal way.

## Terminal way (needs Node.js)

Unzip it, then inside the folder:

    npx vercel --prod

Do steps 3 and 4 above, then run `npx vercel --prod` again.

## At the party

1. Your phone: open the link, tap I'm the host, enter the PIN, add 6 names, tap This is me on yours.
2. TV: open the link, tap This is the TV, then Full screen.
3. Everyone scans the code and picks their name. Tap Start game 1.

Wrong name or new phone: Players tab, Free up, then they pick again.
No phone: type their score on the host phone. If their checker has no phone, tap Approve the unchecked scores.
