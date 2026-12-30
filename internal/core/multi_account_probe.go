package core

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha1"
	"crypto/tls"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

const (
	defaultAIStudioOrigin    = "https://aistudio.google.com"
	defaultOGSBaseURL        = "https://ogs.google.com"
	defaultMakerSuiteRPCBase = "https://alkalimakersuite-pa.clients6.google.com"
	defaultMakerSuiteAPIKey  = "AIzaSyDdP816MREB3SkjZO04QXbjsigfcI0GWOs"
	defaultMakerSuiteExtBin  = "CAASAUIwATgEQABQBFgDYgJKUHAAeAGQAQCYAQE="
	defaultGrpcWebUserAgent  = "grpc-web-javascript/0.1"
	defaultProbeBrowserUA    = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:159.0) Gecko/20100101 Firefox/159.0"
)

var (
	reOGSDataAuFirst    = regexp.MustCompile(`(?i)<[^>]*?\bdata-au=["'](\d{1,2})["'][^>]*?\bdata-email=["']([^"'@\s]+(?:@|&#64;)[^"'\s]+)["']`)
	reOGSDataEmailFirst = regexp.MustCompile(`(?i)<[^>]*?\bdata-email=["']([^"'@\s]+(?:@|&#64;)[^"'\s]+)["'][^>]*?\bdata-au=["'](\d{1,2})["']`)
	rePrimaryEmailJSON  = regexp.MustCompile(`"oPEP7c"\s*:\s*"([^"@\s]+@[^"\s]+)"`)
	reURLAuthUser       = regexp.MustCompile(`/u/(\d{1,2})(?:/|$|\?)`)
)

// ProbedSubAccount describes a single Google multi-login slot (u/0, u/1, ...)
// discovered inside a shared browser Cookie jar that has active AI Studio access.
type ProbedSubAccount struct {
	AuthUser    int    `json:"auth_user"`
	Email       string `json:"email,omitempty"`
	BenefitTier string `json:"benefit_tier,omitempty"`
	IsTrial     bool   `json:"is_trial,omitempty"`
}

// ProbeSubAccountsOptions configures multi-account u/0..u/N probing.
type ProbeSubAccountsOptions struct {
	ProxyURL          string
	FallbackEmailsMap map[string]string
	MaxAccounts       int
	MaxConsecutive401 int

	// Endpoint overrides used by unit tests; empty uses Google production endpoints.
	OGSBaseURL        string
	AIStudioOrigin    string
	MakerSuiteRPCBase string
}

// ProbeSubAccountsResult summarizes all AI Studio-enabled sub-accounts inside one Cookie jar.
type ProbeSubAccountsResult struct {
	SessionAnchor  string             `json:"session_anchor"`
	DeviceBound    bool               `json:"device_bound"`
	SubAccounts    []ProbedSubAccount `json:"sub_accounts"`
	EmailsMap      map[string]string  `json:"emails_map,omitempty"`
	ProbeReachable bool               `json:"probe_reachable"`
	Skipped403     int                `json:"skipped_403,omitempty"`
}

func cleanHTMLEmail(raw string) string {
	cleaned := strings.ReplaceAll(raw, "&#64;", "@")
	cleaned = strings.ReplaceAll(cleaned, "&amp;", "&")
	return strings.ToLower(strings.TrimSpace(cleaned))
}

// ParseEmailsFromOGSHTML extracts u/{index} -> email mappings from Google
// OneGoogleWidget HTML or AI Studio bootstrap HTML.
func ParseEmailsFromOGSHTML(htmlText string, defaultAuthUser int) map[string]string {
	mapping := make(map[string]string)
	if htmlText == "" {
		return mapping
	}
	for _, m := range reOGSDataAuFirst.FindAllStringSubmatch(htmlText, -1) {
		if len(m) == 3 {
			if em := cleanHTMLEmail(m[2]); strings.Contains(em, "@") {
				mapping[m[1]] = em
			}
		}
	}
	for _, m := range reOGSDataEmailFirst.FindAllStringSubmatch(htmlText, -1) {
		if len(m) == 3 {
			if em := cleanHTMLEmail(m[1]); strings.Contains(em, "@") {
				mapping[m[2]] = em
			}
		}
	}
	defKey := strconv.Itoa(max(0, defaultAuthUser))
	if _, exists := mapping[defKey]; !exists {
		if m := rePrimaryEmailJSON.FindStringSubmatch(htmlText); len(m) == 2 {
			if em := cleanHTMLEmail(m[1]); strings.Contains(em, "@") {
				mapping[defKey] = em
			}
		}
	}
	return mapping
}

// CalculateSAPISIDHash builds the Google SAPISIDHASH / 1PHASH / 3PHASH Authorization header.
func CalculateSAPISIDHash(cookies map[string]string, origin string, unixSec int64) string {
	sapisid := firstNonEmptyStr(cookies["SAPISID"], cookies["__Secure-3PAPISID"], cookies["APISID"])
	if sapisid == "" {
		return ""
	}
	if origin == "" {
		origin = defaultAIStudioOrigin
	}
	ts := strconv.FormatInt(unixSec, 10)
	hashVal := func(secret string) string {
		sum := sha1.Sum([]byte(ts + " " + secret + " " + origin))
		return hex.EncodeToString(sum[:])
	}
	one := firstNonEmptyStr(cookies["__Secure-1PAPISID"], sapisid)
	three := firstNonEmptyStr(cookies["__Secure-3PAPISID"], sapisid)
	return fmt.Sprintf("SAPISIDHASH %s_%s SAPISID1PHASH %s_%s SAPISID3PHASH %s_%s",
		ts, hashVal(sapisid), ts, hashVal(one), ts, hashVal(three))
}

func firstNonEmptyStr(vals ...string) string {
	for _, v := range vals {
		if t := strings.TrimSpace(v); t != "" {
			return t
		}
	}
	return ""
}

func normalizeSparseJSPB(raw string) string {
	s := strings.TrimSpace(raw)
	if strings.HasPrefix(s, ")]}'") {
		if nl := strings.IndexByte(s, '\n'); nl >= 0 {
			s = strings.TrimSpace(s[nl+1:])
		} else {
			s = strings.TrimSpace(strings.TrimPrefix(s, ")]}'"))
		}
	}
	for range 3 {
		prev := s
		s = strings.ReplaceAll(s, "[,", "[null,")
		s = strings.ReplaceAll(s, ",,", ",null,")
		s = strings.ReplaceAll(s, ",]", ",null]")
		if s == prev {
			break
		}
	}
	return s
}

// ParseBenefitTierDetails parses MakerSuiteService/GetAiStudioBenefitTier output
// into canonical tier ("Free", "Plus", "Pro", "Ultra") and trial flag.
func ParseBenefitTierDetails(raw string) (string, bool) {
	cleaned := normalizeSparseJSPB(raw)
	if cleaned == "" {
		return "Free", false
	}
	var parsed any
	if err := json.Unmarshal([]byte(cleaned), &parsed); err != nil {
		return "Free", false
	}
	tierFromScalar := func(v any) (string, bool) {
		switch x := v.(type) {
		case float64:
			switch int(x) {
			case 0:
				return "Free", true
			case 1:
				return "Pro", true
			case 2:
				return "Ultra", true
			case 3:
				return "Plus", true
			}
		case string:
			switch strings.ToLower(strings.TrimSpace(x)) {
			case "0", "free", "tier0":
				return "Free", true
			case "1", "pro", "tier1", "ai pro", "google ai pro":
				return "Pro", true
			case "2", "ultra", "tier2", "ai ultra", "google ai ultra":
				return "Ultra", true
			case "3", "plus", "ai plus", "google ai plus":
				return "Plus", true
			}
		}
		return "", false
	}
	boolFromScalar := func(v any) (bool, bool) {
		switch x := v.(type) {
		case bool:
			return x, true
		case float64:
			return int(x) != 0, true
		case string:
			switch strings.ToLower(strings.TrimSpace(x)) {
			case "1", "true", "yes":
				return true, true
			case "0", "false", "no":
				return false, true
			}
		}
		return false, false
	}

	switch node := parsed.(type) {
	case map[string]any:
		for _, k := range []string{"benefitTier", "benefit_tier", "tier", "g1Tier"} {
			if t, ok := tierFromScalar(node[k]); ok {
				isTrial := false
				if t == "Pro" || t == "Ultra" {
					if tr, ok := boolFromScalar(node["isTrial"]); ok {
						isTrial = tr
					} else if paid, ok := boolFromScalar(node["isPaid"]); ok {
						isTrial = !paid
					}
				}
				return t, isTrial
			}
		}
	case []any:
		arr := node
		if len(arr) == 0 {
			return "Free", false
		}
		t, ok := tierFromScalar(arr[0])
		if !ok {
			if inner, isArr := arr[0].([]any); isArr && len(inner) > 0 {
				arr = inner
				t, ok = tierFromScalar(arr[0])
			}
		}
		if !ok || t == "" {
			return "Free", false
		}
		isTrial := false
		if (t == "Pro" || t == "Ultra") && len(arr) >= 3 {
			if paid, hasPaid := boolFromScalar(arr[2]); hasPaid && !paid {
				isTrial = true
			}
		}
		return t, isTrial
	}
	return "Free", false
}

func filterMinimalProbeCookies(all map[string]string) map[string]string {
	out := make(map[string]string, len(all))
	for k, v := range all {
		name := strings.TrimSpace(k)
		val := strings.TrimSpace(v)
		if name == "" || val == "" {
			continue
		}
		if _, noisy := noisyTelemetryCookies[name]; noisy {
			continue
		}
		if strings.HasPrefix(name, "_ga_") || strings.HasPrefix(name, "_gcl_") {
			continue
		}
		out[name] = val
	}
	return out
}

func buildProbeCookieHeader(cookies map[string]string) string {
	var parts []string
	for k, v := range cookies {
		if k != "" && v != "" {
			parts = append(parts, k+"="+v)
		}
	}
	return strings.Join(parts, "; ")
}

func randomVisitID() string {
	var b [8]byte
	_, _ = rand.Read(b[:])
	return "v1_" + hex.EncodeToString(b[:])
}

// ProbeGoogleSubAccounts inspects a Cookie jar and probes Google multi-login
// slots (u/0, u/1, u/2, ...) against OGS & AI Studio MakerSuiteService/ListModels,
// returning every AI Studio-enabled sub-account along with its email and tier.
// Slots returning HTTP 403 (unactivated/organization accounts) are skipped automatically.
func ProbeGoogleSubAccounts(ctx context.Context, raw []byte, opts ProbeSubAccountsOptions) (ProbeSubAccountsResult, error) {
	var res ProbeSubAccountsResult
	trimmed := bytes.TrimSpace(bytes.TrimPrefix(raw, []byte("\xef\xbb\xbf")))
	if len(trimmed) == 0 || len(trimmed) > MaxAccountBytes {
		return res, ErrInvalidInput
	}

	cookies := extractCookieNameValues(trimmed)
	if len(cookies) == 0 {
		return res, ErrInvalidInput
	}
	if cookies["ais_mock_session"] == "valid" {
		res.SessionAnchor = "mock_session_anchor"
		res.ProbeReachable = true
		res.SubAccounts = []ProbedSubAccount{{
			AuthUser:    0,
			Email:       "mock@ais-companion.local",
			BenefitTier: "Free",
		}}
		return res, nil
	}

	res.SessionAnchor = computeAnchorFromMap(cookies)
	if res.SessionAnchor == "" {
		return res, ErrInvalidInput
	}
	_, res.DeviceBound = cookies["__Secure-1PSIDRTS"]

	minCookies := filterMinimalProbeCookies(cookies)
	if len(minCookies) == 0 {
		minCookies = cookies
	}
	cookieHeader := buildProbeCookieHeader(minCookies)

	ogsBase := strings.TrimRight(firstNonEmptyStr(opts.OGSBaseURL, defaultOGSBaseURL), "/")
	origin := strings.TrimRight(firstNonEmptyStr(opts.AIStudioOrigin, defaultAIStudioOrigin), "/")
	rpcBase := strings.TrimRight(firstNonEmptyStr(opts.MakerSuiteRPCBase, defaultMakerSuiteRPCBase), "/")
	maxAccounts := opts.MaxAccounts
	if maxAccounts <= 0 {
		maxAccounts = 15
	} else if maxAccounts > 30 {
		maxAccounts = 30
	}
	maxConsec401 := opts.MaxConsecutive401
	if maxConsec401 <= 0 {
		maxConsec401 = 2
	}

	client, err := newProxiedProbeClient(opts.ProxyURL, 10*time.Second)
	if err != nil {
		return res, err
	}
	defer client.CloseIdleConnections()

	emailsMap := make(map[string]string)
	for k, v := range opts.FallbackEmailsMap {
		slot := strings.TrimSpace(k)
		em := strings.ToLower(strings.TrimSpace(v))
		if _, convErr := strconv.Atoi(slot); convErr == nil && strings.Contains(em, "@") {
			emailsMap[slot] = em
		}
	}

	probeSlotEmails := func(uSlot int) map[string]string {
		uStr := strconv.Itoa(uSlot)
		for _, target := range []string{
			fmt.Sprintf("%s/u/%s/widget/account", ogsBase, uStr),
			fmt.Sprintf("%s/u/%s/prompts/new_chat", origin, uStr),
		} {
			reqCtx, cancel := context.WithTimeout(ctx, 6*time.Second)
			req, rerr := http.NewRequestWithContext(reqCtx, http.MethodGet, target, nil)
			if rerr != nil {
				cancel()
				continue
			}
			req.Header.Set("User-Agent", defaultProbeBrowserUA)
			req.Header.Set("Cookie", cookieHeader)
			resp, derr := client.Do(req)
			if derr != nil {
				cancel()
				continue
			}
			bodyBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 512*1024))
			_ = resp.Body.Close()
			finalURL := ""
			if resp.Request != nil && resp.Request.URL != nil {
				finalURL = resp.Request.URL.String()
			}
			status := resp.StatusCode
			cancel()

			if status == http.StatusOK {
				actualSlot := uSlot
				if m := reURLAuthUser.FindStringSubmatch(finalURL); len(m) == 2 {
					if parsedIdx, perr := strconv.Atoi(m[1]); perr == nil {
						actualSlot = parsedIdx
					}
				}
				found := ParseEmailsFromOGSHTML(string(bodyBytes), actualSlot)
				if len(found) > 0 {
					return found
				}
			}
		}
		return nil
	}

	if ogsEmails := probeSlotEmails(0); len(ogsEmails) > 0 {
		res.ProbeReachable = true
		for k, v := range ogsEmails {
			emailsMap[k] = v
		}
	}

	maxKnownEmailSlot := 0
	updateMaxKnownSlot := func() {
		for k := range emailsMap {
			if n, cerr := strconv.Atoi(k); cerr == nil && n > maxKnownEmailSlot && n < maxAccounts {
				maxKnownEmailSlot = n
			}
		}
	}
	updateMaxKnownSlot()

	listModelsURL := rpcBase + "/$rpc/google.internal.alkali.applications.makersuite.v1.MakerSuiteService/ListModels"
	benefitTierURL := rpcBase + "/$rpc/google.internal.alkali.applications.makersuite.v1.MakerSuiteService/GetAiStudioBenefitTier"

	buildRPCHeaders := func(uStr string) http.Header {
		h := make(http.Header)
		h.Set("Content-Type", "application/json+protobuf")
		h.Set("X-User-Agent", defaultGrpcWebUserAgent)
		h.Set("X-Goog-Api-Key", defaultMakerSuiteAPIKey)
		h.Set("X-Goog-AuthUser", uStr)
		h.Set("X-Goog-Ext-519733851-bin", defaultMakerSuiteExtBin)
		h.Set("X-AIStudio-Visit-Id", randomVisitID())
		h.Set("Origin", origin)
		h.Set("Referer", origin+"/")
		h.Set("User-Agent", defaultProbeBrowserUA)
		if auth := CalculateSAPISIDHash(minCookies, origin, time.Now().Unix()); auth != "" {
			h.Set("Authorization", auth)
		}
		h.Set("Cookie", cookieHeader)
		return h
	}

	consecutiveFails := 0
	consecutive403BeyondKnown := 0

	for idx := 0; idx < maxAccounts; idx++ {
		if ctx.Err() != nil {
			break
		}
		uStr := strconv.Itoa(idx)
		reqCtx, cancel := context.WithTimeout(ctx, 8*time.Second)
		req, rerr := http.NewRequestWithContext(reqCtx, http.MethodPost, listModelsURL, strings.NewReader("[]"))
		if rerr != nil {
			cancel()
			break
		}
		req.Header = buildRPCHeaders(uStr)
		resp, derr := client.Do(req)
		if derr != nil {
			cancel()
			consecutiveFails++
			if idx > maxKnownEmailSlot && consecutiveFails >= maxConsec401 {
				break
			}
			if consecutiveFails >= 3 {
				break
			}
			continue
		}
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 64*1024))
		_ = resp.Body.Close()
		status := resp.StatusCode
		cancel()

		res.ProbeReachable = true

		switch {
		case status == http.StatusOK || status == http.StatusBadRequest:
			consecutiveFails = 0
			consecutive403BeyondKnown = 0

			tier := "Free"
			isTrial := false
			tCtx, tCancel := context.WithTimeout(ctx, 5*time.Second)
			if tReq, terr := http.NewRequestWithContext(tCtx, http.MethodPost, benefitTierURL, strings.NewReader("[]")); terr == nil {
				tReq.Header = buildRPCHeaders(uStr)
				if tResp, tderr := client.Do(tReq); tderr == nil {
					tBody, _ := io.ReadAll(io.LimitReader(tResp.Body, 32*1024))
					_ = tResp.Body.Close()
					if tResp.StatusCode == http.StatusOK {
						tier, isTrial = ParseBenefitTierDetails(string(tBody))
					}
				}
			}
			tCancel()

			email := emailsMap[uStr]
			if email == "" {
				if extra := probeSlotEmails(idx); len(extra) > 0 {
					for k, v := range extra {
						if emailsMap[k] == "" {
							emailsMap[k] = v
						}
					}
					updateMaxKnownSlot()
					email = emailsMap[uStr]
				}
			}

			res.SubAccounts = append(res.SubAccounts, ProbedSubAccount{
				AuthUser:    idx,
				Email:       email,
				BenefitTier: tier,
				IsTrial:     isTrial,
			})

		case status == http.StatusForbidden:
			// Sub-account exists in Google multi-login (e.g. Workspace account without AI Studio),
			// skip it and continue probing higher u/N slots!
			res.Skipped403++
			if idx > maxKnownEmailSlot {
				consecutive403BeyondKnown++
				if consecutive403BeyondKnown >= 4 {
					break
				}
			}

		case status == http.StatusUnauthorized:
			if idx >= maxKnownEmailSlot {
				consecutiveFails++
				if consecutiveFails >= maxConsec401 {
					break
				}
			}

		default:
			consecutiveFails++
			if idx >= maxKnownEmailSlot && consecutiveFails >= maxConsec401 {
				break
			}
		}

		if consecutiveFails >= maxConsec401 && idx >= maxKnownEmailSlot {
			break
		}
	}

	if len(emailsMap) > 0 {
		res.EmailsMap = emailsMap
	}
	return res, nil
}

func newProxiedProbeClient(proxyURL string, timeout time.Duration) (*http.Client, error) {
	tr := &http.Transport{
		TLSClientConfig:       &tls.Config{MinVersion: tls.VersionTLS12},
		ForceAttemptHTTP2:     true,
		MaxIdleConns:          8,
		IdleConnTimeout:       15 * time.Second,
		TLSHandshakeTimeout:   6 * time.Second,
		ResponseHeaderTimeout: timeout,
	}
	trimmed := strings.TrimSpace(proxyURL)
	if trimmed != "" {
		u, err := url.Parse(trimmed)
		if err != nil || u.Hostname() == "" {
			return nil, fmt.Errorf("%w: invalid proxy URL", ErrProxyConfig)
		}
		switch strings.ToLower(u.Scheme) {
		case "http", "https":
			tr.Proxy = http.ProxyURL(u)
		case "socks5":
			proxyPort := u.Port()
			if proxyPort == "" {
				proxyPort = "1080"
			}
			proxyAddr := net.JoinHostPort(u.Hostname(), proxyPort)
			tr.DialContext = func(ctx context.Context, _, targetAddr string) (net.Conn, error) {
				return dialSOCKS5Target(ctx, proxyAddr, u.User, targetAddr)
			}
		default:
			return nil, fmt.Errorf("%w: unsupported proxy scheme", ErrProxyConfig)
		}
	}
	return &http.Client{
		Transport: tr,
		Timeout:   timeout,
	}, nil
}

func dialSOCKS5Target(ctx context.Context, proxyAddr string, user *url.Userinfo, targetAddr string) (net.Conn, error) {
	host, portStr, err := net.SplitHostPort(targetAddr)
	if err != nil {
		return nil, err
	}
	portNum, err := strconv.Atoi(portStr)
	if err != nil || portNum < 1 || portNum > 65535 {
		return nil, errors.New("invalid target port")
	}

	var d net.Dialer
	conn, err := d.DialContext(ctx, "tcp", proxyAddr)
	if err != nil {
		return nil, err
	}
	success := false
	defer func() {
		if !success {
			_ = conn.Close()
		}
	}()

	stopCancel := context.AfterFunc(ctx, func() { _ = conn.Close() })
	defer stopCancel()
	if dl, ok := ctx.Deadline(); ok {
		_ = conn.SetDeadline(dl)
	}

	if err := probeSOCKS5Handshake(conn, user); err != nil {
		return nil, err
	}

	req := make([]byte, 0, 7+len(host))
	req = append(req, 0x05, 0x01, 0x00)
	if ip, ipErr := netip.ParseAddr(host); ipErr == nil {
		if ip.Is4() {
			v4 := ip.As4()
			req = append(req, 0x01)
			req = append(req, v4[:]...)
		} else {
			v6 := ip.As16()
			req = append(req, 0x04)
			req = append(req, v6[:]...)
		}
	} else {
		if len(host) > 255 {
			return nil, errors.New("target hostname too long for socks5")
		}
		req = append(req, 0x03, byte(len(host)))
		req = append(req, host...)
	}
	var portBytes [2]byte
	binary.BigEndian.PutUint16(portBytes[:], uint16(portNum))
	req = append(req, portBytes[:]...)

	if _, err := conn.Write(req); err != nil {
		return nil, err
	}

	var hdr [4]byte
	if _, err := io.ReadFull(conn, hdr[:]); err != nil {
		return nil, err
	}
	if hdr[0] != 0x05 || hdr[1] != 0x00 {
		return nil, fmt.Errorf("socks5 connect rejected: code %d", hdr[1])
	}
	switch hdr[3] {
	case 0x01:
		var skip [6]byte
		if _, err := io.ReadFull(conn, skip[:]); err != nil {
			return nil, err
		}
	case 0x04:
		var skip [18]byte
		if _, err := io.ReadFull(conn, skip[:]); err != nil {
			return nil, err
		}
	case 0x03:
		var dlen [1]byte
		if _, err := io.ReadFull(conn, dlen[:]); err != nil {
			return nil, err
		}
		skip := make([]byte, int(dlen[0])+2)
		if _, err := io.ReadFull(conn, skip); err != nil {
			return nil, err
		}
	default:
		return nil, errors.New("socks5 unknown address type")
	}

	_ = conn.SetDeadline(time.Time{})
	success = true
	return conn, nil
}
