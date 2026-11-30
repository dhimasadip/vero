package validate

import (
	"strings"
	"time"
)

func Date(day string) bool { _, err := time.Parse(time.DateOnly, day); return err == nil }

func DateAt(now time.Time, tz string) string {
	loc, err := time.LoadLocation(tz)
	if err != nil {
		loc = time.UTC
	}
	return now.In(loc).Format(time.DateOnly)
}

func Trim(value string, maxLength int) string {
	value = strings.TrimSpace(value)
	r := []rune(value)
	if len(r) > maxLength {
		value = string(r[:maxLength])
	}
	return value
}
