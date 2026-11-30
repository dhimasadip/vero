package program

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"vero/internal/exercise"
	"vero/internal/fault"
	"vero/internal/id"
	"vero/internal/validate"
	"vero/internal/workout"
)

type Catalog interface {
	Exercise(ctx context.Context, userID, id string) (exercise.Exercise, error)
}
type WriteStore interface {
	Catalog
	DeactivateOtherPrograms(ctx context.Context, userID, activeID, today string) error
	SaveProgramVersion(ctx context.Context, userID, id string, previous Program) error
}

func Update(ctx context.Context, store WriteStore, userID, timezone, idValue string, revision int, raw, prior json.RawMessage) (Program, error) {
	var v Program
	if json.Unmarshal(raw, &v) != nil || validate.Trim(v.Name, 80) == "" || len(v.Name) > 160 || v.Weeks < 1 || v.Weeks > 52 || !validate.Date(v.Start) || len(v.Days) > 7 {
		return Program{}, fault.New(fault.Invalid, "Set a program name, dates, and valid training days")
	}
	v.ID, v.Revision = idValue, revision+1
	v.Effective, v.Until = "", ""
	weekdays := map[int]bool{}
	for index, d := range v.Days {
		if !id.Valid(d.ID) || weekdays[d.Weekday] || d.Weekday < 1 || d.Weekday > 7 || validate.Trim(d.Name, 80) == "" || d.Minutes < 10 || d.Minutes > 180 {
			return Program{}, fault.New(fault.Invalid, "Training days must use distinct weekdays")
		}
		weekdays[d.Weekday] = true
		if e := workout.ValidateMovements(d.Movements); e != nil {
			return Program{}, fault.New(fault.Invalid, e.Error())
		}
		for i, m := range d.Movements {
			item, err := store.Exercise(ctx, userID, m.Exercise.ID)
			if err != nil {
				return Program{}, err
			}
			v.Days[index].Movements[i].Exercise = item
			v.Days[index].Movements[i].Sets = []workout.Set{}
		}
	}
	today := validate.DateAt(time.Now(), timezone)
	if v.Active {
		if revision == 0 && v.Start < today {
			v.Start = today
		}
		if e := store.DeactivateOtherPrograms(ctx, userID, v.ID, today); e != nil {
			return Program{}, e
		}
	}
	if len(prior) > 0 {
		var previous Program
		if e := json.Unmarshal(prior, &previous); e != nil {
			return Program{}, e
		}
		if previous.Active {
			tomorrow, _ := time.Parse(time.DateOnly, today)
			cutoff := tomorrow.AddDate(0, 0, 1).Format(time.DateOnly)
			previous.Until = cutoff
			if e := store.SaveProgramVersion(ctx, userID, fmt.Sprintf("%s-%d", previous.ID, previous.Revision), previous); e != nil {
				return Program{}, e
			}
			v.Effective = cutoff
		}
	}
	return v, nil
}

func UpdateTemplate(ctx context.Context, store Catalog, userID, idValue string, raw json.RawMessage) (PlanDay, error) {
	var d PlanDay
	if json.Unmarshal(raw, &d) != nil || validate.Trim(d.Name, 80) == "" || len(d.Name) > 160 || d.Minutes < 10 || d.Minutes > 180 {
		return PlanDay{}, fault.New(fault.Invalid, "Invalid template")
	}
	d.ID = idValue
	if e := workout.ValidateMovements(d.Movements); e != nil {
		return PlanDay{}, fault.New(fault.Invalid, e.Error())
	}
	for i, m := range d.Movements {
		item, err := store.Exercise(ctx, userID, m.Exercise.ID)
		if err != nil {
			return PlanDay{}, err
		}
		d.Movements[i].Exercise = item
		d.Movements[i].Sets = []workout.Set{}
	}
	return d, nil
}
