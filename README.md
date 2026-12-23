<p align="center">
  <img src="docs/images/banner.png" alt="Popcorn Picker: every film at NOS and UCI cinemas in Portugal, ranked by Rotten Tomatoes" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Xkynar/popcorn-picker/releases/latest"><b>⬇ Download for Android</b></a>
  &nbsp;·&nbsp;
  <a href="#features">Features</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Xkynar/popcorn-picker-ha">Home Assistant version</a>
</p>

# Stop guessing at the box office

You're at the cinema, or about to buy tickets, and the list of films is long.
Which one is actually good?

**Popcorn Picker** puts every film showing at **NOS** and **UCI** cinemas in
Portugal on one list, with its **Rotten Tomatoes** scores right next to it, best
first. Open it, look at the top, go watch that one.

<p align="center">
  <img src="docs/images/demo.gif" alt="Scrolling the ranked list, switching to audience scores and opening a film" width="300">
</p>

## Features

🍿 **The best film is on top.** Everything in theaters, ranked by score, with
the number one film shown big so you can't miss it.

🔴🔵 **Critics or audience, your call.** Tap the glasses to flip the ranking
between the critics' score (red) and the audience score (blue). Sometimes they
agree. Sometimes they really don't.

🎟️ **NOS and UCI in one list.** A film playing at both chains shows up once,
tagged with every chain that has it.

🎬 **Everything about a film in one tap.** Poster, both scores, synopsis,
runtime, age rating, formats (IMAX, 4DX…), director and cast, plus a trailer
link and direct links to showtimes and to Rotten Tomatoes.

⚡ **Opens instantly.** Results are kept for a few hours, so the list is there
the moment you open the app. Pull down to refresh.

🔒 **No account, no ads, no tracking.** It talks to the cinemas and Rotten
Tomatoes directly from your phone. There is no server in between.

<table>
  <tr>
    <td align="center"><img src="docs/images/ranked-by-critics.png" alt="Films ranked by critics score" width="250"><br><sub><b>Ranked by critics</b></sub></td>
    <td align="center"><img src="docs/images/ranked-by-audience.png" alt="The same films ranked by audience score" width="250"><br><sub><b>…or by audience</b></sub></td>
    <td align="center"><img src="docs/images/film-details.png" alt="A film's detail page with scores and links" width="250"><br><sub><b>Film details</b></sub></td>
  </tr>
</table>

<sub>Screenshots use made-up demo films, so nothing here is a real score.</sub>

## Install

Popcorn Picker is an Android app.

1. On your phone, open the
   [latest release](https://github.com/Xkynar/popcorn-picker/releases/latest).
2. Download **popcorn-picker.apk** and open it.
3. If Android asks, allow installs from your browser.

Every new version installs over the old one, so updating is the same three steps.

## Which cinemas?

- **NOS Cinemas**: every NOS cinema in Portugal.
- **UCI Cinemas**: UCI Arrábida 20, UCI El Corte Inglés and UCI UBBO.

If a chain can't be reached, the app still shows the others and tells you which
one it couldn't load.

## Also on Home Assistant

Want the same rankings on your dashboard? The
[Popcorn Picker Home Assistant integration](https://github.com/Xkynar/popcorn-picker-ha)
uses the same sources and the same title matching.

## For developers

Built with Expo and React Native, tested with Jest. How to run it, how the
cinema and Rotten Tomatoes lookups work, and how releases are built are all in
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## License

[MIT](LICENSE)

---

<sub>Not affiliated with NOS, UCI or Rotten Tomatoes. Scores and listings belong to their owners.</sub>
