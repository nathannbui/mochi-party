# Christmas Game Night

## Put it online (no terminal)

1. Sign in at vercel.com, then go to vercel.com/drop.
2. Drag the christmas-game-night.zip file onto the page (no need to unzip it), name the project, and select Deploy.
3. In the project, open Storage and add Upstash for Redis (Free plan). Connect it to this project with Production selected.
4. In Settings > Environment Variables, add HOST_PIN with your PIN, for Production.
5. In Deployments, open the ... menu on the newest one and select Redeploy.

From GitHub instead: in the Vercel project, set Settings > Build and Deployment > Root Directory to gamenight, then connect the repository in Settings > Git.

Check it: open YOUR-LINK/api/state. You should see text starting with {"now":
If you get a 404 page instead, use the terminal way.

## Terminal way (needs Node.js)

Unzip it, then inside the folder:

    npx vercel --prod

Do steps 3 and 4 above, then run `npx vercel --prod` again.

## At the party

1. Your phone: open the link, tap I'm the host, enter the PIN and add everyone's names (up to 16). Tap This is me on yours.
2. Games tab: pick tonight's games. Tap Play next to change the order.
3. TV: open the link, tap This is the TV, then Full screen.
4. Everyone scans the code and picks their name. Tap Start game 1.

Only the host approves scores. Tap Send back if one looks wrong. The next game stays locked until every score is approved.
Change a game's time with - and + under the clock, before you press Start.
Fortune Wheel: tap See or add phrases to edit the list. Phones never receive the hidden phrase. The starter phrases are in api/state.mjs, so add your own in the app if players might read this code.

Wrong name or new phone: Players tab, Free up, then they pick again.
No phone: type their score on the host phone. On the wheel, the host phone gets their controls.
