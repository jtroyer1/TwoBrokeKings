# Two Broke Kings

![The table](docs/table.jpg)

A board game for two: chess, if both armies had to be bought back from a pawnbroker, one card at a time.

Every piece is also a card. Put it on the board and it fights, but leaves your deck. Keep it in your deck and it does you a favour every
time it comes round. Take a piece and its card joins your deck.

**Win** by taking the other king, or by redeeming three of the five regalia.

## Play

- **On a screen:** open `index.html` in a browser. No install and nothing to build. Play the computer (three strengths) or a friend on the
  same screen. Your game is saved in the browser, and
  it works offline.
- **On a table:** print `two-broke-kings-print-and-play.pdf` (21 pages, A4). It has the rules, the board, 141 cards and the pieces.

## The rules in short

- Each turn you get **one play, one move and one buy**. Play and move in any order, then shop, then discard everything and draw five.
- **Play** a piece card: place it on your two home rows, or call in its favour.
- **Move** a piece, much as in chess. The four gold squares in the middle pay a coin for each of your pieces standing on them.
- **Shop** with the coins in your hand. What you buy goes to your discard pile.
- **Check:** a king can only be taken by a piece that had him in check when the turn began. Start your turn in check and the shop won't
  serve you.
- **Regalia** cost 8, 10, 12, 14, 16, in that order, whoever is buying.
- A pawn that reaches the far row is traded for any piece in the shop.

Pawns, knights, bishops, rooks and queens are always for sale. Five more come from a pool of seventeen, so the shop changes every game.

## Balance

The prices and favours were set by having the computer play itself. In the last 300 games at the top level the first king won 52%, 139 games
ended with a king taken and 157 by regalia (four were cut off at 80 rounds), and the middle game lasted 21 rounds.

## Where things are

| | |
|---|---|
| `cards.js` | every card: price, movement, favour. Change a number here and the game, the cards and the printed set all follow |
| `engine.js` | the rules, with no drawing in it |
| `ai.js` | the computer player: a small chess search plus a value for each card |
| `pieces.js` | the drawings |
| `faces.js` | card wording and move diagrams |
| `ui.js`, `style.css`, `index.html` | the screen game |
| `vendor/` | the two typefaces, Bevan and Zilla Slab, with their licences |
| `print.html` | the printed game. Print it from a browser to make the PDF again after a change |

## Tests

```
node tests/rules.js                    # random legal games: no card goes missing, every piece and favour gets used
node tests/arena.js 100 hard random    # the computer plays itself: who wins, how, how long, which cards help
node tests/screen.js 60 390            # clicks through games on the real page (needs Playwright)
```
