import ipaddress
import re
import socket
from dataclasses import dataclass
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup, Tag

MAX_HTML_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_REDIRECTS = 5

NOISE_TAGS = [
    "script",
    "style",
    "noscript",
    "svg",
    "canvas",
    "iframe",
    "form",
    "button",
    "input",
    "select",
    "textarea",
    "nav",
    "footer",
    "aside",
    "header",
    "dialog",
]

NOISE_ATTR_PATTERN = re.compile(
    r"(advert|adsense|ad-slot|ad-container|cookie|consent|newsletter|subscribe|promo|"
    r"sidebar|social|share-buttons|related-posts|comment|breadcrumb|popup|modal|banner|navbar|menu|footer|header)",
    re.IGNORECASE,
)


class WebExtractionError(Exception):
    """Raised when a URL is invalid, unsafe, unreachable, or has insufficient readable text."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass
class WebExtractionResult:
    url: str
    title: str
    content: str
    site_name: str | None = None


def validate_public_url(raw_url: str) -> str:
    """Validate URL format and block private/loopback/internal network addresses (SSRF guard)."""
    url = raw_url.strip()
    if not url:
        raise WebExtractionError("Please enter a valid website URL.", status_code=400)

    if not url.startswith(("http://", "https://")):
        url = "https://" + url

    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise WebExtractionError("Only HTTP and HTTPS URLs are supported.", status_code=400)

    hostname = parsed.hostname
    if not hostname:
        raise WebExtractionError("The URL does not contain a valid domain name.", status_code=400)

    lower_host = hostname.lower()
    if lower_host in ("localhost", "0.0.0.0") or lower_host.endswith((".local", ".internal")):
        raise WebExtractionError("Local or internal network URLs are not allowed.", status_code=400)

    # Check literal IPs directly
    try:
        ip = ipaddress.ip_address(lower_host)
        if not ip.is_global:
            raise WebExtractionError("Private or non-public IP addresses are not allowed.", status_code=400)
        return url
    except ValueError:
        pass

    # Resolve hostname and verify all returned IPs are globally routable
    try:
        port = parsed.port or (443 if parsed.scheme == "https" else 80)
        addr_info = socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise WebExtractionError(
            f"Could not resolve domain \"{hostname}\". Please check the URL and try again.",
            status_code=400,
        ) from exc

    for entry in addr_info:
        ip_str = entry[4][0]
        try:
            resolved_ip = ipaddress.ip_address(ip_str)
            if (
                resolved_ip.is_private
                or resolved_ip.is_loopback
                or resolved_ip.is_link_local
                or resolved_ip.is_multicast
                or resolved_ip.is_reserved
                or resolved_ip.is_unspecified
            ):
                raise WebExtractionError("Private or internal network URLs are not allowed.", status_code=400)
        except ValueError:
            continue

    return url


def _fetch_html(url: str, timeout_seconds: int = 20) -> tuple[str, str]:
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 SmartSummarizer/1.0"
        ),
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
    }

    current_url = url
    with httpx.Client(timeout=timeout_seconds, follow_redirects=False, headers=headers) as client:
        for _ in range(MAX_REDIRECTS + 1):
            validated = validate_public_url(current_url)
            try:
                resp = client.get(validated)
            except httpx.TimeoutException as exc:
                raise WebExtractionError(
                    "The website took too long to respond. Please try again later.",
                    status_code=504,
                ) from exc
            except httpx.RequestError as exc:
                raise WebExtractionError(
                    f"Could not connect to the website ({type(exc).__name__}). It may be unreachable.",
                    status_code=502,
                ) from exc

            if resp.status_code in (301, 302, 303, 307, 308):
                location = resp.headers.get("location")
                if not location:
                    break
                current_url = urljoin(validated, location)
                continue

            if resp.status_code == 403:
                raise WebExtractionError(
                    "Access to this webpage was denied (HTTP 403). The site may block automated readers—try copying the article text into the Text tab.",
                    status_code=422,
                )
            if resp.status_code == 404:
                raise WebExtractionError("The requested webpage was not found (HTTP 404).", status_code=404)
            if resp.status_code >= 400:
                raise WebExtractionError(
                    f"The website returned an error (HTTP {resp.status_code}).",
                    status_code=422,
                )

            content_type = resp.headers.get("content-type", "").lower()
            if "application/pdf" in content_type:
                raise WebExtractionError(
                    "This URL points directly to a PDF file. Please download it and upload it in the PDF tab.",
                    status_code=400,
                )
            if content_type and "html" not in content_type and "text/plain" not in content_type and "xml" not in content_type:
                raise WebExtractionError(
                    f"Unsupported webpage content type ({content_type.split(';')[0]}).",
                    status_code=400,
                )

            raw_bytes = resp.content[:MAX_HTML_BYTES]
            encoding = resp.encoding or "utf-8"
            html = raw_bytes.decode(encoding, errors="replace")
            return validated, html

    raise WebExtractionError("Too many redirects while trying to open this webpage.", status_code=400)


def _extract_title(soup: BeautifulSoup, fallback_url: str) -> tuple[str, str | None]:
    site_name = None
    og_site = soup.find("meta", attrs={"property": "og:site_name"})
    if og_site and og_site.get("content"):
        site_name = str(og_site["content"]).strip()

    for attr_name, attr_val in (("property", "og:title"), ("name", "twitter:title")):
        meta = soup.find("meta", attrs={attr_name: attr_val})
        if meta and meta.get("content"):
            title = str(meta["content"]).strip()
            if title:
                return title[:400], site_name

    if soup.title and soup.title.string:
        title = soup.title.string.strip()
        if title:
            return title[:400], site_name

    h1 = soup.find("h1")
    if h1:
        title = h1.get_text(" ", strip=True)
        if title:
            return title[:400], site_name

    return urlparse(fallback_url).netloc or fallback_url, site_name


def _remove_noise_elements(soup: BeautifulSoup) -> None:
    for tag in soup.find_all(NOISE_TAGS):
        tag.decompose()

    for tag in list(soup.find_all(True)):
        if not isinstance(tag, Tag) or tag.attrs is None:
            continue
        # Preserve core structural tags even if class names are generic
        if tag.name in ("html", "body", "main", "article"):
            continue
        role = str(tag.get("role") or "").lower()
        if role in ("navigation", "banner", "contentinfo", "complementary", "dialog", "search"):
            tag.decompose()
            continue
        classes = " ".join(tag.get("class") or [])
        el_id = str(tag.get("id") or "")
        combined = f"{classes} {el_id}"
        if combined.strip() and NOISE_ATTR_PATTERN.search(combined):
            # Only strip if it doesn't contain the dominant article body
            text_len = len(tag.get_text(" ", strip=True))
            if text_len < 1500:
                tag.decompose()


def _pick_main_container(soup: BeautifulSoup) -> Tag:
    """Pick the most readable article container using semantic tags and paragraph density."""
    candidates: list[Tag] = []
    for selector in ("article", "main", "[role='main']"):
        candidates.extend(soup.select(selector))

    if candidates:
        best = max(candidates, key=lambda el: len(el.get_text(" ", strip=True)))
        if len(best.get_text(" ", strip=True)) >= 250:
            return best

    # Score block containers by paragraph text density
    body = soup.body or soup
    best_el: Tag = body
    best_score = 0.0
    for block in body.find_all(["div", "section"]):
        p_texts = [p.get_text(" ", strip=True) for p in block.find_all("p", recursive=False)]
        if not p_texts:
            p_texts = [p.get_text(" ", strip=True) for p in block.find_all("p")]
        joined_len = sum(len(t) for t in p_texts if len(t) >= 40)
        if joined_len == 0:
            continue
        link_len = sum(len(a.get_text(" ", strip=True)) for a in block.find_all("a"))
        link_density = link_len / max(joined_len, 1)
        score = joined_len * (1.0 - min(link_density, 0.85))
        if score > best_score:
            best_score = score
            best_el = block

    return best_el


def extract_text_from_html(html: str, url: str) -> WebExtractionResult:
    soup = BeautifulSoup(html, "lxml")
    title, site_name = _extract_title(soup, url)

    # Check meta description as fallback context
    meta_desc = ""
    desc_tag = soup.find("meta", attrs={"name": "description"}) or soup.find(
        "meta", attrs={"property": "og:description"}
    )
    if desc_tag and desc_tag.get("content"):
        meta_desc = str(desc_tag["content"]).strip()

    _remove_noise_elements(soup)
    container = _pick_main_container(soup)

    blocks: list[str] = []
    seen: set[str] = set()
    for el in container.find_all(["h1", "h2", "h3", "h4", "p", "li", "blockquote"]):
        text = re.sub(r"\s+", " ", el.get_text(" ", strip=True)).strip()
        if not text:
            continue
        if el.name == "li" and len(text) < 15:
            continue
        if el.name == "p" and len(text) < 25:
            continue
        if text in seen:
            continue
        seen.add(text)
        if el.name in ("h1", "h2", "h3", "h4"):
            blocks.append(f"\n## {text}")
        elif el.name == "li":
            blocks.append(f"- {text}")
        else:
            blocks.append(text)

    content = "\n".join(blocks).strip()
    if len(content) < 120:
        # Broad fallback to cleaned body text
        fallback_text = re.sub(r"\s+", " ", container.get_text(" ", strip=True)).strip()
        if len(fallback_text) > len(content):
            content = fallback_text

    if len(content) < 100 and meta_desc:
        content = f"{meta_desc}\n\n{content}".strip()

    if len(content) < 80:
        raise WebExtractionError(
            "Could not extract enough readable article content from this webpage. It may require JavaScript rendering, a login, or be paywalled.",
            status_code=422,
        )

    return WebExtractionResult(url=url, title=title, content=content, site_name=site_name)


def extract_webpage_content(url: str, timeout_seconds: int = 20, max_chars: int = 120000) -> WebExtractionResult:
    final_url, html = _fetch_html(url, timeout_seconds=timeout_seconds)
    result = extract_text_from_html(html, final_url)
    if len(result.content) > max_chars:
        result.content = result.content[:max_chars] + "\n...[content truncated due to length]"
    return result
