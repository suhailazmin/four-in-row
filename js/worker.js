// Runs the computer player in the background, so the page never freezes while it thinks.
importScripts('game.js', 'computer.js');

onmessage = ({ data }) => postMessage(chooseMove(data.board, LEVELS[data.level], data.skip));
