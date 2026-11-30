package ai

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
	"unicode/utf8"

	"vero/internal/coach"
	"vero/internal/fault"
)

type compatibleProvider struct{ endpoint, key, model string }

func FromEnv() coach.Provider {
	endpoint, key, model := os.Getenv("VERO_AI_ENDPOINT"), os.Getenv("VERO_AI_KEY"), os.Getenv("VERO_AI_MODEL")
	if endpoint == "" || model == "" {
		return nil
	}
	return compatibleProvider{endpoint, key, model}
}
func (p compatibleProvider) Reply(ctx context.Context, prompt, question string) (string, error) {
	endpoint, err := url.Parse(p.endpoint)
	if err != nil {
		return "", err
	}
	payload := map[string]any{
		"model": p.model,
		"messages": []map[string]string{
			{"role": "system", "content": prompt},
			{"role": "user", "content": question},
		},
	}
	if strings.EqualFold(endpoint.Hostname(), "api.openai.com") {
		payload["max_completion_tokens"] = 650
		if p.model == "gpt-6-luna" {
			payload["reasoning_effort"] = "none"
		}
	} else {
		payload["max_tokens"] = 650
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return "", err
	}
	r, err := http.NewRequestWithContext(ctx, http.MethodPost, p.endpoint, bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	r.Header.Set("Content-Type", "application/json")
	if p.key != "" {
		r.Header.Set("Authorization", "Bearer "+p.key)
	}
	response, err := (&http.Client{Timeout: 13 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}).Do(r)
	if err != nil {
		return "", err
	}
	defer response.Body.Close()
	var result struct {
		Choices []struct {
			FinishReason string `json:"finish_reason"`
			Message      struct{ Content string }
		}
	}
	if response.StatusCode/100 != 2 || json.NewDecoder(io.LimitReader(response.Body, 128*1024)).Decode(&result) != nil || len(result.Choices) == 0 {
		return "", fault.New(fault.Unavailable, "The AI provider is unavailable. You can still log your workout.")
	}
	choice := result.Choices[0]
	if choice.FinishReason != "" && choice.FinishReason != "stop" {
		return "", fault.New(fault.Unavailable, "The AI provider didn’t complete its response.")
	}
	msg := strings.TrimSpace(choice.Message.Content)
	if utf8.RuneCountInString(msg) > 3500 {
		return "", fault.New(fault.Unavailable, "The AI response is too long.")
	}
	if msg == "" {
		return "", fault.New(fault.Unavailable, "The AI provider returned an empty response")
	}
	return msg, nil
}
