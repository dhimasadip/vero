package workout

import (
	"math"
	"slices"
	"time"

	"vero/internal/fitness"
)

func Calculate(w Workout, planned bool, now time.Time) fitness.Metrics {
	m := fitness.Metrics{Version: "1.0", Muscles: map[string]*fitness.MuscleCount{}, Records: map[string]fitness.Record{}}
	end := w.Ended
	if end == 0 {
		end = w.Paused
	}
	if end == 0 {
		end = now.UnixMilli()
	}
	elapsed := max(0, end-w.Started-w.PausedTotal)
	if w.Started > 0 {
		m.Minutes = int(math.Round(float64(elapsed) / 60000))
	}
	for _, move := range w.Movements {
		e := move.Exercise
		repsSets := 0
		if planned {
			repsSets = move.Target
		} else {
			for _, s := range move.Sets {
				if !s.Done {
					continue
				}
				volume := 0.0
				switch e.Load {
				case "total", "added":
					volume = s.Kg * float64(s.Reps)
				case "per-hand":
					volume = 2 * s.Kg * float64(s.Reps)
				}
				if s.Type == "warm-up" {
					m.WarmupVolume += volume
					continue
				}
				m.Volume += volume
				repsSets++
				if volume == 0 {
					continue
				}
				best := m.Records[e.ID]
				best.ExerciseID, best.Name = e.ID, e.Name
				if s.Kg > best.Kg || s.Kg == best.Kg && s.Reps > best.Reps {
					best.Kg, best.Reps = s.Kg, s.Reps
				}
				best.E1RM = max(best.E1RM, fitness.EstimatedOneRepMax(s.Kg, s.Reps))
				m.Records[e.ID] = best
			}
		}
		if repsSets == 0 {
			continue
		}
		m.Completed++
		m.Sets += repsSets
		if len(e.Primary)+len(e.Secondary) > 0 {
			m.Mapped += repsSets
		}
		visited := make(map[string]bool, len(e.Primary)+len(e.Secondary))
		for _, targets := range [][]string{e.Primary, e.Secondary} {
			for _, id := range targets {
				if visited[id] {
					continue
				}
				visited[id] = true
				count := m.Muscles[id]
				if count == nil {
					count = &fitness.MuscleCount{Exercises: map[string]int{}}
					m.Muscles[id] = count
				}
				if slices.Contains(e.Primary, id) {
					count.Direct += repsSets
				} else {
					count.Secondary += repsSets
				}
				count.Exercises[e.Name] += repsSets
			}
		}
	}
	if !planned && w.Status == "complete" && w.BodyKg > 0 && elapsed > 0 {
		minutes := float64(elapsed) / 60000
		net, gross := fitness.StrengthCalories(w.BodyKg, minutes)
		m.Calories, m.GrossCalories = &net, &gross
	}
	return m
}
