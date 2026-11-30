package exercise

import (
	"slices"
	"strings"
)

type Exercise struct {
	ID        string   `json:"id"`
	Name      string   `json:"name"`
	Equipment string   `json:"equipment"`
	Pattern   string   `json:"pattern"`
	Load      string   `json:"load"`
	Primary   []string `json:"primary"`
	Secondary []string `json:"secondary"`
	Aliases   string   `json:"aliases"`
	Cue       string   `json:"cue"`
	Archived  bool     `json:"archived,omitempty"`
}

var Muscles = strings.Fields("chest front-delts side-delts rear-delts biceps triceps forearms traps lats erectors abs obliques glutes quads hamstrings calves")

var builtin = []Exercise{
	{"bench", "Barbell Bench Press", "Barbell", "Horizontal push", "total", []string{"chest"}, []string{"front-delts", "triceps"}, "flat press chest bench", "Plant your feet, brace, and lower the bar under control toward your chest.", false},
	{"cable-row", "Seated Cable Row", "Cable", "Horizontal pull", "total", []string{"lats", "traps"}, []string{"biceps", "rear-delts", "forearms"}, "row seated back", "Keep a steady torso and draw your elbows behind you without shrugging.", false},
	{"db-press", "Dumbbell Shoulder Press", "Dumbbell", "Vertical push", "per-hand", []string{"front-delts", "side-delts"}, []string{"triceps"}, "overhead military press", "Brace your rib cage and press both dumbbells smoothly overhead.", false},
	{"pulldown", "Lat Pulldown", "Cable", "Vertical pull", "total", []string{"lats"}, []string{"biceps", "forearms", "traps"}, "lat pull down", "Pull your elbows toward your ribs and return the bar slowly.", false},
	{"curl", "Dumbbell Curl", "Dumbbell", "Elbow flexion", "per-hand", []string{"biceps"}, []string{"forearms"}, "bicep arm curl", "Keep your upper arms still and lower each rep with control.", false},
	{"squat", "Barbell Back Squat", "Barbell", "Squat", "total", []string{"quads", "glutes"}, []string{"erectors", "abs", "hamstrings"}, "back squat legs", "Brace your torso and sit down between your hips while keeping your feet grounded.", false},
	{"rdl", "Romanian Deadlift", "Barbell", "Hinge", "total", []string{"hamstrings", "glutes"}, []string{"erectors", "forearms"}, "rdl posterior chain", "Keep the bar close and push the hips back with soft knees.", false},
	{"leg-press", "Leg Press", "Machine", "Squat", "total", []string{"quads", "glutes"}, []string{"hamstrings"}, "machine squat sled", "Keep your back supported and press smoothly through your feet.", false},
	{"calf", "Standing Calf Raise", "Dumbbell", "Ankle extension", "per-hand", []string{"calves"}, []string{}, "calf heel", "Use a controlled rise and pause briefly at the top.", false},
	{"lateral", "Dumbbell Lateral Raise", "Dumbbell", "Shoulder abduction", "per-hand", []string{"side-delts"}, []string{"traps"}, "lateral side raise", "Raise your arms with soft elbows and avoid swinging.", false},
	{"incline", "Incline Dumbbell Press", "Dumbbell", "Horizontal push", "per-hand", []string{"chest"}, []string{"front-delts", "triceps"}, "incline chest press", "Set a shallow incline and press with even control.", false},
	{"deadlift", "Conventional Deadlift", "Barbell", "Hinge", "total", []string{"glutes", "hamstrings", "erectors"}, []string{"quads", "traps", "forearms"}, "dead lift barbell", "Brace before pushing through the floor and keep the bar close.", false},
	{"pushup", "Push-up", "Bodyweight", "Horizontal push", "bodyweight", []string{"chest"}, []string{"triceps", "front-delts", "abs"}, "push up press", "Keep shoulders and hips moving together.", false},
	{"pullup", "Pull-up", "Bodyweight", "Vertical pull", "added", []string{"lats"}, []string{"biceps", "forearms", "traps"}, "pull up chinup", "Start from a controlled hang and pull the elbows down.", false},
	{"assist", "Assisted Pull-up", "Machine", "Vertical pull", "assisted", []string{"lats"}, []string{"biceps", "forearms"}, "assist assisted pull up", "Record the assistance and control the lowering phase.", false},
	{"plank", "Forearm Plank", "Bodyweight", "Core stability", "time", []string{"abs", "obliques"}, []string{"glutes"}, "core duration plank", "Brace and breathe with your shoulders, hips, and heels aligned.", false},
	{"leg-curl", "Seated Leg Curl", "Machine", "Knee flexion", "total", []string{"hamstrings"}, []string{"calves"}, "leg hamstring curl machine", "Keep your hips against the seat and control the return.", false},
	{"rear-fly", "Dumbbell Rear Delt Fly", "Dumbbell", "Horizontal pull", "per-hand", []string{"rear-delts"}, []string{"traps"}, "reverse fly deltoid", "Keep your chest steady and sweep your arms outward.", false},
	{"overhead", "Barbell Overhead Press", "Barbell", "Vertical push", "total", []string{"front-delts", "side-delts"}, []string{"triceps", "abs"}, "military press shoulder", "Brace before pressing the bar vertically overhead.", false},
	{"triceps", "Cable Triceps Pushdown", "Cable", "Elbow extension", "total", []string{"triceps"}, []string{}, "rope push down", "Keep your elbows by your ribs as you extend the arms.", false},
	{"stepup", "Dumbbell Step-up", "Dumbbell", "Squat", "per-hand", []string{"quads", "glutes"}, []string{"calves", "hamstrings"}, "single leg lunge step up", "Drive through the foot on the step and descend under control.", false},
	{"carry", "Farmer Carry", "Dumbbell", "Carry", "time", []string{"forearms", "traps"}, []string{"abs", "obliques"}, "grip walk hold carry", "Stand tall and walk steadily with the loads at your sides.", false},
	{"row-db", "One-arm Dumbbell Row", "Dumbbell", "Horizontal pull", "per-hand", []string{"lats", "traps"}, []string{"biceps", "rear-delts", "forearms"}, "one arm back row", "Support your torso and draw your elbow toward your hip.", false},
	{"bridge", "Glute Bridge", "Bodyweight", "Hinge", "added", []string{"glutes"}, []string{"hamstrings", "abs"}, "hip thrust bridge", "Drive through the feet and pause with the hips extended.", false},
	{"bodyweight-squat", "Bodyweight Squat", "Bodyweight", "Squat", "bodyweight", []string{"quads", "glutes"}, []string{"hamstrings"}, "air squat legs", "Sit down between your hips, then stand tall.", false},
	{"reverse-lunge", "Reverse Lunge", "Bodyweight", "Squat", "bodyweight", []string{"quads", "glutes"}, []string{"hamstrings", "calves"}, "backward lunge split squat", "Step back softly and keep your front foot planted as you return to standing.", false},
	{"side-plank", "Side Plank", "Bodyweight", "Core stability", "time", []string{"obliques"}, []string{"abs", "glutes"}, "side hold core", "Keep your elbow under your shoulder and lift your hips without twisting.", false},
	{"dead-bug", "Dead Bug", "Bodyweight", "Core stability", "bodyweight", []string{"abs"}, []string{"obliques"}, "deadbug trunk core", "Move the opposite arm and leg while keeping your lower back steady.", false},
	{"prone-raise", "Prone Reverse Snow Angel", "Bodyweight", "Shoulder abduction", "bodyweight", []string{"rear-delts", "traps"}, []string{"lats"}, "prone arm sweep upper back", "Lie face down and sweep your arms slowly without lifting your chest.", false},
}
var catalogByID = func() map[string]Exercise {
	lookup := make(map[string]Exercise, len(builtin))
	for _, e := range builtin {
		lookup[e.ID] = e
	}
	return lookup
}()

func Builtin() []Exercise { return slices.Clone(builtin) }

func Lookup(id string) (Exercise, bool) {
	item, ok := catalogByID[id]
	return item, ok
}

func KnownMuscle(id string) bool { return slices.Contains(Muscles, id) }
