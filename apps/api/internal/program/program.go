package program

import (
	"vero/internal/exercise"
	"vero/internal/workout"
)

type PlanDay struct {
	ID        string             `json:"id"`
	Name      string             `json:"name"`
	Weekday   int                `json:"weekday"`
	Minutes   int                `json:"minutes"`
	Movements []workout.Movement `json:"movements"`
}
type Program struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Weeks     int       `json:"weeks"`
	Start     string    `json:"start"`
	Effective string    `json:"effective,omitempty"`
	Until     string    `json:"until,omitempty"`
	Active    bool      `json:"active"`
	Revision  int       `json:"revision"`
	Days      []PlanDay `json:"days"`
}

func planMove(id string, n, reps int, kg float64) workout.Movement {
	item, _ := exercise.Lookup(id)
	return workout.Movement{ID: id, Exercise: item, Target: n, Low: reps, High: reps + 2, Kg: kg, Rest: 90, Sets: []workout.Set{}}
}

var StarterDays = []PlanDay{
	{ID: "upper", Name: "Upper Body Strength", Weekday: 1, Minutes: 50, Movements: []workout.Movement{planMove("bench", 3, 8, 55), planMove("cable-row", 3, 10, 45), planMove("db-press", 3, 8, 18), planMove("pulldown", 3, 10, 45), planMove("curl", 2, 12, 10)}},
	{ID: "lower", Name: "Lower Body Strength", Weekday: 3, Minutes: 45, Movements: []workout.Movement{planMove("squat", 3, 8, 65), planMove("rdl", 3, 8, 50), planMove("leg-press", 3, 10, 90), planMove("calf", 3, 12, 20)}},
	{ID: "push", Name: "Push & Pull", Weekday: 6, Minutes: 45, Movements: []workout.Movement{planMove("bench", 3, 8, 55), planMove("cable-row", 3, 10, 45), planMove("db-press", 3, 8, 18), planMove("pulldown", 3, 10, 45), planMove("lateral", 2, 12, 8)}},
}
