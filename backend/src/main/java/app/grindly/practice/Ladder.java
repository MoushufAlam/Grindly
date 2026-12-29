package app.grindly.practice;

import app.grindly.content.Question.Difficulty;
import java.util.List;

/**
 * The five levels of a timed viva, and when to move between them. Three main questions known in a row go up
 * one level, two poor ones go down. A follow-up can only make up for a miss: it never lifts a level by itself,
 * and missing the deeper part of a question they knew costs nothing.
 * Plain rules, not AI, so it is fair, free and the same for everyone.
 */
final class Ladder {
    static final int LOWEST = 1;
    static final int HIGHEST = 5;
    private static final int UP = 3;
    private static final int DOWN = 2;

    private Ladder() {}

    record Place(int level, int streak) {}

    static Place after(Place now, Attempt.Rating rating, boolean followUp) {
        int streak = followUp ? now.streak() + (rating == Attempt.Rating.KNEW && now.streak() < 0 ? 1 : 0) : switch (rating) {
            case KNEW -> Math.max(now.streak(), 0) + 1;
            case DIDNT -> Math.min(now.streak(), 0) - 1;
            case PARTLY -> 0;
        };
        if (streak >= UP) {
            return new Place(Math.min(now.level() + 1, HIGHEST), 0);
        }
        if (streak <= -DOWN) {
            return new Place(Math.max(now.level() - 1, LOWEST), 0);
        }
        return new Place(now.level(), streak);
    }

    /** How many follow-ups in a row one question may get. */
    static int digs(int level) {
        return switch (level) {
            case 4 -> 2;
            case 5 -> 3;
            default -> 1;
        };
    }

    /** Which difficulty to look for first. Levels between two difficulties take turns, by question number. */
    static List<Difficulty> difficulties(int level, int questionNumber) {
        boolean odd = questionNumber % 2 == 1;
        return switch (level) {
            case 1 -> List.of(Difficulty.EASY, Difficulty.MEDIUM, Difficulty.HARD);
            case 2 -> odd ? List.of(Difficulty.MEDIUM, Difficulty.EASY, Difficulty.HARD)
                    : List.of(Difficulty.EASY, Difficulty.MEDIUM, Difficulty.HARD);
            case 3 -> List.of(Difficulty.MEDIUM, Difficulty.HARD, Difficulty.EASY);
            case 4 -> odd ? List.of(Difficulty.MEDIUM, Difficulty.HARD, Difficulty.EASY)
                    : List.of(Difficulty.HARD, Difficulty.MEDIUM, Difficulty.EASY);
            default -> List.of(Difficulty.HARD, Difficulty.MEDIUM, Difficulty.EASY);
        };
    }
}
