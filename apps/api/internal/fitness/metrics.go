package fitness

import (
	"math"
)

type MuscleCount struct {
	Direct    int            `json:"direct"`
	Secondary int            `json:"secondary"`
	Exercises map[string]int `json:"exercises"`
}
type Record struct {
	ExerciseID string  `json:"exerciseId"`
	Name       string  `json:"name"`
	Kg         float64 `json:"kg"`
	Reps       int     `json:"reps"`
	E1RM       float64 `json:"e1rm"`
}
type Metrics struct {
	Version       string                  `json:"version"`
	Sets          int                     `json:"sets"`
	Completed     int                     `json:"completed"`
	Volume        float64                 `json:"volume"`
	WarmupVolume  float64                 `json:"warmupVolume"`
	Minutes       int                     `json:"minutes"`
	Calories      *int                    `json:"calories"`
	GrossCalories *int                    `json:"grossCalories"`
	Mapped        int                     `json:"mapped"`
	Muscles       map[string]*MuscleCount `json:"muscles"`
	Records       map[string]Record       `json:"records"`
}

func EstimatedOneRepMax(kg float64, reps int) float64 {
	if reps < 1 || reps > 10 {
		return 0
	}
	if reps > 1 {
		kg *= 1 + float64(reps)/30
	}
	return math.Round(kg*10) / 10
}

func StrengthCalories(bodyKg, minutes float64) (active, gross int) {
	const strengthMET = 3.5
	active = int(math.Round((strengthMET - 1) * 3.5 * bodyKg / 200 * minutes))
	gross = int(math.Round(strengthMET * 3.5 * bodyKg / 200 * minutes))
	return active, gross
}
