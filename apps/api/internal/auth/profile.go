package auth

import (
	"encoding/json"
	"slices"
	"time"

	"vero/internal/fault"
	"vero/internal/validate"
)

type Profile struct {
	Name             string   `json:"name"`
	Unit             string   `json:"unit"`
	Theme            string   `json:"theme"`
	Goal             string   `json:"goal"`
	Experience       string   `json:"experience"`
	Timezone         string   `json:"timezone"`
	Weight           float64  `json:"weight"`
	Height           float64  `json:"height"`
	Age              int      `json:"age"`
	Days             int      `json:"days"`
	Minutes          int      `json:"minutes"`
	BodyFocus        string   `json:"bodyFocus,omitempty"`
	TrainingWeekdays []int    `json:"trainingWeekdays,omitempty"`
	Equipment        []string `json:"equipment"`
	Limitations      string   `json:"limitations"`
	Onboarded        bool     `json:"onboarded"`
	AIConsent        bool     `json:"aiConsent"`
}

func NewProfile(name string) Profile {
	return Profile{Name: name, Unit: "kg", Theme: "dark", Goal: "Build strength", Experience: "Beginner", Timezone: "Asia/Jakarta", Days: 3, Minutes: 45, Equipment: []string{}}
}

func ParseProfile(raw json.RawMessage) (Profile, error) {
	var p Profile
	if json.Unmarshal(raw, &p) != nil || validate.Trim(p.Name, 60) == "" || len([]rune(p.Name)) > 60 || !slices.Contains([]string{"kg", "lb"}, p.Unit) || !slices.Contains([]string{"light", "dark", "system"}, p.Theme) || p.Age != 0 && (p.Age < 18 || p.Age > 120) || p.Weight < 0 || p.Weight > 650 || p.Height < 0 || p.Height > 275 || p.Days < 1 || p.Days > 7 || p.Minutes < 10 || p.Minutes > 180 || len(p.Limitations) > 600 || len(p.Equipment) > 12 || len(p.Goal) > 80 || len(p.Experience) > 30 {
		return p, fault.New(fault.Invalid, "Check your profile fields")
	}
	if p.BodyFocus != "" && !slices.Contains([]string{"full-body", "upper-body", "lower-body", "core"}, p.BodyFocus) {
		return p, fault.New(fault.Invalid, "Choose a valid training focus")
	}
	if len(p.TrainingWeekdays) > p.Days {
		return p, fault.New(fault.Invalid, "Choose no more preferred weekdays than training days per week")
	}
	var weekdays [8]bool
	for _, day := range p.TrainingWeekdays {
		if day < 1 || day > 7 || weekdays[day] {
			return p, fault.New(fault.Invalid, "Choose distinct training weekdays")
		}
		weekdays[day] = true
	}
	if _, e := time.LoadLocation(p.Timezone); e != nil || p.Timezone == "" {
		return p, fault.New(fault.Invalid, "Enter a valid time zone, such as Asia/Jakarta")
	}
	return p, nil
}
