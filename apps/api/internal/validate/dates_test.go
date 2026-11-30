package validate

import (
	"testing"
	"time"
)

func TestLocalDayAcrossMidnight(t *testing.T) {
	now := time.Date(2026, 11, 28, 17, 0, 0, 0, time.UTC)
	if DateAt(now, "Asia/Jakarta") != "2026-11-29" || DateAt(now, "America/New_York") != "2026-11-28" {
		t.Fatal("timezone calculation did not change day")
	}
}
