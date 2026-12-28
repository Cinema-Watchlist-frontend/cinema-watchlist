const CinemaDiscussionSeeds = {
  forMovie(movie) {
    const title = String(movie?.title || "").toLowerCase();
    const supported = ["interstellar", "inception", "avengers: endgame", "the dark knight", "spider-man: no way home"];
    if (!supported.includes(title)) return [];

    const now = Date.now();
    const comment = (index, userId, userName, text, hoursAgo, likes = [], isSpoiler = false, replies = []) => ({
      id: `seed-${movie.id}-${index}`,
      userId,
      userName,
      userAvatar: null,
      text,
      isSpoiler,
      createdAt: new Date(now - hoursAgo * 60 * 60 * 1000).toISOString(),
      updatedAt: null,
      likes,
      replies
    });
    const reply = (commentId, userId, userName, text, hoursAgo, likes = [], isSpoiler = false) => ({
      id: `${commentId}-reply`,
      userId,
      userName,
      userAvatar: null,
      text,
      isSpoiler,
      createdAt: new Date(now - hoursAgo * 60 * 60 * 1000).toISOString(),
      updatedAt: null,
      likes
    });

    const threads = {
      interstellar: [
        comment(1, "seed-maya", "Maya Chen", "The way this movie connects time, distance, and love through space is incredible.", 2, ["seed-alex", "seed-sam", "seed-jules"], false, [reply("seed-2-1", "seed-alex", "Alex Rivera", "That final message from Murph gets me every time.", 1, ["seed-maya"])]),
        comment(2, "seed-jules", "Jules Park", "Hans Zimmer's score makes even the quiet scenes feel enormous.", 7, ["seed-maya", "seed-sam"]),
        comment(3, "seed-sam", "Sam Patel", "Does anyone else think the black hole sequence is one of the most memorable sci-fi scenes ever?", 18, ["seed-alex"]),
        comment(4, "seed-alex", "Alex Rivera", "I love that it leaves room to debate the science without losing the human story.", 32),
        comment(5, "seed-nina", "Nina Brooks", "The docking scene still has me holding my breath, even on a rewatch.", 51, ["seed-maya", "seed-jules", "seed-sam"])
      ],
      inception: [
        comment(1, "seed-jules", "Jules Park", "Every rewatch gives me a new detail to think about. The layered dreams are so carefully put together.", 3, ["seed-maya", "seed-alex"], false, [reply("seed-1-1", "seed-maya", "Maya Chen", "The sound design helps make each level feel distinct too.", 2)]),
        comment(2, "seed-alex", "Alex Rivera", "The practical effects have aged beautifully. That hallway fight is still incredible.", 8, ["seed-sam"]),
        comment(3, "seed-nina", "Nina Brooks", "I enjoy how the movie lets you question what is real instead of spelling everything out.", 16),
        comment(4, "seed-sam", "Sam Patel", "The score building from that slowed-down song is such a clever touch.", 29, ["seed-jules", "seed-maya"]),
        comment(5, "seed-maya", "Maya Chen", "A film that is both a puzzle and an emotional story is a rare combination.", 45)
      ],
      "avengers: endgame": [
        comment(1, "seed-sam", "Sam Patel", "That final battle brought together so many storylines. The theater reaction was unforgettable.", 4, ["seed-maya", "seed-alex", "seed-jules"], false, [reply("seed-5-1", "seed-jules", "Jules Park", "The portals moment had the whole room cheering.", 2)]),
        comment(2, "seed-maya", "Maya Chen", "I appreciated that the first half let the characters sit with the consequences instead of rushing forward.", 11, ["seed-nina"]),
        comment(3, "seed-alex", "Alex Rivera", "The time-heist callbacks are fun, especially if you've followed the earlier films.", 20),
        comment(4, "seed-jules", "Jules Park", "The closing scenes feel like a genuine goodbye to an era.", 34, ["seed-sam", "seed-maya"]),
        comment(5, "seed-nina", "Nina Brooks", "One tiny detail in the final scene says so much without needing dialogue.", 49, ["seed-alex"], true)
      ],
      "the dark knight": [
        comment(1, "seed-alex", "Alex Rivera", "The tension comes as much from the moral choices as from the action. That is why it still works so well.", 5, ["seed-maya", "seed-sam"], false, [reply("seed-3-1", "seed-sam", "Sam Patel", "The ferry sequence is such a strong example of that.", 3)]),
        comment(2, "seed-nina", "Nina Brooks", "The practical stunts and the city atmosphere give this film such a grounded feel.", 12, ["seed-jules"]),
        comment(3, "seed-maya", "Maya Chen", "The interrogation scene is unforgettable. The performances carry so much of the tension.", 23, ["seed-alex", "seed-jules"]),
        comment(4, "seed-sam", "Sam Patel", "I like how the film challenges the idea that a hero can always control the outcome.", 38),
        comment(5, "seed-jules", "Jules Park", "The score adds so much urgency without overwhelming the dialogue.", 56, ["seed-maya"])
      ],
      "spider-man: no way home": [
        comment(1, "seed-maya", "Maya Chen", "I went in hoping for a fun Spider-Man story and left thinking about responsibility and second chances.", 3, ["seed-alex", "seed-jules", "seed-sam"], false, [reply("seed-6-1", "seed-jules", "Jules Park", "The quieter character moments made the big scenes land for me.", 2)]),
        comment(2, "seed-sam", "Sam Patel", "The practical effects and New York locations make the action feel surprisingly personal.", 10, ["seed-maya"]),
        comment(3, "seed-alex", "Alex Rivera", "The movie balances nostalgia with giving its lead a meaningful story of his own.", 21, ["seed-nina", "seed-jules"]),
        comment(4, "seed-nina", "Nina Brooks", "I loved seeing how the supporting characters help shape the choices Peter makes.", 37),
        comment(5, "seed-jules", "Jules Park", "The last few minutes set up a fresh start in a really thoughtful way.", 52, ["seed-sam"], true)
      ],
      avatar: [
        comment(1, "seed-maya", "Maya Chen", "Pandora feels so vivid that every rewatch reveals another detail in the world-building.", 2, ["seed-alex", "seed-sam"]),
        comment(2, "seed-alex", "Alex Rivera", "The visual effects still make the forests and creatures feel wonderfully alive.", 8, ["seed-jules"]),
        comment(3, "seed-jules", "Jules Park", "The score and sound design make the flight scenes feel huge on a good screen.", 19),
        comment(4, "seed-sam", "Sam Patel", "I like how the story uses its science-fiction setting to explore belonging and home.", 33, ["seed-maya"]),
        comment(5, "seed-nina", "Nina Brooks", "Which part of Pandora would you most want to explore in person?", 48)
      ],
      "dune: part two": [
        comment(1, "seed-alex", "Alex Rivera", "The scale of the desert scenes is incredible, but the quieter character moments stayed with me too.", 3, ["seed-maya", "seed-jules"]),
        comment(2, "seed-nina", "Nina Brooks", "The sound design makes the sandworm scenes feel overwhelming in the best way.", 9, ["seed-sam"]),
        comment(3, "seed-maya", "Maya Chen", "The costumes and production design make every group feel like they belong to a different world.", 17),
        comment(4, "seed-jules", "Jules Park", "I appreciated how the movie gives its political choices room to feel complicated.", 31, ["seed-alex"]),
        comment(5, "seed-sam", "Sam Patel", "That soundtrack is so distinctive; it adds a lot without sounding like a typical adventure score.", 46)
      ],
      parasite: [
        comment(1, "seed-jules", "Jules Park", "The way the movie shifts tone while keeping every detail meaningful is remarkable.", 4, ["seed-maya", "seed-alex"]),
        comment(2, "seed-sam", "Sam Patel", "The house itself feels like part of the story. The camera makes every space matter.", 12, ["seed-nina"]),
        comment(3, "seed-maya", "Maya Chen", "I noticed new visual details on my second watch that changed how I read earlier scenes.", 22),
        comment(4, "seed-alex", "Alex Rivera", "The performances make the awkward and funny moments feel completely natural.", 36, ["seed-jules"]),
        comment(5, "seed-nina", "Nina Brooks", "A great movie to discuss afterward because its themes keep unfolding.", 53)
      ],
      titanic: [
        comment(1, "seed-nina", "Nina Brooks", "The production makes the ship feel like a real place, not just a backdrop for the romance.", 3, ["seed-maya"]),
        comment(2, "seed-maya", "Maya Chen", "The music and the quieter scenes give the central relationship room to grow.", 10, ["seed-alex", "seed-sam"]),
        comment(3, "seed-alex", "Alex Rivera", "The scale of the historical setting is impressive, especially in the early scenes aboard the ship.", 21),
        comment(4, "seed-sam", "Sam Patel", "Even knowing the story, the pacing keeps the final stretch tense.", 35, ["seed-jules"]),
        comment(5, "seed-jules", "Jules Park", "What scene or detail stands out most to you on a rewatch?", 50)
      ],
      "john wick": [
        comment(1, "seed-sam", "Sam Patel", "The action is so clearly staged that you can follow every move without losing the momentum.", 2, ["seed-alex", "seed-jules"]),
        comment(2, "seed-alex", "Alex Rivera", "The lighting and color give the city its own personality throughout the movie.", 9, ["seed-maya"]),
        comment(3, "seed-jules", "Jules Park", "I like how the world-building comes through in small details instead of long explanations.", 18),
        comment(4, "seed-maya", "Maya Chen", "The choreography feels precise, but the movie still gives its lead an emotional reason to keep going.", 32, ["seed-nina"]),
        comment(5, "seed-nina", "Nina Brooks", "The soundtrack is a great match for the movie's stylish pace.", 47)
      ]
    };

    return threads[title].map(item => ({ ...item, movieId: movie.id }));
  }
};

if (typeof window !== "undefined") window.CinemaDiscussionSeeds = CinemaDiscussionSeeds;
if (typeof module !== "undefined" && module.exports) module.exports = CinemaDiscussionSeeds;
