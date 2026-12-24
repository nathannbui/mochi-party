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

1. **TV:** open the link on the TV or a laptop plugged into it, and choose **This is the TV**.
2. **Your phone:** open the link, choose **I'm the host** and enter the PIN. Tap **I'm playing too** if you are.
3. **Everyone else:** scan the code on the TV, type a name and pick a character. For someone without a phone, tap **Add** on the host's phone.
4. Tap **Start game night**. From there the gold button at the bottom is always the next step.

Only the host approves scores. **Send back** lets that player enter it again.
**Menu** has the players, the game list and order, scores, the wheel's phrases, and Start over.
Fortune Wheel: phones never receive the hidden phrase. The starter phrases are in api/state.mjs, so add your own in the app if players might read this code.

## Christmas Quiz

Add it from **Menu > Games and order**. Write your own questions in **Menu > Quiz questions**: a question, the right answer and one to three wrong ones.
Your newest questions are asked first. Phones never receive the right answer until the question closes.

## More than one game night

**Menu > Game nights** has a list of dates. Tap **Add a game night**, give it a name and pick a date, then tap **Open** when you want to play it.
Each one keeps its own players and scores. The TV and every phone follow the one that is open, on the same link and QR code, so people join again for each new one.

## Files

- `index.html`, `app.js`, `app.css`, `tv.css`: the three views (player, host, TV)
- `net.js`: talks to the server
- `api/state.mjs`: the server, including the wheel
- `s/`: game animations and stills, `p0.png` to `p15.png`: characters, `f/`: fonts (OFL licensed)
