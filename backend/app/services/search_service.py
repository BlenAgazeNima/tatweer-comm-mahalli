import re
import unicodedata

from rapidfuzz import fuzz


STOP_WORDS = {
    "a", "an", "the", "i", "am", "is", "are",
    "looking", "for", "something", "made",
    "from", "with", "want", "of", "in",
    "it", "was", "were", "have", "has",
    "had", "and", "or", "to", "my", "me",
    "you", "can", "please", "find", "show",
    "loved", "love", "like", "liked",
    "would", "could", "some", "get",
    "buy", "where", "what", "that",
    "this", "al", "very", "really",
    "natural", "products", "product"
}


def normalize(text):

    text = unicodedata.normalize(
        "NFKC",
        str(text or "")
    )

    return text.casefold().strip()


def tokenize(text):

    return re.findall(
        r"[^\W_]+",
        normalize(text),
        flags=re.UNICODE
    )


def flatten(value):

    if value is None:
        return ""

    if isinstance(value, dict):
        return " ".join(
            flatten(item)
            for item in value.values()
        )

    if isinstance(value, list):
        return " ".join(
            flatten(item)
            for item in value
        )

    return str(value)


def word_similarity(query_word, target_word):

    # Exact match
    if query_word == target_word:
        return 100

    # Prevent fuzzy matching of very short words
    if len(query_word) < 4 or len(target_word) < 4:
        return 0

    # Calculate spelling similarity
    similarity = fuzz.ratio(
        query_word,
        target_word
    )

    # Require at least 80% similarity
    if similarity >= 80:
        return similarity

    return 0


def best_match(keyword, words):

    return max(
        (
            word_similarity(keyword, word)
            for word in words
        ),
        default=0
    )


def standard_search(query, catalogue):

    query = normalize(query)

    if not query:
        return catalogue

    keywords = [
        word
        for word in tokenize(query)
        if word not in STOP_WORDS
    ]

    keywords = list(dict.fromkeys(keywords))

    if not keywords:
        return []

    results = []

    for product in catalogue:

        # Product identity
        name_words = tokenize(
            flatten([
                product.get("name"),
                product.get("name_ar")
            ])
        )

        # Product category
        category_words = tokenize(
            flatten(product.get("categories"))
        )

        # Tags, ingredients and flavours
        tag_words = tokenize(
            flatten([
                product.get("tags"),
                product.get("ingredients"),
                product.get("flavors")
            ])
        )

        # Product descriptions
        description_words = tokenize(
            flatten([
                product.get("description"),
                product.get("description_ar"),
                product.get("cultural_significance")
            ])
        )

        # Producer and location
        producer_words = tokenize(
            flatten([
                product.get("producers"),
                product.get("origin"),
                product.get("festival_names")
            ])
        )

        # Product variants
        variant_words = tokenize(
            flatten([
                [
                    variant.get("variant_name"),
                    variant.get("variant_name_ar"),
                    variant.get("attributes")
                ]
                for variant in (
                    product.get("product_variants") or []
                )
            ])
        )

        score = 0
        matched_keywords = 0

        for keyword in keywords:

            keyword_score = max(
                best_match(keyword, name_words) * 5,
                best_match(keyword, category_words) * 4,
                best_match(keyword, tag_words) * 3,
                best_match(keyword, variant_words) * 3,
                best_match(keyword, description_words) * 2,
                best_match(keyword, producer_words) * 2
            )

            if keyword_score > 0:
                matched_keywords += 1
                score += keyword_score

        # Percentage of meaningful query words matched
        coverage = matched_keywords / len(keywords)

        # Reject weak and unrelated results
        if coverage < 0.6:
            continue

        if score == 0:
            continue

        # Reward products matching more of the query
        score *= coverage

        results.append((score, product))

    # Rank most relevant products first
    results.sort(
        key=lambda item: item[0],
        reverse=True
    )

    return [
        product
        for score, product in results
    ]

def matching_price(product, minimum, maximum):
    if minimum is None and maximum is None:
        return True
    if product.get("is_available") is False:
        return False
    variants = [
        row for row in product.get("product_variants", [])
        if row.get("is_active") is not False
    ]
    prices = (
        [row.get("price") for row in variants if row.get("is_available") is not False]
        if variants else [product.get("price")]
    )
    return any(
        price is not None
        and (minimum is None or float(price) >= minimum)
        and (maximum is None or float(price) <= maximum)
        for price in prices
    )


def extract_budget(query):
    """Recognize common AED budget phrases without reading product sizes as prices."""
    query = normalize(query)
    number = r"(\d+(?:,\d{3})*(?:\.\d+)?)"
    currency = r"(?:aed|dhs?\.?|درهم|د\.إ)"
    maximum = re.search(
        rf"(?:under|below|up to|at most|max(?:imum)?|أقل من|حتى)\s+"
        rf"(?:{currency}\s*)?{number}(?![\d.,])"
        rf"(?:\s*{currency})?(?=\s|$|[!?])",
        query,
    )
    minimum = re.search(
        rf"(?:over|above|at least|min(?:imum)?|أكثر من)\s+"
        rf"(?:{currency}\s*)?{number}(?![\d.,])"
        rf"(?:\s*{currency})?(?=\s|$|[!?])",
        query,
    )

    def value(match):
        return float(match.group(1).replace(",", "")) if match else None

    return value(minimum), value(maximum)


