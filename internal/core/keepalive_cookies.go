package core

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"strings"
)

// ExtensionCookieItem mirrors the Cookie-Editor compatible JSON objects pushed
// by the local Firefox / Chrome / Edge keepalive extension.
type ExtensionCookieItem struct {
	Domain         string   `json:"domain"`
	HostOnly       bool     `json:"hostOnly"`
	HTTPOnly       bool     `json:"httpOnly"`
	Name           string   `json:"name"`
	Path           string   `json:"path"`
	SameSite       *string  `json:"sameSite,omitempty"`
	Secure         bool     `json:"secure"`
	Session        bool     `json:"session"`
	StoreID        string   `json:"storeId,omitempty"`
	Value          string   `json:"value"`
	ExpirationDate *float64 `json:"expirationDate,omitempty"`
}

var noisyTelemetryCookies = map[string]struct{}{
	"_ga":             {},
	"_gid":            {},
	"_gat":            {},
	"1P_JAR":          {},
	"NID":             {},
	"ANID":            {},
	"AEC":             {},
	"DV":              {},
	"OTZ":             {},
	"SEARCH_SAMESITE": {},
	"OSID":            {},
	"__Secure-OSID":   {},
}

var coreAnchorPriority = []string{
	"SAPISID",
	"__Secure-3PAPISID",
	"__Secure-1PAPISID",
	"SID",
	"__Secure-3PSID",
	"__Secure-1PSID",
}

var rotatingFingerprintKeys = []string{
	"SID",
	"SAPISID",
	"__Secure-1PSID",
	"__Secure-3PSID",
	"__Secure-1PAPISID",
	"__Secure-3PAPISID",
	"__Secure-1PSIDTS",
	"__Secure-3PSIDTS",
	"SIDCC",
	"__Secure-1PSIDCC",
	"__Secure-3PSIDCC",
}

// ComputeSessionAnchor derives a non-sensitive 16-hex-char SHA-256 session
// anchor from raw credential bytes (Cookie-Editor JSON array, Playwright
// StorageState JSON, Netscape cookies.txt, or raw Cookie header).
func ComputeSessionAnchor(raw []byte) string {
	byName := extractCookieNameValues(raw)
	return computeAnchorFromMap(byName)
}

func computeAnchorFromMap(byName map[string]string) string {
	for _, key := range coreAnchorPriority {
		if val := strings.TrimSpace(byName[key]); val != "" {
			sum := sha256.Sum256([]byte("ais-companion-anchor-v1:" + key + ":" + val))
			return hex.EncodeToString(sum[:8])
		}
	}
	return ""
}

// ComputeCookieFingerprint hashes the core + rotating cookie values so the
// extension bridge can tell whether Stage 1 / Stage 2 actually rotated tokens.
func ComputeCookieFingerprint(items []ExtensionCookieItem) string {
	byName := make(map[string]string, len(items))
	for _, c := range items {
		if c.Name != "" && c.Value != "" {
			if _, exists := byName[c.Name]; !exists {
				byName[c.Name] = c.Value
			}
		}
	}
	var b strings.Builder
	for _, k := range rotatingFingerprintKeys {
		b.WriteString(k)
		b.WriteByte('=')
		b.WriteString(byName[k])
		b.WriteByte('|')
	}
	sum := sha256.Sum256([]byte(b.String()))
	return hex.EncodeToString(sum[:12])
}

// NormalizeExtensionCookies filters telemetry noise, checks for core Google
// login cookies, and returns clean Cookie-Editor JSON bytes natively accepted
// by parseAccount / CheckAccountDetail alongside its session anchor and device-bound flag.
func NormalizeExtensionCookies(items []ExtensionCookieItem) (normalizedJSON []byte, anchor string, deviceBound bool, ok bool) {
	if len(items) == 0 {
		return nil, "", false, false
	}
	filtered := make([]ExtensionCookieItem, 0, len(items))
	byName := make(map[string]string, len(items))
	seen := make(map[string]struct{}, len(items))

	for _, item := range items {
		name := strings.TrimSpace(item.Name)
		val := strings.TrimSpace(item.Value)
		dom := strings.ToLower(strings.TrimSpace(item.Domain))
		if name == "" || val == "" || dom == "" {
			continue
		}
		cleanDom := strings.TrimPrefix(dom, ".")
		if cleanDom != "google.com" && !strings.HasSuffix(cleanDom, ".google.com") {
			continue
		}
		if _, noisy := noisyTelemetryCookies[name]; noisy {
			continue
		}
		path := strings.TrimSpace(item.Path)
		if path == "" {
			path = "/"
		}
		dedupKey := dom + "|" + path + "|" + name
		if _, dup := seen[dedupKey]; dup {
			continue
		}
		seen[dedupKey] = struct{}{}

		cleanItem := ExtensionCookieItem{
			Domain:         item.Domain,
			HostOnly:       item.HostOnly,
			HTTPOnly:       item.HTTPOnly,
			Name:           name,
			Path:           path,
			Secure:         item.Secure,
			Session:        item.Session,
			Value:          val,
			ExpirationDate: item.ExpirationDate,
		}
		filtered = append(filtered, cleanItem)
		if _, exists := byName[name]; !exists {
			byName[name] = val
		}
		if name == "__Secure-1PSIDRTS" {
			deviceBound = true
		}
	}

	anchor = computeAnchorFromMap(byName)
	if anchor == "" || len(filtered) == 0 {
		return nil, "", false, false
	}
	encoded, err := json.Marshal(filtered)
	if err != nil || len(encoded) == 0 || len(encoded) > MaxAccountBytes {
		return nil, "", false, false
	}
	return encoded, anchor, deviceBound, true
}

func extractCookieNameValues(raw []byte) map[string]string {
	out := make(map[string]string)
	text := bytes.TrimSpace(bytes.TrimPrefix(raw, []byte("\xef\xbb\xbf")))
	if len(text) == 0 || len(text) > MaxAccountBytes {
		return out
	}
	if text[0] == '[' {
		var arr []struct {
			Name  string `json:"name"`
			Value string `json:"value"`
		}
		if json.Unmarshal(text, &arr) == nil {
			for _, c := range arr {
				if c.Name != "" && c.Value != "" && out[c.Name] == "" {
					out[c.Name] = c.Value
				}
			}
			return out
		}
	}
	if text[0] == '{' {
		var obj struct {
			Cookies []struct {
				Name  string `json:"name"`
				Value string `json:"value"`
			} `json:"cookies"`
		}
		if json.Unmarshal(text, &obj) == nil && len(obj.Cookies) > 0 {
			for _, c := range obj.Cookies {
				if c.Name != "" && c.Value != "" && out[c.Name] == "" {
					out[c.Name] = c.Value
				}
			}
			return out
		}
	}
	str := string(text)
	for _, line := range strings.Split(str, "\n") {
		trimmed := strings.TrimSpace(line)
		if trimmed == "" || strings.HasPrefix(trimmed, "#") && !strings.HasPrefix(trimmed, "#HttpOnly_") {
			continue
		}
		trimmed = strings.TrimPrefix(trimmed, "#HttpOnly_")
		if parts := strings.Split(trimmed, "\t"); len(parts) >= 7 {
			name := strings.TrimSpace(parts[5])
			val := strings.TrimSpace(parts[6])
			if name != "" && val != "" && out[name] == "" {
				out[name] = val
			}
			continue
		}
		header := strings.TrimSpace(strings.TrimPrefix(trimmed, "Cookie:"))
		header = strings.TrimSpace(strings.TrimPrefix(header, "cookie:"))
		for _, kv := range strings.Split(header, ";") {
			k, v, found := strings.Cut(kv, "=")
			if !found {
				continue
			}
			k = strings.TrimSpace(k)
			v = strings.TrimSpace(v)
			if k != "" && v != "" && out[k] == "" {
				out[k] = v
			}
		}
	}
	return out
}
