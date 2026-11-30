package imagekit

import (
	"crypto/hmac"
	"crypto/sha1"
	"encoding/hex"
	"fmt"
	"net/url"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
)

type Delivery struct {
	endpoint url.URL
	key      []byte
}

var hostname = regexp.MustCompile(`^[A-Za-z0-9.-]+$`)

func FromEnv() (*Delivery, error) {
	endpoint := strings.TrimSpace(os.Getenv("VERO_IMAGEKIT_URL_ENDPOINT"))
	key := os.Getenv("VERO_IMAGEKIT_PRIVATE_KEY")
	if endpoint == "" && key == "" {
		return nil, nil
	}
	if endpoint == "" || strings.TrimSpace(key) == "" {
		return nil, fmt.Errorf("set VERO_IMAGEKIT_URL_ENDPOINT and VERO_IMAGEKIT_PRIVATE_KEY together")
	}
	target, err := url.Parse(endpoint)
	if err != nil || target.Scheme != "https" || !hostname.MatchString(target.Hostname()) || target.User != nil ||
		target.RawQuery != "" || target.ForceQuery || target.Fragment != "" || target.RawPath != "" {
		return nil, fmt.Errorf("VERO_IMAGEKIT_URL_ENDPOINT must be an HTTPS URL endpoint")
	}
	target.Path = strings.TrimRight(target.Path, "/")
	return &Delivery{endpoint: *target, key: []byte(key)}, nil
}

func (d *Delivery) Origin() string {
	return d.endpoint.Scheme + "://" + d.endpoint.Host
}

func (d *Delivery) SignedURL(objectKey string, now time.Time) string {
	relative := &url.URL{Path: objectKey}
	expires := strconv.FormatInt(now.Add(time.Minute).Unix(), 10)

	// ImageKit signs the escaped path relative to the URL endpoint and the expiry.
	signature := hmac.New(sha1.New, d.key)
	signature.Write([]byte(relative.EscapedPath() + expires))
	target := d.endpoint
	target.Path += "/" + objectKey
	target.RawQuery = url.Values{"ik-t": {expires}, "ik-s": {hex.EncodeToString(signature.Sum(nil))}}.Encode()
	return target.String()
}
