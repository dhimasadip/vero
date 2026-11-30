package wellness

import (
	"bytes"
	"context"
	"encoding/base64"
	"image"
	"image/jpeg"
	"image/png"
	"slices"

	"vero/internal/fault"
)

type Photo struct {
	ID    string `json:"id"`
	Day   string `json:"day"`
	Angle string `json:"angle"`
}

type StoredPhoto struct {
	MIME      string
	ObjectKey string
	Data      []byte
}

func PhotoExtension(mime string) string {
	if mime == "image/jpeg" {
		return "jpg"
	}
	return "png"
}

type PhotoObjects interface {
	Put(ctx context.Context, key, mime string, data []byte) error
	Get(ctx context.Context, key string) ([]byte, error)
	Delete(ctx context.Context, key string) error
}

const MaxPhotoBytes = 4 * 1024 * 1024
const MaxStoredPhotoBytes = MaxPhotoBytes * 3

// Decode and re-encode the file to remove metadata before storage.
func CleanPhoto(encoded string) (string, []byte, error) {
	raw, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil || len(raw) > MaxPhotoBytes {
		return "", nil, fault.New(fault.Invalid, "The image data is invalid or too large")
	}
	config, kind, err := image.DecodeConfig(bytes.NewReader(raw))
	if err != nil || !slices.Contains([]string{"jpeg", "png"}, kind) || config.Width < 1 || config.Height < 1 || int64(config.Width)*int64(config.Height) > 14000000 {
		return "", nil, fault.New(fault.Invalid, "Use a JPEG or PNG under 14 megapixels")
	}
	img, _, err := image.Decode(bytes.NewReader(raw))
	if err != nil {
		return "", nil, fault.New(fault.Invalid, "The image could not be read")
	}
	var clean bytes.Buffer
	contentType := "image/jpeg"
	if kind == "png" {
		contentType = "image/png"
		err = (&png.Encoder{CompressionLevel: png.BestSpeed}).Encode(&clean, img)
	} else {
		err = jpeg.Encode(&clean, img, &jpeg.Options{Quality: 83})
	}
	if err != nil || clean.Len() > MaxStoredPhotoBytes {
		return "", nil, fault.New(fault.Invalid, "Use a smaller image")
	}

	return contentType, clean.Bytes(), nil
}
