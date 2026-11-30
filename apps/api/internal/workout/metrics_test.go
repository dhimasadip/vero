package workout

import (
	"testing"
	"time"

	"vero/internal/exercise"
)

func TestWorkloadExcludesIncompleteAndWarmup(t *testing.T) {
	bench, _ := exercise.Lookup("bench")
	incline, _ := exercise.Lookup("incline")
	assist, _ := exercise.Lookup("assist")
	w := Workout{BodyKg: 80, Status: "complete", Started: 1000, Ended: 1801000, Movements: []Movement{
		{Exercise: bench, Target: 4, Sets: []Set{
			{Kg: 30, Reps: 10, Type: "warm-up", Done: true},
			{Kg: 55, Reps: 8, Type: "working", Done: true},
			{Kg: 55, Reps: 8, Type: "drop", Done: true},
			{Kg: 30, Reps: 5, Type: "failure", Done: false},
		}},
		{Exercise: incline, Target: 1, Sets: []Set{{Kg: 18, Reps: 10, Type: "working", Done: true}}},
		{Exercise: assist, Target: 1, Sets: []Set{{Kg: 25, Reps: 7, Type: "working", Done: true}}},
	}}
	m := Calculate(w, false, time.Now())
	if m.Sets != 4 || m.Mapped != 4 || m.Volume != 1240 || m.WarmupVolume != 300 {
		t.Fatalf("unexpected workload: %+v", m)
	}
	if m.Muscles["chest"].Direct != 3 || m.Muscles["triceps"].Secondary != 3 || m.Muscles["lats"].Direct != 1 {
		t.Fatalf("unexpected mapping: %+v", m.Muscles)
	}
	if *m.Calories != 105 || *m.GrossCalories != 147 || m.Minutes != 30 {
		t.Fatalf("unexpected energy: %+v", m)
	}
	if m.Records["bench"].E1RM != 69.7 || m.Records["assist"].E1RM != 0 {
		t.Fatalf("unexpected strength: %+v", m.Records)
	}
	if got := Calculate(w, true, time.Now()).Muscles["chest"].Direct; got != 5 {
		t.Fatalf("planned chest sets = %d", got)
	}
	w.Movements[0].Sets[1].Done = false
	if got := Calculate(w, false, time.Now()).Muscles["chest"].Direct; got != 2 {
		t.Fatalf("after undo chest sets = %d", got)
	}
}
