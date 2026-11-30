package wellness

import (
	"encoding/json"

	"vero/internal/exercise"
	"vero/internal/fault"
	"vero/internal/validate"
)

type CheckIn struct {
	Sleep      *float64       `json:"sleep,omitempty"`
	Quality    *int           `json:"quality,omitempty"`
	Energy     *int           `json:"energy,omitempty"`
	Fatigue    *int           `json:"fatigue,omitempty"`
	Stress     *int           `json:"stress,omitempty"`
	Motivation *int           `json:"motivation,omitempty"`
	Soreness   map[string]int `json:"soreness,omitempty"`
	Pain       bool           `json:"pain,omitempty"`
	Notes      string         `json:"notes,omitempty"`
}
type Measurement struct {
	Weight           *float64 `json:"weight,omitempty"`
	Waist            *float64 `json:"waist,omitempty"`
	Chest            *float64 `json:"chest,omitempty"`
	Shoulders        *float64 `json:"shoulders,omitempty"`
	Arms             *float64 `json:"arms,omitempty"`
	Forearms         *float64 `json:"forearms,omitempty"`
	Hips             *float64 `json:"hips,omitempty"`
	Thighs           *float64 `json:"thighs,omitempty"`
	Calves           *float64 `json:"calves,omitempty"`
	BodyFat          *float64 `json:"bodyFat,omitempty"`
	BodyFatEstimated bool     `json:"bodyFatEstimated,omitempty"`
}
type Cardio struct {
	Name      string  `json:"name"`
	Day       string  `json:"day"`
	Minutes   float64 `json:"minutes"`
	Distance  float64 `json:"distance"`
	Intensity string  `json:"intensity"`
	Notes     string  `json:"notes"`
}

func ParseCheckIn(day string, raw json.RawMessage) (CheckIn, error) {
	var v CheckIn
	if !validate.Date(day) || json.Unmarshal(raw, &v) != nil || v.Sleep != nil && (*v.Sleep < 0 || *v.Sleep > 24) || len(v.Notes) > 2000 {
		return CheckIn{}, fault.New(fault.Invalid, "Check the sleep and check-in values")
	}
	for _, i := range []*int{v.Quality, v.Energy, v.Fatigue, v.Stress, v.Motivation} {
		if i != nil && (*i < 1 || *i > 5) {
			return CheckIn{}, fault.New(fault.Invalid, "Use a rating from 1 to 5")
		}
	}
	for id, i := range v.Soreness {
		if !exercise.KnownMuscle(id) || i < 0 || i > 3 {
			return CheckIn{}, fault.New(fault.Invalid, "Invalid soreness entry")
		}
	}
	return v, nil
}

func ParseMeasurement(day string, raw json.RawMessage) (Measurement, error) {
	var v Measurement
	if !validate.Date(day) || json.Unmarshal(raw, &v) != nil {
		return Measurement{}, fault.New(fault.Invalid, "Invalid measurement")
	}
	for _, f := range []*float64{v.Weight, v.Waist, v.Chest, v.Shoulders, v.Arms, v.Forearms, v.Hips, v.Thighs, v.Calves, v.BodyFat} {
		if f != nil && (*f <= 0 || *f > 650) {
			return Measurement{}, fault.New(fault.Invalid, "Invalid measurement value")
		}
	}
	if v.BodyFat != nil && *v.BodyFat > 100 {
		return Measurement{}, fault.New(fault.Invalid, "Body fat percentage must be below 100")
	}
	return v, nil
}

func ParseCardio(raw json.RawMessage) (Cardio, error) {
	var v Cardio
	if json.Unmarshal(raw, &v) != nil || !validate.Date(v.Day) || validate.Trim(v.Name, 80) == "" || v.Minutes <= 0 || v.Minutes > 1440 || v.Distance < 0 || v.Distance > 1000 || len(v.Notes) > 2000 {
		return Cardio{}, fault.New(fault.Invalid, "Invalid cardio activity")
	}
	return v, nil
}
