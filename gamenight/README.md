# Christmas Game Night

One site for the party:

- **TV**: shows each game, the live timer, who has been checked, results and winners. Has the QR code to join.
- **Players**: scan the code, pick their name, send their own score, and check one other player.
- **Host**: signs in with a PIN, runs the timer, settles disputes and gives out points.

The next game stays locked until every score is confirmed by another player or approved by the host.

## Put it on Vercel

You need Node.js and a free Vercel account. Run these inside this folder:

1. Create the project (accept the defaults):

       npx vercel

2. Add the database. On vercel.com, open the project, go to **Storage**, choose **Upstash for Redis**, pick the **Free** plan and connect it to this project.

3. Choose a host PIN (6 or more characters) and paste it when asked:

       npx vercel env add HOST_PIN production

4. Go live:

       npx vercel --prod

Open the production link it prints. Players join from that same link, so don't use a preview link on the TV.

## At the party

1. Phone: open the link, tap **I'm the host**, enter the PIN, type the 6 names, and tap **This is me** on yours.
2. TV: open the link, tap **This is the TV**, then **Full screen**.
3. Everyone scans the code and picks their name.
4. Tap **Start game 1**.

## If something looks wrong

- "Connect the Upstash database" or "add HOST_PIN": finish step 2 or 3, then run step 4 again.
- Someone picked the wrong name or changed phones: Players tab, **Free up**, then they pick again.
- Someone has no phone: type their score on the host phone. If their checker has no phone either, tap **Approve the unchecked scores**.
