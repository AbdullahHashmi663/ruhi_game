// Registry of every game module. Each module exports:
//   init({ gameId, players, p0, p1, room }) -> initial state
//   apply(state, userId, action, ctx)       -> { state, matchEnded?, winnerId?, isDraw?, wrongGuess? } | { error }
//   competitive                             -> true when matches record a winner
//   view(state, userId)?                    -> per-player state with hidden info removed
//   onPlayerAdded(state, userId)?           -> set up a player who joins mid-game
import * as twentyQuestions from './20-questions.js';
import * as badminton from './badminton.js';
import * as battleship from './battleship.js';
import * as checkers from './checkers.js';
import * as chess from './chess.js';
import * as connect4 from './connect-4.js';
import * as coopJigsaw from './coop-jigsaw.js';
import * as coupleQuest from './couple-quest.js';
import * as crazyEights from './crazy-eights.js';
import * as cricket from './cricket.js';
import * as dotsAndBoxes from './dots-and-boxes.js';
import * as drawAndGuess from './draw-and-guess.js';
import * as football from './football.js';
import * as gomoku from './gomoku.js';
import * as hangman from './hangman.js';
import * as ludo from './ludo.js';
import * as mancala from './mancala.js';
import * as memoryMatch from './memory-match.js';
import * as partnerQuiz from './partner-quiz.js';
import * as reversi from './reversi.js';
import * as thinkAlike from './think-alike.js';
import * as ticTacToe from './tic-tac-toe.js';
import * as truthOrDare from './truth-or-dare.js';
import * as wordHunt from './word-hunt.js';
import * as wouldYouRather from './would-you-rather.js';
import * as giftShop from './gift-shop.js';
import * as hotCold from './hot-cold.js';
import * as loveLetters from './love-letters.js';
import * as memoryLane from './memory-lane.js';
import * as mirrorDraw from './mirror-draw.js';
import * as pebbleDuel from './pebble-duel.js';
import * as sketchTelephone from './sketch-telephone.js';
import * as syncTap from './sync-tap.js';
import * as tinyKingdom from './tiny-kingdom.js';
import * as twoKeys from './two-keys.js';

export const GAMES = {
  '20-questions': twentyQuestions,
  badminton,
  battleship,
  checkers,
  chess,
  'connect-4': connect4,
  'coop-jigsaw': coopJigsaw,
  'couple-quest': coupleQuest,
  'crazy-eights': crazyEights,
  cricket,
  'dots-and-boxes': dotsAndBoxes,
  'draw-and-guess': drawAndGuess,
  football,
  gomoku,
  hangman,
  ludo,
  mancala,
  'memory-match': memoryMatch,
  'partner-quiz': partnerQuiz,
  reversi,
  'think-alike': thinkAlike,
  'tic-tac-toe': ticTacToe,
  'truth-or-dare': truthOrDare,
  'word-hunt': wordHunt,
  'would-you-rather': wouldYouRather,
  'gift-shop': giftShop,
  'hot-cold': hotCold,
  'love-letters': loveLetters,
  'memory-lane': memoryLane,
  'mirror-draw': mirrorDraw,
  'pebble-duel': pebbleDuel,
  'sketch-telephone': sketchTelephone,
  'sync-tap': syncTap,
  'tiny-kingdom': tinyKingdom,
  'two-keys': twoKeys,
};
