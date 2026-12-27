// Everything the FloppaBoii bot can say. Words in {curly brackets} are filled in from your games.
window.CHAT_LINES = {
  // Level 1500 (2000 and 2500 use these too)
  low: {
    start: ['Good luck. You’ll need it 😄', 'Salam! Let’s play.'],
    end: ['GG! Rematch?'],
    queenTaken: ['My queen!! Okay, that hurt.', 'You took my queen? Rude.'],
    check: ['A check? Cute.', 'Okay, I see you.'],
    pieceTaken: ['I wanted that piece.', 'Fair trade… maybe.'],
    castle: ['Castling already? Playing it safe.'],
    trivia: ['I learned from {count} of my blitz and bullet games.', 'About {captures} of every 100 moves I make are captures.', 'I give check in about {checks} of every 100 moves.', 'I move my {pieces}.', 'As White, my favourite first move is {favourite}.'],
  },
  // Level 3200
  gm: {
    start: ['You picked 3200. Brave.', 'Grandmaster mode. No mercy.'],
    end: ['GG. That’s why it says GM.'],
    queenTaken: ['Take it. I’ve calculated further.'],
    check: ['That check changes nothing.', 'Noted.'],
    pieceTaken: ['Exactly as planned.', 'Are you sure you wanted that?'],
    castle: ['Good. Now your king has an address.'],
    trivia: ['This is still my style, just without the blunders.', 'I learned from {count} of my games, then stopped forgiving.'],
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
