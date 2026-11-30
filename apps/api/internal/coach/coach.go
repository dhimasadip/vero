package coach

import (
	"context"
	"encoding/json"
	"slices"

	"vero/internal/fault"
	"vero/internal/workout"
)

type Message struct {
	Role string `json:"role"`
	Text string `json:"text"`
}
type Provider interface {
	Reply(context.Context, string, string) (string, error)
}

func ParseConversation(raw json.RawMessage) ([]Message, error) {
	var value []Message
	if json.Unmarshal(raw, &value) != nil || len(value) > 100 {
		return nil, fault.New(fault.Invalid, "Invalid conversation")
	}
	for _, message := range value {
		if !slices.Contains([]string{"user", "assistant"}, message.Role) || len(message.Text) > 5000 {
			return nil, fault.New(fault.Invalid, "Invalid message")
		}
	}
	return value, nil
}

func Review(ctx context.Context, client Provider, history []workout.Workout, message string) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, coachTimeout)
	defer cancel()
	request := coachingRequest{Message: message}
	if err := screenRequest(ctx, client, request); err != nil {
		return "", err
	}

	type summary struct {
		Day     string  `json:"day"`
		Sets    int     `json:"sets"`
		Volume  float64 `json:"volumeKg"`
		Minutes int     `json:"minutes"`
	}
	training := make([]summary, 0, len(history))
	for _, v := range history {
		if v.Status == "complete" {
			training = append(training, summary{v.Day, v.Metrics.Sets, v.Metrics.Volume, v.Metrics.Minutes})
		}
	}
	input, err := json.Marshal(struct {
		coachingRequest
		RecentWorkouts []summary `json:"recentWorkouts"`
	}{request, training})
	if err != nil {
		return "", err
	}
	const prompt = `You are Vero, a conservative strength training coach. ` + generationPolicy + `
Separate observed values from estimates and suggestions. Do not promise outcomes or suggest increasing training when pain is reported. Say when evidence is missing. Keep the answer short.`
	answer, err := client.Reply(ctx, prompt, string(input))
	if err != nil {
		return "", fault.New(fault.Unavailable, "The AI provider is unavailable. Try again when ready.")
	}
	if err := screenResponse(ctx, client, answer); err != nil {
		return "", err
	}
	return answer, nil
}
