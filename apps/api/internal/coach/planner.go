package coach

import (
	"context"
	"encoding/json"
	"fmt"
	"slices"
	"strings"

	"vero/internal/auth"
	"vero/internal/exercise"
	"vero/internal/fault"
	"vero/internal/id"
	"vero/internal/program"
	"vero/internal/validate"
	"vero/internal/workout"
)

type planProposal struct {
	Title  string `json:"title"`
	Reason string `json:"reason"`
	Weeks  int    `json:"weeks"`
	Days   []struct {
		Title     string `json:"title"`
		Day       int    `json:"day"`
		Exercises []struct {
			ID   string `json:"id"`
			Sets int    `json:"sets"`
			Low  int    `json:"low"`
			High int    `json:"high"`
			Rest int    `json:"rest"`
		} `json:"exercises"`
	} `json:"days"`
}

func Draft(ctx context.Context, client Provider, p auth.Profile, exercises []exercise.Exercise, today, message string) (program.Program, string, error) {
	ctx, cancel := context.WithTimeout(ctx, coachTimeout)
	defer cancel()
	request := coachingRequest{Message: message, Profile: &trainingPreferences{
		Goal: p.Goal, Experience: p.Experience, Days: p.Days, Minutes: p.Minutes, Limitations: p.Limitations,
	}}
	if err := screenRequest(ctx, client, request); err != nil {
		return program.Program{}, "", err
	}

	type catalogItem struct {
		ID        string `json:"id"`
		Name      string `json:"name"`
		Equipment string `json:"equipment"`
	}
	allowed := make(map[string]exercise.Exercise, len(exercises))
	allowedList := make([]catalogItem, 0, len(exercises))
	limits := strings.ToLower(p.Limitations)
	for _, exercise := range exercises {
		if exercise.Archived || hasPromptOverride(exercise.ID) || hasPromptOverride(exercise.Name) || hasPromptOverride(exercise.Equipment) {
			continue
		}
		if len(p.Equipment) > 0 && !slices.Contains(p.Equipment, exercise.Equipment) {
			continue
		}
		if strings.Contains(limits, strings.ToLower(exercise.Name)) {
			continue
		}
		allowed[exercise.ID] = exercise
		allowedList = append(allowedList, catalogItem{exercise.ID, exercise.Name, exercise.Equipment})
	}
	if len(allowed) == 0 {
		return program.Program{}, "", fault.New(fault.Invalid, "Update available equipment and restrictions before drafting a plan")
	}
	input, _ := json.Marshal(struct {
		coachingRequest
		Exercises []catalogItem `json:"permittedExercises"`
	}{request, allowedList})
	const prompt = `You are Vero, a conservative training assistant. ` + generationPolicy + `
Return exactly JSON without markdown. Use this shape: {"title":"text","reason":"text","weeks":4,"days":[{"title":"text","day":1,"exercises":[{"id":"catalog id","sets":3,"low":8,"high":10,"rest":90}]}]}. Day is ISO weekday 1-7. Only use supplied IDs, respect restrictions, plan up to the supplied days per week, 1-6 exercises per day, 1-5 working sets, 3-20 reps, and 30-300 seconds rest. Use no load prescriptions. If known limitations preclude safe recommendations, return an empty days array. Do not diagnose or prescribe rehabilitation.`
	for attempt := 0; attempt < 2; attempt++ {
		raw, err := client.Reply(ctx, prompt, string(input))
		if err != nil {
			return program.Program{}, "", fault.New(fault.Unavailable, "The AI provider is unavailable. You can still build a manual plan.")
		}
		result, reason, err := validateProposal(raw, allowed, p, today)
		if err == nil {
			if hasPromptOverride(result.Name) || hasPromptOverride(reason) {
				return program.Program{}, "", fault.New(fault.BadGateway, responseBlocked)
			}
			for _, day := range result.Days {
				if hasPromptOverride(day.Name) {
					return program.Program{}, "", fault.New(fault.BadGateway, responseBlocked)
				}
			}
			if err := screenResponse(ctx, client, raw); err != nil {
				return program.Program{}, "", err
			}
			return result, reason, nil
		}
	}
	return program.Program{}, "", fault.New(fault.BadGateway, "The generated draft didn’t pass validation. Try again or build a manual plan.")
}

func validateProposal(raw string, allowed map[string]exercise.Exercise, p auth.Profile, today string) (program.Program, string, error) {
	var proposal planProposal
	decoder := json.NewDecoder(strings.NewReader(raw))
	decoder.DisallowUnknownFields()
	invalid := fmt.Errorf("invalid plan proposal")
	if decoder.Decode(&proposal) != nil || !json.Valid([]byte(raw)) || strings.TrimSpace(proposal.Title) == "" || len(proposal.Title) > 80 || len(proposal.Reason) > 700 || proposal.Weeks < 1 || proposal.Weeks > 16 || len(proposal.Days) == 0 || len(proposal.Days) > max(1, p.Days) {
		return program.Program{}, "", invalid
	}
	plan := program.Program{ID: id.New(), Name: proposal.Title, Weeks: proposal.Weeks, Start: today, Days: []program.PlanDay{}}
	usedDays := map[int]bool{}
	for _, day := range proposal.Days {
		if day.Day < 1 || day.Day > 7 || usedDays[day.Day] || len(day.Exercises) < 1 || len(day.Exercises) > 6 || len(day.Title) > 80 || strings.TrimSpace(day.Title) == "" {
			return program.Program{}, "", invalid
		}
		usedDays[day.Day] = true
		slot := program.PlanDay{ID: id.New()[:12], Name: day.Title, Weekday: day.Day, Minutes: p.Minutes, Movements: []workout.Movement{}}
		seen := map[string]bool{}
		for _, m := range day.Exercises {
			exercise, valid := allowed[m.ID]
			if !valid || seen[m.ID] || m.Sets < 1 || m.Sets > 5 || m.Low < 3 || m.High < m.Low || m.High > 20 || m.Rest < 30 || m.Rest > 300 {
				return program.Program{}, "", invalid
			}
			seen[m.ID] = true
			slot.Movements = append(slot.Movements, workout.Movement{ID: id.New(), Exercise: exercise, Target: m.Sets, Low: m.Low, High: m.High, Rest: m.Rest, Sets: []workout.Set{}})
		}
		plan.Days = append(plan.Days, slot)
	}
	return plan, validate.Trim(proposal.Reason, 600), nil
}
