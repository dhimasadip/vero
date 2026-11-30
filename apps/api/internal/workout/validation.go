package workout

import (
	"fmt"
	"slices"

	"vero/internal/id"
)

func ValidateMovements(moves []Movement) error {
	if len(moves) > 35 {
		return fmt.Errorf("a workout can contain up to 35 exercises")
	}
	ids := map[string]bool{}
	for _, m := range moves {
		if !id.Valid(m.ID) || ids[m.ID] || !id.Valid(m.Exercise.ID) || m.Target < 1 || m.Target > 30 || m.Low < 1 || m.High < m.Low || m.High > 999 || m.Kg < 0 || m.Kg > 2000 || m.Rest < 0 || m.Rest > 1800 || len(m.Sets) > 40 {
			return fmt.Errorf("invalid exercise or targets")
		}
		ids[m.ID] = true
		for _, s := range m.Sets {
			if !id.Valid(s.ID) || ids[s.ID] || s.Kg < 0 || s.Kg > 2000 || s.Reps < 0 || s.Reps > 999 || s.Seconds < 0 || s.Seconds > 86400 || s.RPE < 0 || s.RPE > 10 || s.RIR != nil && (*s.RIR < 0 || *s.RIR > 10) || len(s.Notes) > 400 || !slices.Contains([]string{"working", "warm-up", "drop", "failure"}, s.Type) {
				return fmt.Errorf("invalid set values")
			}
			if s.Done && (m.Exercise.Load == "time" && s.Seconds == 0 || m.Exercise.Load != "time" && s.Reps == 0) {
				return fmt.Errorf("completed sets need reps or duration")
			}
			ids[s.ID] = true
		}
	}
	return nil
}
