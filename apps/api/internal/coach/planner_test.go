package coach

import (
	"strings"
	"testing"

	"vero/internal/auth"
	"vero/internal/exercise"
)

func TestGeneratedProgramValidation(t *testing.T) {
	bench, _ := exercise.Lookup("bench")
	allowed := map[string]exercise.Exercise{"bench": bench}
	p := auth.NewProfile("Tester")
	good := `{"title":"Foundation","reason":"Start with manageable sets","weeks":4,"days":[{"title":"Press","day":1,"exercises":[{"id":"bench","sets":3,"low":6,"high":8,"rest":100}]}]}`
	result, _, err := validateProposal(good, allowed, p, "2026-11-28")
	if err != nil || result.Active || result.Days[0].Movements[0].Exercise.ID != "bench" || result.Days[0].Movements[0].Kg != 0 {
		t.Fatalf("bad proposal %v %v", result, err)
	}
	for _, bad := range []string{
		strings.ReplaceAll(good, "bench", "unknown"),
		strings.ReplaceAll(good, `"rest":100`, `"rest":100,"load":55`),
		strings.ReplaceAll(good, `"high":8`, `"high":4`),
	} {
		if _, _, err = validateProposal(bad, allowed, p, "2026-11-28"); err == nil {
			t.Fatal("invalid proposal accepted")
		}
	}
}
