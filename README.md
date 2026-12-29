# Two Broke Kings

![The table](docs/table.jpg)

A board game for two to four: chess, if every army had to be bought back from the same pawnbroker, one card at a time.

Every piece is also a card. Put it on the board and it fights, but leaves your deck. Keep it in your deck and it does you a favour every
time it comes round. Take a piece and its card joins your deck.

**Win** by taking the other king, or by redeeming three of the five regalia.

**[Play it in your browser](https://jtroyer1.github.io/TwoBrokeKings/)**

## Four tables

| | |
|---|---|
| **Two kings** | the small 6 by 6 board. The quick one |
| **Two kings, full board** | all 64 squares, and each army starts with a rook, a knight and a bishop as well |
| **Four kings** | one on each side of the full board, every king for himself. Take a king and he is bankrupt: his army goes back to the shop and his regalia go to you |
| **Two against two** | White and Blue against Red and Black. Regalia count together, and losing either king loses the war |

![Four kings](docs/four.jpg)

## Play

- **On a screen:** [play it online](https://jtroyer1.github.io/TwoBrokeKings/), or download this repository and open `index.html` in a browser. No install and nothing to build. Each king can be a person or
  the computer (three strengths), with everyone round the same screen. Your game is saved in the browser, and
  it works offline.
- **On a table:** print `two-broke-kings-print-and-play.pdf` (A4). Pages 1 to 21 are the small game: rules,
  board, 141 cards and pieces. Pages 22 to 38 add the full board in two halves, more cards, and the blue and black armies.

## The rules in short

- Each turn you get **one play, one move and one buy**. Play and move in any order, then shop, then discard everything and draw five.
- **Play** a piece card: place it on your two home rows, or call in its favour.
- **Move** a piece, much as in chess. The four gold squares in the middle pay a coin for each of your pieces standing on them.
- **Shop** with the coins in your hand. What you buy goes to your discard pile.
- **Check:** a king can only be taken by a piece that had him in check when he ended his own turn, so he always gets one to save himself. Start your turn in check and the shop won't
  serve you.
- **Regalia** cost 8, 10, 12, 14, 16, in that order, whoever is buying.
- A pawn that reaches the far row is traded for any piece in the shop.
- **On the full board** you get two moves a turn (one if you start it in check, so forks bite), a pawn may take two steps from its second row, and regalia are sold over the counter: you
  need a piece on a gold square to redeem one. Two against two has the long pawn step but not the other two rules.
- **With four kings** play goes clockwise, and unkind favours land on every enemy at once.

Pawns, knights, bishops, rooks and queens are always for sale. Five more come from a pool of seventeen, so the shop changes every game.

## Balance

The prices, favours and starting positions were set by having the computer play itself. At the top level:

| | Games | Won by each seat | By taking kings | By regalia | Unfinished at 80 rounds | Middle game |
|---|---|---|---|---|---|---|
| Two kings | 300 | 154, 142 | 139 | 157 | 4 | 21 rounds |
| Two kings, full board | 232 | 124, 107 | 121 | 110 | 1 | about 19 rounds |
| Four kings | 183 | 42, 54, 47, 40 | 112 | 71 | 0 | about 21 rounds |
| Two against two | 148 | 78 for White and Blue, 70 for Red and Black | 127 | 21 | 0 | 15 rounds |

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
node tests/arena.js 100 hard random four        # the computer plays itself: who wins, how, how long, which cards help
node tests/screen.js 60 390 random easy pairs 1010   # clicks through games on the real page (needs Playwright)
```
