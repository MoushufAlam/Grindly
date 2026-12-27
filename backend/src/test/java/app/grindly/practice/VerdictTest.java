package app.grindly.practice;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class VerdictTest {
    @ParameterizedTest
    @CsvSource({"0,3,DIDNT", "1,3,PARTLY", "2,3,KNEW", "3,3,KNEW", "1,2,PARTLY", "2,2,KNEW", "2,4,PARTLY", "3,4,KNEW", "1,1,KNEW", "0,1,DIDNT"})
    void mostOfThePointsIsKnowingIt(int covered, int total, Attempt.Rating expected) {
        assertThat(SessionService.verdict(covered, total)).isEqualTo(expected);
    }
}
