package app.grindly.practice;

import static org.assertj.core.api.Assertions.assertThat;

import app.grindly.content.Question.Difficulty;
import app.grindly.practice.Attempt.Rating;
import org.junit.jupiter.api.Test;

class LadderTest {
    private static int play(int level, Rating... ratings) {
        var place = new Ladder.Place(level, 0);
        for (Rating rating : ratings) {
            place = Ladder.after(place, rating, false);
        }
        return place.level();
    }

    @Test
    void climbingTakesThreeInARowAndFallingTakesTwo() {
        assertThat(play(2, Rating.KNEW, Rating.KNEW)).isEqualTo(2);
        assertThat(play(2, Rating.KNEW, Rating.KNEW, Rating.KNEW)).isEqualTo(3);
        assertThat(play(3, Rating.DIDNT, Rating.DIDNT)).isEqualTo(2);
    }

    @Test
    void mixedAnswersStayPut() {
        assertThat(play(3, Rating.KNEW, Rating.DIDNT, Rating.KNEW, Rating.DIDNT)).isEqualTo(3);
        assertThat(play(3, Rating.KNEW, Rating.KNEW, Rating.PARTLY, Rating.KNEW)).isEqualTo(3);
    }

    @Test
    void aFollowUpNeverLiftsALevelItOnlyMakesUpForAMiss() {
        var nearly = new Ladder.Place(3, 2);
        assertThat(Ladder.after(nearly, Rating.KNEW, true)).isEqualTo(nearly);
        assertThat(Ladder.after(nearly, Rating.DIDNT, true)).isEqualTo(nearly);
        assertThat(Ladder.after(new Ladder.Place(2, -1), Rating.KNEW, true)).isEqualTo(new Ladder.Place(2, 0));
    }

    @Test
    void neverLeavesTheLadder() {
        assertThat(play(5, Rating.KNEW, Rating.KNEW, Rating.KNEW)).isEqualTo(5);
        assertThat(play(1, Rating.DIDNT, Rating.DIDNT)).isEqualTo(1);
    }

    @Test
    void everyLevelCanFallBackToEveryDifficulty() {
        for (int level = Ladder.LOWEST; level <= Ladder.HIGHEST; level++) {
            for (int number = 0; number < 2; number++) {
                assertThat(Ladder.difficulties(level, number)).containsExactlyInAnyOrder(Difficulty.values());
            }
        }
    }
}
