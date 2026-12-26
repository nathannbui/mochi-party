# Mochi Party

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
2. **Your phone:** open the link, choose **I'm the host** and enter the PIN. Tap **I’m playing too** if you are.
3. **Everyone else:** scan the code on the TV, type a name and pick a character. People can share a human character, but everyone needs their own name. Everyone gets a short entrance on the TV, one after another. For someone without a phone, tap **Add player** on the host's phone; the box stays open so you can add several. Up to 30 people can play in a game night. With more than 16, the TV uses smaller faces and more rows so everyone fits.
4. Tap **Start game night**. From there the yellow button at the bottom is always the next step. **TV screen** in the menu shows whether the TV is connected and how to connect it.

Only the host approves scores. Until then, players can fix what they sent. **Ask again** sends a score back to them. If someone never sends one, **Finish without** counts it as 0, with an undo.
The host tabs stay visible throughout the night. Use **Tonight** to see what is ready, edit the game night or share the join code. During play this tab becomes **Live**. **Games** sets the order (drag a game by its ≡ handle; on a wide screen the library sits beside the list) and timers, **Players** manages the roster, and **Scores** shows standings. **Settings** includes game editors, display options and reset controls.

## Christmas Olympics

Open **Games → Library → Olympics** to choose games individually or add the collection. Adding the collection keeps the existing order and skips duplicates. It includes Test Your Vietnamese, Say the Word on Beat!, Fortune Wheel, Brr! I’m Shivering!, Ice Fishing, Candy Cane/Cup Relay, Snow Plow and Do You Want to Build a Snowman? Add, edit or delete the Vietnamese phrases (up to 50) in **Settings → Vietnamese phrases** before the round.

## Say the Word on Beat with your own video

On the game’s rules screen, choose **Your video** (the default) or **Word cards**. For the video:

1. On the TV screen, tap **Add video** and type the family code. That downloads the locked video, opens it and keeps it in that browser, so each TV device asks once. **Use a video file instead** plays a file from the device, which is never uploaded.
2. Players take turns. The host taps **Play the video**, then **Missed this round** each time the player slips. The app knows which round is playing from the video’s clock.
3. A turn ends on the last miss (1, 3 or no limit) or at the end of the video. The score is the number of rounds said on the beat, out of 15.

The round timings are set for the 1 minute 33 second “Say the Word on Beat” template (`VIDEO_ROUNDS` in `rules.mjs`). A picked file of another length is refused.

### The locked video

`v/beat.bin` is the family video encrypted with AES-256-GCM, with the key stretched from the family code (`lock.mjs`). This repository and the site are public, so anyone can download that file, but it is unreadable without the code. Keep the code within the family and never commit it or the video itself. To put a changed video up with the same code:

```sh
CODE=xxxx-xxxx-xxxx node dev/lock.mjs path/to/video.mp4
```

Removing the file later does not remove it from the repository’s history.

**Play a demo on the TV** (on the game’s rules screen, or **Watch a demo** on the TV) runs a 17 second practice round first. It uses two random mascots at the video’s speed, so nothing from the real rounds is given away, and it needs no video or code.

## Fortune Wheel

Before the wheel starts, the host chooses **Solo**, **2 teams**, **3 teams** or **4 teams**. A team shares its turns, its money and the points, and anyone on it can spin, pick a letter or solve. To swap two people, tap one and then the other.

Phones never receive the hidden phrase. The starter phrases are in api/state.mjs, so add your own in the app if players might read this code.

## Christmas Quiz

Add it from **Games → Library**. Write your own questions in **Settings → Quiz questions**: a question, the right answer and one to three wrong ones.
Your newest questions are asked first. It also has 60 built-in questions (20 medium, 20 hard, 20 very hard). Before starting, the host picks **Mix** (yours first, then built-in ones: two medium, two hard, two very hard, and again) or one level. Phones never receive the right answer until the question closes.

## Mitten Unwrap

One present, oven mitts and two dice. While one person unwraps, the next one rolls until they get a pair, then takes over. Tap **The present is open** and pick who opened it: they win.

**Virtual dice** is off, so you use real ones. To switch it on, use the game’s rules screen or tap the game under **Games**, then tap **Start rolling**. Players roll on their phones, the TV shows the dice, and the host can roll for anyone without a phone. Switch it off to go back to real dice.

## More than one game night

**Settings → Game nights** has a list of dates. Tap **Add a game night**, give it a name and pick a date, then tap **Open** when you want to play it. The trash button deletes one, with its players and scores. If you delete the one that is open, every screen moves to your next game night.
Each one keeps its own players and scores. The TV and every phone follow the one that is open, on the same link and QR code, so people join again for each new one.

## TV design

Open **Settings → TV design**. The Welcome, Game and Scores screens each have their own look, and changing one never changes the others. Pick one of the 12 ready-made designs, or mix your own Welcome layout, texture (glass, soft 3D or knitted), colors, border and background. The backgrounds include a Christmas tree, a snowy cabin and ornaments. **Color gradient** is off unless you turn it on. The TV changes right away, phones use the Welcome background, and new game nights start with the same design.

## Local development

Run `npm test` with Node.js 20 or newer. Run `npm run dev` and open http://127.0.0.1:4173/#host with test PIN `1234`. This server uses temporary in-memory data and needs no production credentials.

## Files

- `index.html`, `app.js`, `app.css`, `tv.css`: the three views (player, host, TV)
- `icon.png`: the browser tab icon, `apple-touch-icon.png`: the Home Screen icon
- `net.js`: talks to the server
- `api/state.mjs`: the server, including the wheel
- `bg/`: the photo backgrounds, rendered by `dev/scenes.py`; `bg/cups.mp4` is the first screen's film, made by `dev/film.py`
- `w/`: the Fortune Wheel, rendered by `dev/wheel.py`
- `k/`: the knitted artwork, drawn by `dev/knit.py`
- `art/`: game animations and stills, `p0.png` to `p15.png`: characters, `f/`: fonts (OFL licensed)
