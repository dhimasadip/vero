package social

import (
	"strings"
	"time"

	"vero/internal/workout"
)

type Person struct {
	ID        string `json:"id"`
	Handle    string `json:"handle"`
	Name      string `json:"name"`
	Following bool   `json:"following"`
}

type Summary struct {
	Name          string `json:"name"`
	Day           string `json:"day"`
	Minutes       int    `json:"minutes"`
	CompletedSets int    `json:"completedSets"`
}

func Summarize(w workout.Workout) Summary {
	summary := Summary{Name: w.Name, Day: w.Day, Minutes: w.Metrics.Minutes}
	for _, movement := range w.Movements {
		for _, set := range movement.Sets {
			if set.Done {
				summary.CompletedSets++
			}
		}
	}
	return summary
}

type Reaction struct {
	LikeCount int  `json:"likeCount"`
	Liked     bool `json:"liked"`
}

type Post struct {
	ID        string    `json:"id"`
	Author    Person    `json:"author"`
	Workout   Summary   `json:"workout"`
	Caption   string    `json:"caption"`
	CreatedAt time.Time `json:"createdAt"`
	Reaction
}

type Share struct {
	Handle   string  `json:"handle"`
	Workout  Summary `json:"workout"`
	Revision int     `json:"revision"`
	Post     *Post   `json:"post"`
}

func NormalizeHandle(raw string) string {
	return strings.ToLower(strings.TrimPrefix(strings.TrimSpace(raw), "@"))
}

func ValidHandle(handle string) bool {
	if len(handle) < 3 || len(handle) > 24 {
		return false
	}
	for _, c := range handle {
		if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '_') {
			return false
		}
	}
	return true
}
