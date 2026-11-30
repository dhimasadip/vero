package auth

import (
	"encoding/json"
	"slices"
	"testing"
)

func TestParseTrainingPreferences(t *testing.T) {
	p := NewProfile("Tester")
	legacy, _ := json.Marshal(p)
	if _, err := ParseProfile(legacy); err != nil {
		t.Fatalf("legacy profile was rejected: %v", err)
	}
	p.BodyFocus = "upper-body"
	p.TrainingWeekdays = []int{1, 3, 5}
	updated, _ := json.Marshal(p)
	saved, err := ParseProfile(updated)
	if err != nil || saved.BodyFocus != p.BodyFocus || !slices.Equal(saved.TrainingWeekdays, p.TrainingWeekdays) {
		t.Fatalf("training preferences did not round trip: %+v, %v", saved, err)
	}
	for _, invalid := range []struct {
		focus    string
		weekdays []int
	}{
		{"unknown", nil},
		{"core", []int{0}},
		{"core", []int{8}},
		{"core", []int{1, 1}},
		{"core", []int{1, 2, 3, 4}},
	} {
		p.BodyFocus, p.TrainingWeekdays = invalid.focus, invalid.weekdays
		raw, _ := json.Marshal(p)
		if _, err := ParseProfile(raw); err == nil {
			t.Fatalf("accepted invalid preferences: %+v", invalid)
		}
	}
}
