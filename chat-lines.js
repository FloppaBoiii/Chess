// Everything the FloppaBoii bot can say. Words in {curly brackets} are filled in from your games.
window.CHAT_LINES = {
  // Level 1500 (2000 and 2500 use these too)
  low: {
    start: ["Good luck. You’ll need it 😄", "Yo! Let’s play."],
    end: ["GG! Rematch?", "Ahh! Almost almost."],
    queenTaken: ["My queen!! Okay, that hurt.", "You took my queen? Calculated, calculated."],
    check: ["A check? Cute.", "Okay, I see you."],
    pieceTaken: ["And he sacrifices... The gaaame!", "Fair trade… maybe."],
    castle: ["Ooh i like that! Be careful of the attack."],
    trivia: ["I learned from {count} of my blitz and bullet games.", "My creator is me actually.", "I really like the caro-kann, especially against the alien gambit!", "Let’s bring up my {pieces}.", "As White, i play E4 and forget."],
  },
  // Level 3200
  gm: {
    start: ["You picked 3200. Brave.", "Grandmaster mode. No mercy."],
    end: ["GG. That’s why it says GM.", "Aah! Almost Almost", "Skill issue i guess."],
    queenTaken: ["Take it. I’ve calculated further."],
    check: ["What is this diddyblud doing?", "Alright. why not?"],
    pieceTaken: ["Calculated.", "Are you sure you wanted that?"],
    castle: ["Good. Now your king has an address."],
    trivia: ["This is still my style, just without the blunders.", "I learned from {count} of my games, then Stockfished carried.", "did you know i beat stockfish at max level on chess.com ? playing as Black!"],
  },
  // Extra advice at 2000 and 2500
  coach: {
    hanging: ['Careful, that piece has no defender.', 'Check who’s attacking the piece you just moved.'],
    earlyQueen: ['Queen out early? Develop your knights and bishops first.'],
    edgePawn: ['Edge pawns can wait. Fight for the centre.'],
    noCastle: ['Your king is still in the middle. Think about castling.'],
    centre: ['Nice, taking the centre early.'],
    develop: ['Good developing move.'],
    castled: ['Good castle. Your king is safer now.'],
  },
};
