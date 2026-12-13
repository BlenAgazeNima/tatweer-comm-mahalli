from urllib.parse import urlsplit


def valid_purchase_url(value):
    try:
        url = urlsplit(value or "")
        return url.scheme == "https" and bool(url.hostname) and not url.username and not url.password
    except ValueError:
        return False

