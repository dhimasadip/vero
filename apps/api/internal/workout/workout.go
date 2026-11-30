package workout

import (
	"vero/internal/exercise"
	"vero/internal/fitness"
)

type Set struct {
	ID      string  `json:"id"`
	Kg      float64 `json:"kg"`
	Reps    int     `json:"reps"`
	Seconds int     `json:"seconds"`
	Type    string  `json:"type"`
	RPE     float64 `json:"rpe,omitempty"`
	RIR     *int    `json:"rir,omitempty"`
	Notes   string  `json:"notes,omitempty"`
	Done    bool    `json:"done"`
	DoneAt  int64   `json:"doneAt,omitempty"`
}
type Movement struct {
	ID       string            `json:"id"`
	Exercise exercise.Exercise `json:"exercise"`
	Target   int               `json:"target"`
	Low      int               `json:"low"`
	High     int               `json:"high"`
	Kg       float64           `json:"kg"`
	Rest     int               `json:"rest"`
	Group    string            `json:"group,omitempty"`
	Sets     []Set             `json:"sets"`
}
type Workout struct {
	ID             string          `json:"id"`
	Name           string          `json:"name"`
	Day            string          `json:"day"`
	Status         string          `json:"status"`
	Occurrence     string          `json:"occurrence,omitempty"`
	ProgramVersion int             `json:"programVersion,omitempty"`
	Started        int64           `json:"started"`
	Paused         int64           `json:"paused,omitempty"`
	PausedTotal    int64           `json:"pausedTotal,omitempty"`
	Ended          int64           `json:"ended,omitempty"`
	RestEnd        int64           `json:"restEnd,omitempty"`
	Notes          string          `json:"notes,omitempty"`
	Revision       int             `json:"revision"`
	Movements      []Movement      `json:"movements"`
	BodyKg         float64         `json:"bodyKg,omitempty"`
	Metrics        fitness.Metrics `json:"metrics"`
}
