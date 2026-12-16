# CityStay

**Find a stay that fits your budget, and see which neighborhoods are cheapest.** A web app on 5,500 real Airbnb listings for a budget traveler planning a city trip.

![CityStay screenshot](screenshot.png)

**Video:** [watch the demo](VIDEO_LINK)

- **User:** a budget traveler planning a city trip
- **Feature 1 (reads):** search by city or neighborhood with a max price slider. The price filter runs inside the MongoDB query, cheapest first.
- **Feature 2 (saves):** "Save to my trip" on every listing. Saved stays live in our `TEAM_trips` collection (a unique index on `listing_id` stops duplicates), and the My trip page lets you add notes or remove them.
- **Database challenge, a dashboard:** `/insights` shows average price per neighborhood and a price histogram for any city. Both charts come from aggregation pipelines MongoDB runs (`$match`, `$project` with `$toDouble`, `$group` with `$avg`/`$min`/`$sum`, `$sort`, and `$bucket`). The page shows each pipeline under its chart.
- **Built with:** AI coding agents (Claude, GitHub Copilot), Node + Express, MongoDB Atlas, Chart.js
- **Team:** Amy Shi, Hafsah Usman, Angela Chang

## Run it

1. Copy `.env.example` to `.env`, put the class password in `MONGODB_URI`, and set `TEAM`.
2. `npm install`, then `npm run check`, then `npm start`.
3. Open the link it prints. Pages: `/` search, `/trips.html` my trip, `/insights.html` dashboard.

## Check one number by hand

On `/insights` pick Porto and open "Numbers behind this chart". In Compass, filter `listingsAndReviews` with
`{ "address.market": "Porto", "address.suburb": "<that neighborhood>" }`: the document count should match the Listings column.

---

*The starter's instructions follow.*

# Your app on real data

Build a working web app on 5,500 real Airbnb listings (photos, prices, reviews, neighborhoods).
You bring the idea. An AI agent writes the code. Everything runs in your browser: nothing to install, no VPN.

## What you turn in

| | Who | Due | What |
|---|---|---|---|
| **Check-in: First win** (1 pt) | each student | Tuesday, December 8, 11:59 pm | a screenshot of your page showing real listings |
| **Milestone 5** (10 pts) | one per team | Wednesday, December 16, 11:59 pm | a 3 to 5 minute video (every member speaks) + your public repository link |

The video shows: the base app (2 pts), your user and two features (3 pts), your database challenge (3 pts), and building with AI: one prompt that worked, one thing the AI got wrong, how you caught it (2 pts). Full rubric on Canvas.

## Step 1 (today, on your own): the base app

You do three things. The AI agent does the rest.

**1. Open it.** Click **[Open in a codespace](https://codespaces.new/billhowe/ship-it-by-noon)**, then **Create codespace**.
*What's happening:* GitHub starts a computer for you in the cloud and shows it as VS Code in a browser tab. Node, the database driver and Copilot are already installed, so nothing goes on your laptop.
**You should see:** VS Code in a browser tab, with a box that says "Chat with Copilot". (Close any other pop-ups.) Tip: in that box, set the permissions picker to **Allow all** so the agent doesn't stop to ask before every command.

**2. Ask the agent to set up and build.** Paste this into the Copilot chat box and press Enter:

> Set up this project for me: ask me for the class password and put it in .env, set TEAM to my team (ask me), and run npm run check to make sure you can reach the database. Then look at a few real documents in sample_airbnb.listingsAndReviews and build my first page: a search box for city or neighborhood, showing the matching listings as cards with photo, name, price per night and rating. Start the app and tell me how to open it.

*What's happening:* Copilot works as an agent: it reads the files here, writes new ones and runs commands, following the rules in `AGENTS.md`. The password goes in `.env`, which never goes to GitHub. The app it builds has three parts: a web page, a small server that runs the database queries, and the class MongoDB with 5,500 Airbnb listings.
**You should see:** the agent asking for the password (it's on the Canvas Course Schedule page), then saying it connected, then new files appearing on the left. Approve what it asks to do.

**3. Open your app.** The agent gives you a link ending in `.app.github.dev`. Open it in a regular browser tab (not VS Code's preview pane). No link? Ask the agent "give me the https link to my app".
**You should see:** your own search page; search "Porto" and real listings appear. **Screenshot it: that's today's Check-in.**

**Then, on your own:** scout ideas for your team. Pick a user for an app on these listings, write 3 rules for that user in plain English (what counts as "cheap", "popular", "available"?), and ask the agent to build one feature for them.

**Later, as a team:** one person asks the agent "publish this project to a new public repository on my GitHub and add my teammates as collaborators". That repository is your team project and your portfolio piece.

Stuck anywhere? Tell the agent exactly what you see and ask what to do.

## Step 2: pick your user, add two features

Decide who your app is for, then ask the agent for two features that person would want. At least one must **save** something.
Ideas: a budget traveler (price filters, a saved trip list), a host (compare my price to similar places), a reporter (which neighborhoods have the most listings), a group trip planner (vote on places).

## Step 3: one database challenge

Pick one and show it working:
- **Fast search.** Add an index that your search uses. Show documents examined before and after (Atlas or `explain()`).
- **No double booking.** Let users book nights. Two people booking the same night at the same time must not both succeed.
- **A dashboard.** A chart page fed by an aggregation pipeline the database runs (not a loop in JavaScript).

## Tips

- One feature at a time. When something breaks, paste the error into the chat.
- When a number looks wrong, ask the agent which query produced it, then check it yourself.
- Commit and sync often, so teammates get your work and you get theirs. Split work by feature.
- Replace this README's top with your app's name, a one-line pitch, a screenshot, and your video link. That's your portfolio page.
