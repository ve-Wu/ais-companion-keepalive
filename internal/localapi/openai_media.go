package localapi

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/draw"
	"image/gif"
	"image/png"
	"mime"
	"strings"

	"github.com/Mag1cFall/AIStudio2API/companion/internal/core"
)

const (
	maxDecodedImageBytes = 20 << 20 // 20 MiB per decoded image
	maxTotalImageBytes   = 20 << 20 // 20 MiB total decoded images per request (reachable under 32 MiB JSON limit)
	maxImagesPerRequest  = 32
	maxGIFDimension      = 8192
	maxGIFPixels         = 16 * 1024 * 1024 // 16 MP cap (<=64 MiB NRGBA canvas) against decompression bombs
)

var allowedRasterImageMIMEs = map[string]bool{
	"image/png":  true,
	"image/jpeg": true,
	"image/webp": true,
	"image/gif":  true,
	"image/heic": true,
	"image/heif": true,
	"image/bmp":  true,
	"image/tiff": true,
}

// assistantSupportedImageMIMEs matches upstream Mag's upstreamAssistantMediaMIME
// so assistant turns never accept an image format that would be silently dropped.
var assistantSupportedImageMIMEs = map[string]bool{
	"image/png":  true,
	"image/jpeg": true,
	"image/webp": true,
	"image/heic": true,
	"image/heif": true,
}

func mapImageDetailResolution(detail string) (string, *requestValidationError) {
	switch strings.ToLower(strings.TrimSpace(detail)) {
	case "", "auto":
		return "", nil
	case "low":
		return "MEDIA_RESOLUTION_LOW", nil
	case "medium":
		return "MEDIA_RESOLUTION_MEDIUM", nil
	case "high":
		return "MEDIA_RESOLUTION_HIGH", nil
	case "original":
		return "MEDIA_RESOLUTION_ULTRA_HIGH", nil
	default:
		return "", &requestValidationError{
			code:    "invalid_input",
			message: fmt.Sprintf("Unsupported image detail %q; expected auto, low, medium, high, or original.", detail),
		}
	}
}

func parseOpenAIImageBlock(blockType, role string, rawImageURL json.RawMessage, blockDetail string, remainingTotalBytes int) (*core.InlineImage, *requestValidationError) {
	if blockType == "" {
		blockType = "image_url"
	}
	urlStr, objDetail, verr := extractImageURLAndDetail(blockType, rawImageURL)
	if verr != nil {
		return nil, verr
	}
	detail := strings.TrimSpace(blockDetail)
	if detail == "" {
		detail = strings.TrimSpace(objDetail)
	}
	resolution, verr := mapImageDetailResolution(detail)
	if verr != nil {
		return nil, verr
	}
	img, verr := decodeImageDataURL(urlStr, remainingTotalBytes)
	if verr != nil {
		return nil, verr
	}
	if role == "assistant" && !assistantSupportedImageMIMEs[img.MIMEType] {
		return nil, &requestValidationError{
			code:    "unsupported_content_type",
			message: fmt.Sprintf("Assistant messages do not support %s images; convert to PNG, JPEG, WebP, HEIC, or HEIF.", img.MIMEType),
		}
	}
	img.MediaResolution = resolution
	return img, nil
}

func extractImageURLAndDetail(blockType string, raw json.RawMessage) (string, string, *requestValidationError) {
	trimmed := bytes.TrimSpace(raw)
	if len(trimmed) == 0 || bytes.Equal(trimmed, []byte("null")) {
		return "", "", &requestValidationError{
			code:    "invalid_input",
			message: fmt.Sprintf("%s requires image_url with a non-empty data:image/... URL.", blockType),
		}
	}
	if trimmed[0] == '"' {
		var value string
		if err := json.Unmarshal(trimmed, &value); err != nil || strings.TrimSpace(value) == "" {
			return "", "", &requestValidationError{
				code:    "invalid_input",
				message: fmt.Sprintf("%s requires image_url with a non-empty data:image/... URL.", blockType),
			}
		}
		return strings.TrimSpace(value), "", nil
	}
	if trimmed[0] == '{' {
		var obj struct {
			URL    string `json:"url"`
			Detail string `json:"detail"`
		}
		if err := json.Unmarshal(trimmed, &obj); err != nil || strings.TrimSpace(obj.URL) == "" {
			return "", "", &requestValidationError{
				code:    "invalid_input",
				message: fmt.Sprintf("%s image_url object must contain a non-empty url string.", blockType),
			}
		}
		return strings.TrimSpace(obj.URL), obj.Detail, nil
	}
	return "", "", &requestValidationError{
		code:    "invalid_input",
		message: fmt.Sprintf("%s image_url must be a string or an object with a url field.", blockType),
	}
}

func decodeImageDataURL(rawURL string, remainingTotalBytes int) (*core.InlineImage, *requestValidationError) {
	if len(rawURL) < 5 || !strings.EqualFold(rawURL[:5], "data:") {
		return nil, &requestValidationError{
			code:    "unsupported_image_url",
			message: "Only base64 data:image/... URLs are supported for image input; remote image URLs are not fetched by the companion.",
		}
	}
	rest := rawURL[5:]
	meta, payload, ok := strings.Cut(rest, ",")
	if !ok {
		return nil, &requestValidationError{
			code:    "invalid_input",
			message: "Image data URL must contain a comma separating metadata and base64 data.",
		}
	}

	declaredMIME, isBase64, verr := parseDataURLMetadata(meta)
	if verr != nil {
		return nil, verr
	}
	if !isBase64 {
		return nil, &requestValidationError{
			code:    "invalid_input",
			message: "Image data URL must use ;base64 encoding.",
		}
	}

	if declaredMIME != "" && declaredMIME != "application/octet-stream" {
		if !allowedRasterImageMIMEs[declaredMIME] {
			return nil, &requestValidationError{
				code:    "unsupported_content_type",
				message: fmt.Sprintf("Unsupported image MIME type %q; supported formats are PNG, JPEG, WebP, GIF, BMP, TIFF, HEIC, and HEIF.", declaredMIME),
			}
		}
	}

	data, verr := decodeImageBase64([]byte(payload), remainingTotalBytes)
	if verr != nil {
		return nil, verr
	}

	detected := detectRasterImageMIME(data)
	if detected == "" {
		return nil, &requestValidationError{
			code:    "invalid_input",
			message: "Image data URL payload is not a supported raster image (PNG, JPEG, WebP, GIF, BMP, TIFF, HEIC, or HEIF).",
		}
	}

	// Prefer the actual detected raster MIME when a client mislabels e.g. JPEG/WebP as PNG.
	mimeType := detected
	if mimeType == "image/gif" {
		pngBytes, err := normalizeGIFToPNG(data)
		if err != nil {
			return nil, &requestValidationError{
				code:    "invalid_input",
				message: fmt.Sprintf("Failed to decode GIF image: %v", err),
			}
		}
		if len(pngBytes) > maxDecodedImageBytes {
			return nil, &requestValidationError{
				code:    "invalid_input",
				message: fmt.Sprintf("Normalized PNG image exceeds the %d MiB limit.", maxDecodedImageBytes>>20),
			}
		}
		mimeType = "image/png"
		data = pngBytes
	}

	return &core.InlineImage{
		MIMEType: mimeType,
		Data:     data,
	}, nil
}

func parseDataURLMetadata(meta string) (string, bool, *requestValidationError) {
	if strings.TrimSpace(meta) == "" {
		return "", false, nil
	}
	tokens := strings.Split(meta, ";")
	isBase64 := false
	rawType := strings.TrimSpace(tokens[0])
	startIdx := 1
	if strings.EqualFold(rawType, "base64") {
		rawType = ""
		isBase64 = true
	} else if strings.Contains(rawType, "=") {
		// Parameter without explicit media type, e.g. data:charset=utf-8;base64,...
		rawType = ""
		startIdx = 0
	}
	for _, tok := range tokens[startIdx:] {
		if strings.EqualFold(strings.TrimSpace(tok), "base64") {
			isBase64 = true
		}
	}
	if rawType == "" {
		return "", isBase64, nil
	}
	parsed, _, err := mime.ParseMediaType(rawType)
	if err != nil {
		return "", false, &requestValidationError{
			code:    "invalid_input",
			message: fmt.Sprintf("Invalid image data URL media type %q.", rawType),
		}
	}
	return normalizeImageMIME(parsed), isBase64, nil
}

func normalizeImageMIME(mediaType string) string {
	switch strings.ToLower(strings.TrimSpace(mediaType)) {
	case "image/jpg":
		return "image/jpeg"
	case "image/x-ms-bmp":
		return "image/bmp"
	case "image/x-png":
		return "image/png"
	default:
		return strings.ToLower(strings.TrimSpace(mediaType))
	}
}

func decodeImageBase64(raw []byte, remainingTotalBytes int) ([]byte, *requestValidationError) {
	cleaned := stripASCIIWhitespace(raw)
	if len(cleaned) == 0 {
		return nil, &requestValidationError{
			code:    "invalid_input",
			message: "Image data URL contains empty base64 data.",
		}
	}
	// Quick upper-bound check before allocating the decode buffer.
	estBytes := (len(cleaned) / 4) * 3
	if estBytes > maxDecodedImageBytes+3 {
		return nil, &requestValidationError{
			code:    "invalid_input",
			message: fmt.Sprintf("Single image exceeds the %d MiB limit.", maxDecodedImageBytes>>20),
		}
	}
	if remainingTotalBytes >= 0 && estBytes > remainingTotalBytes+3 {
		return nil, &requestValidationError{
			code:    "invalid_input",
			message: fmt.Sprintf("Total decoded image size exceeds the %d MiB limit.", maxTotalImageBytes>>20),
		}
	}
	enc := base64.StdEncoding
	if idx := bytes.IndexAny(cleaned, "+/-_"); idx >= 0 && (cleaned[idx] == '-' || cleaned[idx] == '_') {
		enc = base64.URLEncoding
	}
	if !bytes.HasSuffix(cleaned, []byte("=")) {
		enc = enc.WithPadding(base64.NoPadding)
	}
	dst := make([]byte, enc.DecodedLen(len(cleaned)))
	n, err := enc.Decode(dst, cleaned)
	if err != nil || n == 0 {
		return nil, &requestValidationError{
			code:    "invalid_input",
			message: "Image data URL contains invalid base64 data.",
		}
	}
	if n > maxDecodedImageBytes {
		return nil, &requestValidationError{
			code:    "invalid_input",
			message: fmt.Sprintf("Single image exceeds the %d MiB limit.", maxDecodedImageBytes>>20),
		}
	}
	return dst[:n], nil
}

func stripASCIIWhitespace(raw []byte) []byte {
	if bytes.IndexAny(raw, " \t\r\n") < 0 {
		return raw
	}
	out := make([]byte, 0, len(raw))
	for _, b := range raw {
		if b != ' ' && b != '\t' && b != '\r' && b != '\n' {
			out = append(out, b)
		}
	}
	return out
}

func detectRasterImageMIME(data []byte) string {
	switch {
	case len(data) >= 8 && bytes.Equal(data[:8], []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'}):
		return "image/png"
	case len(data) >= 3 && data[0] == 0xff && data[1] == 0xd8 && data[2] == 0xff:
		return "image/jpeg"
	case len(data) >= 12 && string(data[:4]) == "RIFF" && string(data[8:12]) == "WEBP":
		return "image/webp"
	case len(data) >= 6 && (string(data[:6]) == "GIF87a" || string(data[:6]) == "GIF89a"):
		return "image/gif"
	case len(data) >= 2 && data[0] == 'B' && data[1] == 'M':
		return "image/bmp"
	case len(data) >= 4 && ((data[0] == 'I' && data[1] == 'I' && data[2] == 0x2a && data[3] == 0x00) ||
		(data[0] == 'M' && data[1] == 'M' && data[2] == 0x00 && data[3] == 0x2a)):
		return "image/tiff"
	case len(data) >= 12 && string(data[4:8]) == "ftyp":
		return detectHEIFFtyp(data)
	default:
		return ""
	}
}

func detectHEIFFtyp(data []byte) string {
	rawSize := uint64(data[0])<<24 | uint64(data[1])<<16 | uint64(data[2])<<8 | uint64(data[3])
	majorOff := 8
	compatOff := 16
	if rawSize == 1 {
		// ISO BMFF 64-bit extended box size (largesize at bytes 8..15).
		if len(data) < 20 {
			return ""
		}
		rawSize = uint64(data[8])<<56 | uint64(data[9])<<48 | uint64(data[10])<<40 | uint64(data[11])<<32 |
			uint64(data[12])<<24 | uint64(data[13])<<16 | uint64(data[14])<<8 | uint64(data[15])
		majorOff = 16
		compatOff = 24
	}
	limit := len(data)
	if rawSize >= uint64(majorOff+4) && rawSize < uint64(limit) {
		limit = int(rawSize)
	}
	if limit > 72 {
		limit = 72
	}
	if majorOff+4 > limit {
		return ""
	}
	checkBrand := func(b string) string {
		switch b {
		case "heic", "heix", "hevc", "hevx":
			return "image/heic"
		case "mif1", "msf1", "heif":
			return "image/heif"
		default:
			return ""
		}
	}
	if kind := checkBrand(string(data[majorOff : majorOff+4])); kind != "" {
		return kind
	}
	for off := compatOff; off+4 <= limit; off += 4 {
		if kind := checkBrand(string(data[off : off+4])); kind != "" {
			return kind
		}
	}
	return ""
}

// normalizeGIFToPNG renders the first frame of a GIF onto its logical canvas
// and encodes it as PNG so Google AI Studio Vision receives a standard raster frame.
func normalizeGIFToPNG(data []byte) ([]byte, error) {
	cfg, err := gif.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		return nil, err
	}
	if cfg.Width <= 0 || cfg.Height <= 0 || cfg.Width > maxGIFDimension || cfg.Height > maxGIFDimension ||
		int64(cfg.Width)*int64(cfg.Height) > maxGIFPixels {
		return nil, fmt.Errorf("GIF dimensions %dx%d exceed safe limits", cfg.Width, cfg.Height)
	}
	img, err := gif.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, err
	}
	bounds := img.Bounds()
	if bounds.Dx() > maxGIFDimension || bounds.Dy() > maxGIFDimension ||
		int64(bounds.Dx())*int64(bounds.Dy()) > maxGIFPixels {
		return nil, fmt.Errorf("GIF frame dimensions %dx%d exceed safe limits", bounds.Dx(), bounds.Dy())
	}
	canvas := image.NewNRGBA(image.Rect(0, 0, cfg.Width, cfg.Height))
	if paletted, ok := img.(*image.Paletted); ok {
		transparent := false
		for _, entry := range paletted.Palette {
			_, _, _, alpha := entry.RGBA()
			if alpha == 0 {
				transparent = true
				break
			}
		}
		if palette, ok := cfg.ColorModel.(color.Palette); ok && !transparent && len(data) > 11 && int(data[11]) < len(palette) {
			draw.Draw(canvas, canvas.Bounds(), image.NewUniform(palette[data[11]]), image.Point{}, draw.Src)
		}
	}
	draw.Draw(canvas, bounds, img, bounds.Min, draw.Over)
	var buf bytes.Buffer
	if err := png.Encode(&buf, canvas); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}
