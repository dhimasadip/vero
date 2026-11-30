package objectstorage

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"

	"vero/internal/wellness"
)

type PhotoStore struct {
	client *s3.Client
	bucket string
}

func FromEnv() (wellness.PhotoObjects, error) {
	endpoint := strings.TrimSpace(os.Getenv("VERO_PHOTO_S3_ENDPOINT"))
	region := strings.TrimSpace(os.Getenv("VERO_PHOTO_S3_REGION"))
	bucket := strings.TrimSpace(os.Getenv("VERO_PHOTO_S3_BUCKET"))
	key := os.Getenv("VERO_PHOTO_S3_ACCESS_KEY_ID")
	secret := os.Getenv("VERO_PHOTO_S3_SECRET_ACCESS_KEY")
	addressing := strings.TrimSpace(os.Getenv("VERO_PHOTO_S3_PATH_STYLE"))
	if endpoint == "" && region == "" && bucket == "" && key == "" && secret == "" && addressing == "" {
		return nil, nil
	}
	if endpoint == "" || region == "" || bucket == "" || key == "" || secret == "" {
		return nil, fmt.Errorf("set the photo S3 endpoint, region, bucket, access key ID, and secret access key together")
	}
	target, err := url.Parse(endpoint)
	if err != nil || target.Scheme != "https" || target.Hostname() == "" || target.User != nil ||
		target.RawQuery != "" || target.ForceQuery || target.Fragment != "" || (target.Path != "" && target.Path != "/") {
		return nil, fmt.Errorf("VERO_PHOTO_S3_ENDPOINT must be an HTTPS service origin")
	}
	pathStyle := false
	if addressing != "" {
		pathStyle, err = strconv.ParseBool(addressing)
		if err != nil {
			return nil, fmt.Errorf("VERO_PHOTO_S3_PATH_STYLE must be true or false")
		}
	}
	client := s3.New(s3.Options{
		BaseEndpoint:               aws.String(endpoint),
		Region:                     region,
		Credentials:                credentials.NewStaticCredentialsProvider(key, secret, ""),
		UsePathStyle:               pathStyle,
		RequestChecksumCalculation: aws.RequestChecksumCalculationWhenRequired,
		ResponseChecksumValidation: aws.ResponseChecksumValidationWhenRequired,
		HTTPClient: &http.Client{CheckRedirect: func(_ *http.Request, _ []*http.Request) error {
			return http.ErrUseLastResponse
		}},
	})
	return &PhotoStore{client: client, bucket: bucket}, nil
}

func (p *PhotoStore) Put(ctx context.Context, key, mime string, data []byte) error {
	_, err := p.client.PutObject(ctx, &s3.PutObjectInput{
		Bucket: aws.String(p.bucket), Key: aws.String(key), Body: bytes.NewReader(data),
		ContentType: aws.String(mime), CacheControl: aws.String("private, no-store"),
		Metadata: map[string]string{"isprivatefile": "true"},
	})
	return err
}

func (p *PhotoStore) Get(ctx context.Context, key string) ([]byte, error) {
	object, err := p.client.GetObject(ctx, &s3.GetObjectInput{Bucket: aws.String(p.bucket), Key: aws.String(key)})
	if err != nil {
		return nil, err
	}
	defer object.Body.Close()
	if aws.ToInt64(object.ContentLength) > wellness.MaxStoredPhotoBytes {
		return nil, fmt.Errorf("stored photo exceeds the size limit")
	}
	data, err := io.ReadAll(io.LimitReader(object.Body, wellness.MaxStoredPhotoBytes+1))
	if err != nil {
		return nil, err
	}
	if len(data) > wellness.MaxStoredPhotoBytes {
		return nil, fmt.Errorf("stored photo exceeds the size limit")
	}
	return data, nil
}

func (p *PhotoStore) Delete(ctx context.Context, key string) error {
	_, err := p.client.DeleteObject(ctx, &s3.DeleteObjectInput{Bucket: aws.String(p.bucket), Key: aws.String(key)})
	return err
}
